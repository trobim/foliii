import { expect, test } from '@playwright/test';

/** Popcorn Metal : un jeu à part, servi sous /metal/ par le même site que la ferme. */
test('Popcorn Metal : choisir Chocolat, jouer, mettre en pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  // Le jeu se joue couché : en hauteur, un téléphone affiche « Tourne ton téléphone ».
  await page.setViewportSize({ width: 860, height: 400 });
  await page.goto('/metal/');
  await expect(page).toHaveTitle('Popcorn Metal');
  await page.getByRole('button', { name: 'JOUER' }).click();
  await page.getByRole('button', { name: /CHOCOLAT/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyF');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/metal-jeu.png' });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'REPRENDRE' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'jeu');
  expect(erreurs).toEqual([]);
});
