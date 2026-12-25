import { expect, test, type Page } from '@playwright/test';

/** Popcorn Metal : un jeu à part, servi sous /metal/ par le même site que la ferme. */
const ecran = (page: Page) => page.locator('html');
const bouton = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test.beforeEach(async ({ page }) => {
  // Le jeu se joue couché : en hauteur, un téléphone affiche « Tourne ton téléphone ».
  await page.setViewportSize({ width: 860, height: 400 });
  await page.goto('/metal/');
});

test('Popcorn Metal : créer une partie, jouer, quitter et la retrouver @fumee', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await expect(page).toHaveTitle('Popcorn Metal');
  await expect(bouton(page, 'CONTINUER')).toBeHidden();
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOCOLAT').click();
  await bouton(page, 'CHOISIR').click();
  await expect(bouton(page, /SERRE/)).toBeDisabled();
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyF');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/metal-jeu.png' });
  await bouton(page, 'Pause').click();
  await bouton(page, 'REPRENDRE').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await bouton(page, 'Pause').click();
  await bouton(page, 'QUITTER').click();

  await page.reload();
  await expect(bouton(page, 'CONTINUER')).toBeVisible();
  await bouton(page, 'PARTIES').click();
  await expect(page.locator('[data-partie]')).toHaveCount(1);
  await expect(page.locator('[data-partie]')).toContainText('CHOCOLAT');
  expect(erreurs).toEqual([]);
});

test('Popcorn Metal : trois parties au plus, et effacer demande une confirmation', async ({
  page,
}) => {
  for (const heros of ['POPCORN', 'CHOCOLAT', 'POPCORN']) {
    await bouton(page, 'NOUVELLE').click();
    await bouton(page, heros).click();
    await bouton(page, 'CHOISIR').click();
    await bouton(page, 'Retour').click();
  }
  await bouton(page, 'NOUVELLE').click();
  await expect(page.getByText('Tes 3 places sont prises')).toBeVisible();
  const parties = page.locator('[data-partie]');
  await bouton(page, 'Effacer la partie de CHOCOLAT').click();
  await bouton(page, 'GARDER').click();
  await expect(parties).toHaveCount(3);
  await bouton(page, 'Effacer la partie de CHOCOLAT').click();
  await bouton(page, 'EFFACER').click();
  await expect(parties).toHaveCount(2);
  await expect(bouton(page, 'NOUVELLE')).toBeVisible();
});
