import { expect, test, type Page } from '@playwright/test';

/** Un jeu plante chez un joueur, l'admin le voit et le répare (docs/decisions/0020-plantages.md). */

async function connecter(page: Page, admin: boolean) {
  await page.addInitScript(
    ([admin]) =>
      localStorage.setItem(
        'foliii.compte.v1',
        JSON.stringify({
          session: { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 36e5 },
          joueur: { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Trobim', admin },
        }),
      ),
    [admin] as const,
  );
}

test('un jeu qui ne s’ouvre pas le dit au serveur, sans rien sur le joueur @fumee', async ({
  page,
}) => {
  const recus: Record<string, unknown>[] = [];
  await page.route('**/api/**', (r) => {
    if (!r.request().url().endsWith('/api/plantages')) return r.abort();
    recus.push(r.request().postDataJSON());
    return r.fulfill({ json: { ok: true } });
  });
  await page.route('**/pop/assets/main-*.js', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: 'throw new TypeError("plateau perdu de Trobim")',
    }),
  );
  await connecter(page, false);
  await page.goto('/pop/');
  await expect.poll(() => recus.length).toBe(1);
  expect(recus[0]).toMatchObject({
    jeu: 'pop',
    moment: 'ouverture',
    message: 'TypeError: plateau perdu de …',
    trace: expect.stringMatching(/^main-[\w-]+\.js:1:7$/),
    neuf: true,
  });
  expect(JSON.stringify(recus)).not.toMatch(/Trobim|6f1c2a4e/);
});

test('admin : une alerte ouvre les plantages ; on copie, on répare @fumee', async ({ page }) => {
  const jour = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
  const plantage = {
    ...{ id: 1, jeu: 'cannon', moment: 'ouverture', fois: 5, appareils: 3, version: 'd172f12' },
    message: "TypeError: Cannot read properties of undefined (reading 'wind')",
    trace: 'main-B3xk9a.js:1:84233\nmain-B3xk9a.js:1:91022',
    sur: [
      { appareil: 'iphone', navigateur: 'safari', fois: 4 },
      { appareil: 'tabletteAndroid', navigateur: 'chrome', fois: 1 },
    ],
    ...{ premierLe: jour(1), dernierLe: jour(0), repare: false, revenu: false },
  };
  const autres = [
    { ...plantage, id: 2, jeu: 'steam', moment: 'partie', fois: 1, appareils: 1 },
    { ...plantage, id: 3, jeu: 'accueil', moment: 'partie', fois: 12, revenu: true },
  ];
  const repares: string[] = [];
  await page.route('**/api/**', (r) => {
    const chemin = new URL(r.request().url()).pathname;
    if (chemin.endsWith('/repare')) {
      repares.push(chemin);
      return r.fulfill({ json: { ok: true } });
    }
    if (chemin.endsWith('/admin/plantages'))
      return r.fulfill({ json: { plantages: [plantage, ...autres] } });
    if (chemin.endsWith('/admin/avis')) return r.fulfill({ json: { avis: [] } });
    if (chemin.endsWith('/admin/joueurs')) return r.fulfill({ json: { joueurs: [] } });
    return r.abort();
  });
  await page.addInitScript(() => {
    navigator.clipboard.writeText = (texte) => {
      Object.assign(window, { copie: texte });
      return Promise.resolve();
    };
  });
  await connecter(page, true);
  await page.goto('/#plantages');
  const outils = page.getByTestId('admin');
  const liste = outils.getByTestId('admin-plantages');
  await expect(liste.getByRole('listitem')).toHaveCount(3);
  await expect(liste).toContainText('5 fois, sur 3 appareils');
  await expect(liste).toContainText('Revenu');
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.screenshot({ path: 'test-results/plantages.png' });
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const graves = async () =>
    (await new AxeBuilder({ page }).include('[data-testid=admin]').analyze()).violations.filter(
      (v) => /critical|serious/.test(v.impact ?? ''),
    );
  expect(await graves()).toEqual([]);

  await liste.getByRole('button').first().click();
  const fiche = outils.getByTestId('admin-plantage');
  await expect(fiche).toContainText('iPhone, Safari');
  await page.screenshot({ path: 'test-results/plantage.png' });
  expect(await graves()).toEqual([]);
  await fiche.getByRole('button', { name: 'Copier pour Claude' }).click();
  await expect(fiche.getByRole('status')).toHaveText('Copié !');
  expect(await page.evaluate(() => (window as unknown as { copie: string }).copie)).toContain(
    'main-B3xk9a.js:1:84233',
  );
  await fiche.getByRole('button', { name: 'Réparé' }).click();
  await expect(liste.getByRole('listitem')).toHaveCount(2);
  expect(repares).toEqual(['/api/admin/plantages/1/repare']);
  await outils.getByRole('button', { name: 'Réparés' }).click();
  await expect(liste.getByRole('listitem')).toHaveCount(1);

  // Une autre alerte, l'espace admin encore ouvert : retour à une liste fraîche.
  await page.evaluate(() => (location.hash = '#plantages'));
  await expect(liste.getByRole('listitem')).toHaveCount(3);

  // Le chiffre rouge de l'engrenage compte ceux qui restent (le faux serveur en garde trois).
  await outils.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('button', { name: /Compte de Trobim, Plantages : 3/ })).toBeVisible();
});

test('l’alerte touchée par un joueur qui n’est pas admin ne bloque pas la page', async ({
  page,
}) => {
  await page.route('**/api/**', (r) => r.abort());
  await connecter(page, false);
  await page.goto('/#plantages');
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Champions', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Champions' })).toBeVisible();
  await expect(page.getByTestId('admin')).toHaveCount(0);
});
