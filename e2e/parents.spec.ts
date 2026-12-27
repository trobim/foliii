import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { mondeDeTest } from '../apps/api/src/faux.ts';

/**
 * La page des parents, avec la vraie API (sur la fausse base de ses tests) : l'admin crée le lien,
 * le parent l'ouvre sur son téléphone et met une limite, l'enfant la voit et demande plus.
 */

type Monde = ReturnType<typeof mondeDeTest>;

async function creer(m: Monde, pseudo: string, admin = false) {
  const invitation = `CODE-${pseudo}`;
  await m.depot.ajouterInvitation(invitation, { admin });
  const r = await m.app.request('/api/compte/creer', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pseudo, codeSecret: 'secret1', invitation }),
  });
  expect(r.status).toBe(201);
  return (await r.json()) as { joueur: { id: string } };
}
type Compte = Awaited<ReturnType<typeof creer>>;

/** Un appareil ; avec `compte`, déjà connecté. */
async function appareil(browser: Browser, m: Monde, compte?: Compte): Promise<Page> {
  const contexte = await browser.newContext({
    ...test.info().project.use,
    storageState: { cookies: [], origins: [] },
    serviceWorkers: 'block',
  });
  const page = await contexte.newPage();
  await page.route('**/api/**', async (route) => {
    const q = route.request();
    const r = await m.app.request(new URL(q.url()).pathname, {
      method: q.method(),
      headers: q.headers(),
      ...(q.postData() ? { body: q.postData() } : {}),
    });
    await route.fulfill({
      status: r.status,
      contentType: 'application/json',
      body: await r.text(),
    });
  });
  if (compte)
    await page.addInitScript(
      (texte) => localStorage.setItem('foliii.compte.v1', texte),
      JSON.stringify({ ...compte, revision: 1, enAttente: false }),
    );
  return page;
}
const bouton = (page: Page | Locator, nom: string) =>
  page.getByRole('button', { name: nom, exact: true });
const photo = (page: Page, nom: string) =>
  page.screenshot({ path: `test-results/parents-${nom}-${test.info().project.name}.png` });

async function sansFauteAxe(page: Page, zone: string) {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const axe = await new AxeBuilder({ page }).include(zone).analyze();
  expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);
}

test('le lien des parents, une limite, la fin du temps et la demande @fumee', async ({
  browser,
}) => {
  const m = mondeDeTest();
  // Les sessions et les jours sont ceux du navigateur.
  m.avancer(Date.now() - m.horloge());
  const mila = await creer(m, 'Mila');
  const admin = await appareil(browser, m, await creer(m, 'Capitaine', true));

  await admin.goto('/');
  await admin.getByRole('button', { name: /Capitaine/ }).click();
  await bouton(admin, 'Admin').click();
  await bouton(admin, 'Joueurs').click();
  await admin.getByTestId('admin').getByRole('button', { name: /Mila/ }).click();
  await bouton(admin, 'Lien des parents').click();
  await bouton(admin, 'Créer le lien').click();
  await expect(admin.getByRole('img', { name: 'Lien des parents' })).toBeVisible();
  await photo(admin, 'lien');
  await sansFauteAxe(admin, '[data-testid=admin-parents]');
  const jeton = (await m.depot.parentsDe(mila.joueur.id))!.jeton;

  // Déjà 40 minutes jouées sur la tablette, à l'heure de ce navigateur.
  const jour = await admin.evaluate(() => new Date().toLocaleDateString('sv'));
  await m.depot.noterTemps(
    mila.joueur.id,
    {
      appareil: 'cf9fbfd1-1110-4405-802e-09769da76a1d',
      jour,
      lignes: [{ jour, jeu: 'metal', secondes: 2400 }],
    },
    '2026-01-01',
  );
  const parent = await appareil(browser, m);
  await parent.goto(`/parents/#p=${jeton}`);
  await bouton(parent, 'Ouvrir').click();
  await expect(parent.getByText('Popcorn Metal')).toBeVisible();
  await expect(parent.locator('.parents-total')).toHaveText('40 min');
  for (const jours of ['Lundi à vendredi', 'Week-end']) {
    const choix = parent.getByRole('group', { name: jours }).getByRole('button').nth(1);
    await choix.click();
    await expect(choix).toHaveAttribute('aria-pressed', 'true');
  }
  await expect
    .poll(async () => (await m.depot.parentsDe(mila.joueur.id))!.limites)
    .toEqual({ semaine: 30, weekend: 60, calme: null });
  await photo(parent, 'page');
  await sansFauteAxe(parent, '.parents-page');
  await m.depot.reglerLimites(jeton, { semaine: 30, weekend: 30, calme: null });

  // Mila a dépassé : le jeu le dit gentiment, et ne s'ouvre pas.
  const enfant = await appareil(browser, m, mila);
  await enfant.goto('/pop/');
  const fin = enfant.getByRole('dialog', { name: 'C’est fini pour aujourd’hui !' });
  await expect(fin).toBeVisible();
  await photo(enfant, 'fin');
  await sansFauteAxe(enfant, '.temps-fin');
  await fin.getByRole('button', { name: 'Demander plus' }).click();
  await expect(fin.getByRole('status')).toHaveText(/C’est demandé/);

  // Le parent dit oui : la fenêtre s'en va toute seule.
  await parent.reload();
  await parent.getByTestId('parents-demande').getByRole('button', { name: 'Oui' }).click();
  await expect(parent.getByTestId('parents-demande')).toBeHidden();
  await expect(parent.getByText('15 min de plus aujourd’hui')).toBeVisible();
  await expect(fin).toBeHidden({ timeout: 15_000 });

  // Un lien coupé ne montre plus rien.
  await bouton(admin, 'Couper le lien').click();
  await bouton(admin, 'Sûr ?').click();
  await expect(bouton(admin, 'Créer le lien')).toBeVisible();
  await parent.reload();
  await expect(parent.getByText('Ce lien ne marche plus')).toBeVisible();
});

test('jamais au milieu d’un niveau : un mot, puis la fenêtre à la carte @fumee', async ({
  browser,
}) => {
  const m = mondeDeTest();
  m.avancer(Date.now() - m.horloge());
  const enfant = await appareil(browser, m, await creer(m, 'Mila'));
  let ailleurs = 26 * 60;
  await enfant.route('**/api/temps', (r) =>
    r.fulfill({
      json: {
        maintenant: Date.now(),
        ailleurs,
        regles: { semaine: 30, weekend: 30, calme: null, plus: null, demande: false },
      },
    }),
  );
  await enfant.goto('/pop/');
  const mot = enfant.locator('.temps-mot');
  const fin = enfant.locator('.temps-fin');
  await expect(mot).toHaveText(/Encore 4 minutes/);
  await bouton(enfant, 'Jouer').click();
  await expect(enfant.locator('#jeu')).toBeVisible();

  // Ses parents mettent bien moins de temps pendant qu'il joue.
  ailleurs = 90 * 60;
  await enfant.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(mot).toHaveText(/C’est fini pour aujourd’hui !Tu peux finir ton niveau/);
  await enfant.waitForTimeout(1500);
  await expect(fin).toBeHidden();

  // La règle du premier niveau est encore ouverte.
  await enfant.keyboard.press('Escape');
  await bouton(enfant, 'Pause').click();
  await bouton(enfant.getByRole('dialog'), 'Carte').click();
  await expect(fin).toBeVisible();
  // « OK » ramène à la page des jeux, où les jeux ne s'ouvrent plus.
  await fin.getByRole('button', { name: 'OK' }).click();
  await enfant.waitForURL((u) => u.pathname === '/');
  await enfant.getByRole('link', { name: /Popcorn Metal/ }).click();
  await expect(fin).toBeVisible();
  expect(new URL(enfant.url()).pathname).toBe('/');
});

test('le parent crée le compte, choisit son code et l’ouvre dans le menu @fumee', async ({
  browser,
}) => {
  const m = mondeDeTest();
  m.avancer(Date.now() - m.horloge());
  await m.depot.ajouterInvitation('ABCD-EFGH-JKLM');
  const page = await appareil(browser, m);
  await page.goto('/#i=ABCD-EFGH-JKLM&l=fr');
  const compte = page.getByTestId('compte-creer');
  await compte.getByLabel('Pseudo', { exact: true }).fill('Mila');
  await compte.getByLabel('Code secret', { exact: true }).fill('secret1');
  await compte.getByLabel('Encore une fois', { exact: true }).fill('secret1');
  await compte.locator('button[type=submit]').click();

  const question = page.getByRole('dialog', { name: 'Le compte de Mila est prêt !' });
  await expect(question).toBeVisible();
  await photo(page, 'question');
  await sansFauteAxe(page, '.dialogue');
  // Recharger la page ne fait pas perdre la question.
  await page.reload();
  await bouton(question, 'Oui').click();
  const clavier = page.getByRole('dialog', { name: 'Code des parents' });
  await photo(page, 'code');
  await sansFauteAxe(page, '.dialogue');
  for (const c of '1234') await bouton(clavier, c).click();
  await expect(page.getByRole('img', { name: 'Lien des parents' })).toBeVisible();
  await photo(page, 'telephone');
  await sansFauteAxe(page, '.dialogue');
  // Rechargée avant « Terminé » (retour de la messagerie) : le même code rend le lien.
  await page.reload();
  await bouton(question, 'Oui').click();
  await page.keyboard.type('1234');
  await expect(page.getByRole('img', { name: 'Lien des parents' })).toBeVisible();
  await bouton(page, 'Terminé').click();

  const fermer = page.getByRole('dialog').getByRole('button', { name: /^(Fermer|OK|Plus tard)$/ });
  if (await fermer.first().isVisible()) await fermer.first().click();
  await page.getByRole('button', { name: /Mila/ }).click();
  await photo(page, 'menu');
  await bouton(page, 'Parents').click();
  await page.keyboard.type('0000');
  await expect(clavier.getByRole('alert')).toHaveText('Ce n’est pas ce code.');
  await page.keyboard.type('1234');
  await page.waitForURL('**/parents/');
  await expect(page.getByText('Joué en 7 jours')).toBeVisible();
  await photo(page, 'ici');
  // Le lien ne reste ni dans l'adresse, ni sur l'appareil : rechargée, la page rend les jeux.
  expect(page.url()).not.toContain('#');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    [...m.depot.parents.values()][0]!.jeton,
  );
  await page.reload();
  await page.waitForURL((u) => u.pathname === '/');
});
