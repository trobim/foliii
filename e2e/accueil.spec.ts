import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test("l'écran d'accueil montre Popcorn et Chocolat", async ({ page }) => {
  await page.goto('/farm/');
  // D'abord : Piquou ne dit bonjour que 10 s, et la scène met parfois plus longtemps à charger.
  await expect(page.getByRole('status', { name: 'Le cactus' })).toContainText(/Bonjour/);
  // Le titre est pour les lecteurs d'écran : à l'œil, la ferme suffit (retour de Fabio).
  const titre = page.getByRole('heading', { level: 1, name: 'Popcorn Farm' });
  await expect(titre).toBeAttached();
  expect((await titre.boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
  await expect(page.locator('canvas')).toBeVisible();
  // Plus de jetons visibles : on touche le cochon dans la scène. Les boutons restent pour le clavier.
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
  await expect(page.getByRole('button', { name: 'Chocolat', exact: true })).toBeAttached();
  // Aucun cochon d'Inde choisi au départ : choisir = ouvrir son menu.
  for (const nom of ['Popcorn', 'Chocolat']) {
    await expect(page.getByRole('button', { name: nom, exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByRole('meter', { name: `Santé de ${nom}` })).toBeAttached();
  }
  await expect(page.getByRole('group', { name: /^Soins de/ })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Prairie de Popcorn et Chocolat' })).toBeVisible();
  await page.screenshot({ path: 'test-results/accueil.png' });
});

test("l'écran d'accueil n'a pas de problème d'accessibilité grave", async ({ page }) => {
  await page.goto('/farm/');
  await expect(page.locator('canvas')).toBeVisible();
  const r = await new AxeBuilder({ page }).analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});
