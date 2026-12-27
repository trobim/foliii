import { expect, test, type Browser, type Page } from '@playwright/test';
import { mondeDeTest } from '../apps/api/src/faux.ts';

/**
 * Les amis et les groupes sur la page des jeux, avec la vraie API (sur la fausse base de ses tests) :
 * plusieurs joueurs, chacun sur son appareil, dans la même partie.
 */

const CLE_COMPTE = 'foliii.compte.v1';
type Monde = ReturnType<typeof mondeDeTest>;

function monde(): Monde {
  const m = mondeDeTest();
  // Les sessions sont jugées à l'heure du navigateur.
  m.avancer(Date.now() - m.horloge());
  return m;
}

async function creer(m: Monde, pseudo: string, options: { admin?: boolean; avatar?: string } = {}) {
  const invitation = `CODE-${pseudo}`;
  await m.depot.ajouterInvitation(invitation, { admin: options.admin ?? false });
  const r = await m.app.request('/api/compte/creer', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ pseudo, codeSecret: 'secret1', invitation, avatar: options.avatar }),
  });
  expect(r.status).toBe(201);
  return (await r.json()) as {
    session: { accessToken: string };
    joueur: { id: string; pseudo: string; admin: boolean };
  };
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
    await page.addInitScript(([cle, texte]) => localStorage.setItem(cle, texte), [
      CLE_COMPTE,
      JSON.stringify({ ...compte, revision: 1, enAttente: false }),
    ] as const);
  return page;
}

const bouton = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
const fenetre = (page: Page, nom: string) => page.getByRole('dialog', { name: nom, exact: true });

async function sansFauteAxe(page: Page, photo: string) {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  // La carte arrive en rebondissant : ses couleurs se lisent une fois posée.
  await page
    .getByRole('dialog')
    .first()
    .evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  await page.screenshot({ path: `test-results/amis-${photo}-${test.info().project.name}.png` });
  const axe = await new AxeBuilder({ page }).include('[role=dialog]').analyze();
  expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);
}

/** Rien ne dépasse de l'écran, et tout se touche. */
async function tientDansLEcran(page: Page) {
  const { largeur, dehors } = await page.evaluate(() => ({
    largeur: document.documentElement.scrollWidth - innerWidth,
    dehors: [...document.querySelectorAll('.portail-haut button, .portail-logo, [role=dialog]')]
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0).length,
  }));
  expect(largeur).toBeLessThanOrEqual(0);
  expect(dehors).toBe(0);
}

test('le numéro dit à voix haute : amis tout de suite, sur les deux écrans @fumee', async ({
  browser,
}) => {
  const m = monde();
  const [mila, noah] = [
    await creer(m, 'Mila', { avatar: 'feutrine-astronaute' }),
    await creer(m, 'Noah', { avatar: 'feutrine-pirate' }),
  ];
  const chezMila = await appareil(browser, m, mila);
  const chezNoah = await appareil(browser, m, noah);
  for (const p of [chezMila, chezNoah]) {
    await p.goto('/');
    await bouton(p, 'Amis').click();
    await expect(fenetre(p, 'Amis')).toContainText('Pas encore d’amis ici');
    await bouton(p, 'Ajouter un ami').click();
  }
  const numero = chezMila.getByTestId('mon-numero');
  await expect(numero).toHaveText(/^\d\d \d{3}$/);
  await tientDansLEcran(chezMila);
  await sansFauteAxe(chezMila, 'numero');

  const champ = chezNoah.getByRole('textbox', { name: /Tape le numéro/ });
  await champ.fill('Personne');
  await bouton(chezNoah, 'Ajouter').click();
  await expect(chezNoah.getByRole('alert')).toContainText('Personne avec ce numéro');
  await champ.fill((await numero.textContent())!);
  await bouton(chezNoah, 'Ajouter').click();
  await expect(fenetre(chezNoah, 'Mila et toi, vous êtes amis !')).toBeVisible();
  // Mila ne touche à rien : son écran l'apprend tout seul.
  await expect(fenetre(chezMila, 'Noah et toi, vous êtes amis !')).toBeVisible({ timeout: 10_000 });
  await sansFauteAxe(chezMila, 'devenus');
  await bouton(chezMila, 'OK').click();
  await expect(bouton(chezMila, 'Noah')).toBeVisible();

  // Retirer un ami demande d'être sûr.
  await bouton(chezMila, 'Noah').click();
  await bouton(chezMila, 'Retirer').click();
  await bouton(chezMila, 'Sûr ?').click();
  await expect(fenetre(chezMila, 'Amis')).toContainText('Pas encore d’amis ici');
  await chezMila.keyboard.press('Escape');
  await expect(bouton(chezMila, 'Amis')).toBeFocused();
});

test('une demande par pseudo, un ami d’ami proposé, et le chiffre sur le bouton', async ({
  browser,
}) => {
  const m = monde();
  const [mila, noah, zoe] = [await creer(m, 'Mila'), await creer(m, 'Noah'), await creer(m, 'Zoe')];
  await m.depot.lierAmis(mila.joueur.id, zoe.joueur.id, 100);
  await m.depot.lierAmis(noah.joueur.id, zoe.joueur.id, 100);
  const chezMila = await appareil(browser, m, mila);
  await chezMila.goto('/#amis');
  await bouton(chezMila, 'Ajouter un ami').click();
  await expect(fenetre(chezMila, 'Ajouter un ami')).toContainText('Ami de Zoe');
  await bouton(chezMila, 'Ajouter Noah').click();
  await expect(chezMila.getByText('Demande envoyée à Noah !')).toBeVisible();
  await expect(bouton(chezMila, 'Ajouter Noah')).toHaveCount(0);
  await bouton(chezMila, 'Retour').click();
  await expect(chezMila.getByRole('region', { name: 'En attente' })).toContainText('Noah');

  const chezNoah = await appareil(browser, m, noah);
  await chezNoah.goto('/');
  const amis = bouton(chezNoah, 'Amis, 1 demande');
  await expect(amis).toHaveText('1');
  await amis.click();
  await expect(chezNoah.getByTestId('amis')).toContainText('veut être ton ami');
  await sansFauteAxe(chezNoah, 'demande');
  await bouton(chezNoah, 'Oui, Mila').click();
  await bouton(chezNoah, 'OK').click();
  await expect(bouton(chezNoah, 'Mila')).toBeVisible();
  expect(await m.depot.sontAmis(mila.joueur.id, noah.joueur.id)).toBe(true);
});

test('un groupe : l’admin le crée, envoie son lien, et qui arrive a déjà ses amis', async ({
  browser,
}) => {
  test.slow();
  const m = monde();
  const papa = await creer(m, 'Papa', { admin: true });
  await creer(m, 'Zoe', { avatar: 'peinture-magie' });
  await creer(m, 'Leo', { avatar: 'peinture-ninja' });
  const chezPapa = await appareil(browser, m, papa);
  await chezPapa.goto('/');
  await bouton(chezPapa, /^Compte de Papa/).click();
  await bouton(chezPapa, 'Admin').click();
  const outils = chezPapa.getByTestId('admin');
  if (!(await bouton(chezPapa, 'Inviter').isVisible())) await bouton(chezPapa, 'Joueurs').click();
  await bouton(chezPapa, 'Inviter').click();
  await bouton(chezPapa, 'Nouveau groupe').click();
  await outils.getByRole('textbox', { name: 'Nom du groupe' }).fill('Judo');
  await expect(bouton(chezPapa, 'Papa')).toHaveAttribute('aria-pressed', 'true');
  await bouton(chezPapa, 'Zoe').click();
  await bouton(chezPapa, 'Leo').click();
  await bouton(chezPapa, 'Créer').click();
  await expect(outils.getByTestId('admin-groupes')).toContainText('3 joueurs');
  await sansFauteAxe(chezPapa, 'groupes');
  await bouton(chezPapa, 'Inviter, Judo').click();
  await expect(outils.getByRole('img', { name: 'Code à scanner' })).toBeVisible();
  const code = await outils.locator('.admin-code-texte').textContent();
  await sansFauteAxe(chezPapa, 'lien');
  // Revenir et inviter encore redonne le même lien.
  await bouton(chezPapa, 'Retour').click();
  await bouton(chezPapa, 'Inviter, Judo').click();
  await expect(outils.locator('.admin-code-texte')).toHaveText(code!);
  await bouton(chezPapa, /^Autres choix/).click();
  await expect(outils.getByRole('group', { name: 'Langue du message' })).toBeVisible();
  await bouton(chezPapa, 'Faire un autre lien').click();
  await expect(outils.getByRole('textbox')).toHaveCount(0);

  const chezMax = await appareil(browser, m);
  await chezMax.goto(`/#i=${code}`);
  await chezMax.getByLabel('Pseudo', { exact: true }).fill('Max');
  await chezMax
    .getByLabel(/^Code secret/)
    .first()
    .fill('secret1');
  await chezMax.getByLabel('Encore une fois').fill('secret1');
  await bouton(chezMax, /^Créer/)
    .last()
    .click();
  const bienvenue = fenetre(chezMax, 'Bienvenue dans Judo !');
  await expect(bienvenue).toContainText('Tu as déjà 3 amis ici.');
  await tientDansLEcran(chezMax);
  await sansFauteAxe(chezMax, 'bienvenue');
  await bouton(chezMax, 'Jouer').click();
  await expect(bienvenue).toHaveCount(0);

  // Changer le groupe : Max y est, on peut l'effacer.
  await bouton(chezPapa, 'Retour').click();
  await bouton(chezPapa, 'Retour').click();
  await bouton(chezPapa, /Changer le groupe Judo/).click();
  await expect(outils.getByRole('textbox', { name: 'Nom du groupe' })).toHaveValue('Judo');
  await bouton(chezPapa, 'Effacer le groupe').click();
  await bouton(chezPapa, 'Sûr ?').click();
  await expect(bouton(chezPapa, 'Nouveau groupe')).toBeVisible();
  await expect(outils.getByText('Judo')).toHaveCount(1);
});

test('petit téléphone, le cadeau attend : cinq boutons, rien ne dépasse', async ({ browser }) => {
  const m = monde();
  const page = await appareil(browser, m, await creer(m, 'Mila'));
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(page.locator('.portail-droite > *')).toHaveCount(5);
  await tientDansLEcran(page);
  const boutons = await page
    .locator('.portail-droite > *')
    .evaluateAll((es) => es.map((e) => e.getBoundingClientRect().width));
  expect(Math.min(...boutons)).toBeGreaterThanOrEqual(48);
  const logo = await page.locator('.portail-logo').boundingBox();
  expect(logo!.width).toBeGreaterThan(60);
});
