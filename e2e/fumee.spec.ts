import { expect, test } from '@playwright/test';

// Test de fumée : lancé sur chaque pull request (rapide). La suite complète tourne au merge sur main.
test('@fumee le jeu se lance : titre, scène 3D, aucune erreur', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Guinea Pig Foliii' })).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
  expect(erreurs).toEqual([]);
});
