import { expect, test } from '@playwright/test';

// Test de fumée : lancé sur chaque pull request (rapide). La suite complète tourne au merge sur main.
test('@fumee le jeu se lance : titre, scène 3D, aucune erreur', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/farm/');
  await expect(page.getByRole('heading', { level: 1, name: 'Popcorn Farm' })).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('@fumee toucher le nid ouvre son menu, « Préparer le nid » y est proposé', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/farm/');
  await expect(page.locator('canvas')).toBeVisible();
  const nid = page.getByRole('button', { name: 'Le nid douillet', exact: true });
  await nid.focus();
  await nid.press('Enter');
  const menu = page.locator('.menu-nid');
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('button', { name: 'Préparer le nid' })).toBeVisible();
  expect(erreurs).toEqual([]);
});
