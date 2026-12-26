import { expect, test, type Page } from '@playwright/test';

// Le service worker répondrait à la place de la fausse nouvelle version.
test.use({ serviceWorkers: 'block' });

/** Le serveur publie une nouvelle version : la page relue cite d'autres fichiers. */
async function publier(page: Page, adresse: string) {
  const compteur = { ouvertures: 0, lectures: 0 };
  const html = await (await page.request.get(adresse)).text();
  const body = html.replace(/(\/assets\/[\w-]+)\.js/g, '$1-neuf.js');
  await page.route(
    (url) => url.pathname === adresse,
    async (route) => {
      if (route.request().isNavigationRequest()) {
        compteur.ouvertures++;
        return route.continue();
      }
      compteur.lectures++;
      return route.fulfill({ contentType: 'text/html', body });
    },
  );
  return compteur;
}
const revenir = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

for (const adresse of [
  '/',
  '/farm/',
  '/metal/',
  '/pop/',
  '/guard/',
  '/tricycle/',
  '/machine/',
  '/steam/',
  '/cannon/',
]) {
  test(`@fumee ${adresse} se recharge une seule fois quand une version sort`, async ({ page }) => {
    const compteur = await publier(page, adresse);
    await page.goto(adresse);
    await expect.poll(() => compteur.ouvertures, { timeout: 20_000 }).toBe(2);
    // Rechargée, la page redemande, voit la même version et ne boucle pas.
    await expect.poll(() => compteur.lectures, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
    await page.waitForTimeout(500);
    expect(compteur.ouvertures).toBe(2);
  });
}

test('@fumee jamais de rechargement pendant un niveau, puis à la carte', async ({ page }) => {
  await page.clock.install();
  await page.goto('/pop/');
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  const compteur = await publier(page, '/pop/');
  await revenir(page);
  await page.waitForTimeout(500);
  expect(compteur).toEqual({ ouvertures: 0, lectures: 0 });

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  // Une question par minute au plus : la minute passe, puis l'arrivée sur la carte suffit.
  await page.clock.fastForward(61_000);
  await page.getByRole('button', { name: 'Carte', exact: true }).click();
  await expect.poll(() => compteur.ouvertures).toBe(1);
});

test('un envoi trop long repousse le rechargement', async ({ page }) => {
  await page.goto('/pop/');
  await page.evaluate(() =>
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 3_600_000 },
        joueur: { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false },
      }),
    ),
  );
  // Le serveur du jeu ne répond pas.
  await page.route('**/api/**', () => undefined);
  const compteur = await publier(page, '/pop/');
  await page.goto('/pop/');
  await expect.poll(() => compteur.lectures).toBe(1);
  await page.waitForTimeout(3500);
  expect(compteur.ouvertures).toBe(1);
});

test('la connexion ne se recharge pas quand on a commencé à écrire', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('foliii.essai.sans-compte'));
  await page.goto('/');
  await page.locator('input').first().fill('Lulu');
  const compteur = await publier(page, '/');
  await revenir(page);
  await page.waitForTimeout(500);
  expect(compteur.ouvertures).toBe(0);
  await page.locator('input').first().fill('');
  await revenir(page);
  await expect.poll(() => compteur.ouvertures).toBe(1);
});
