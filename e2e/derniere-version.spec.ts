import { expect, test, type Page } from '@playwright/test';

// Le service worker répondrait à la place de la fausse nouvelle version.
test.use({ serviceWorkers: 'block' });

/** Le serveur publie une nouvelle version : la page relue cite d'autres fichiers. */
async function publier(page: Page, adresse: string) {
  const compteur = { ouvertures: 0, lectures: 0 };
  await page.route(
    (url) => url.pathname === adresse,
    async (route) => {
      if (route.request().isNavigationRequest()) {
        compteur.ouvertures++;
        return route.continue();
      }
      compteur.lectures++;
      const reponse = await route.fetch();
      const html = (await reponse.text()).replace(/(\/assets\/[\w-]+)\.js/g, '$1-neuf.js');
      return route.fulfill({ response: reponse, body: html });
    },
  );
  return compteur;
}
const revenir = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

for (const adresse of ['/', '/farm/', '/metal/', '/pop/']) {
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
  await page.goto('/pop/');
  await page.getByRole('button', { name: 'Jouer', exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  const compteur = await publier(page, '/pop/');
  await revenir(page);
  await page.waitForTimeout(500);
  expect(compteur).toEqual({ ouvertures: 0, lectures: 0 });

  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.getByRole('button', { name: 'Carte', exact: true }).click();
  await revenir(page);
  await expect.poll(() => compteur.ouvertures).toBe(1);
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
