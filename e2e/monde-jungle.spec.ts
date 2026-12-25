import { expect, test, type Page } from '@playwright/test';
import { appuyer, lire, partirVers } from './mondes';

/**
 * Le Val Liane : le portail de la Jungle est dans le monde Volcan. Trouver la Liane cachée dans
 * les feuilles, puis gagner sa confiance (un saut raté ne coûte rien, deux champignons) ; elle
 * vient à la ferme. Et le grand arbre de Chocolat : tourner un morceau de liane, quitter, revenir.
 * Les règles et les robots sont testés dans apps/web/src/minigames/jungle/logique.test.ts.
 */

const auValLiane = (page: Page, adoptes = 0) =>
  partirVers(page, {
    xp: 4100,
    portails: ['Portail du Volcan', 'Portail de la Jungle'],
    ...(adoptes > 0 && { mondes: { jungle: { adoptes } } }),
  });

test('trouver la Liane dans les feuilles et gagner sa confiance', async ({ page }) => {
  test.setTimeout(240_000);
  await auValLiane(page);
  await appuyer(page.getByRole('button', { name: 'Liane sauvage 1', exact: true }));
  const jeu = page.locator('.aventure.jungle');
  await expect(jeu).toHaveAttribute('data-tableau', 'cachettes');
  await expect(jeu.getByText('Où se cache la Liane ?')).toBeVisible();

  // Deux yeux entre les feuilles : c'est elle (le nom de la cachette le dit au lecteur d'écran).
  await expect(async () => {
    if ((await jeu.getAttribute('data-tableau')) === 'cachettes') {
      const yeux = jeu.locator('.aventure-clavier button', { hasText: 'deux yeux' });
      if ((await yeux.count()) > 0) await yeux.first().press('Enter', { timeout: 500 });
    }
    await expect(jeu).toHaveAttribute('data-tableau', 'lianes', { timeout: 200 });
  }).toPass({ timeout: 150_000, intervals: [50] });

  const jauge = jeu.getByRole('meter');
  await expect(jauge).toHaveAttribute('aria-valuenow', '0');
  const champignon = jeu.getByRole('button', { name: 'Champignon', exact: true });
  await champignon.click();
  await expect(jauge).toHaveAttribute('aria-valuenow', '3');
  await champignon.click();
  await expect(jeu).toHaveCount(0, { timeout: 15_000 });
  await expect
    .poll(async () => (await lire(page))?.mondes?.jungle?.adoptes, { timeout: 10_000 })
    .toBe(1);
});

test('le grand arbre : tourner une case, quitter sans rien perdre, revenir', async ({ page }) => {
  test.setTimeout(240_000);
  await auValLiane(page, 2);
  const arbre = page
    .locator('.jeton-monde')
    .getByRole('button', { name: 'Grand arbre', exact: true });
  await appuyer(arbre);
  const jeu = page.locator('.aventure.jungle');
  await jeu.getByRole('button', { name: 'Jouer', exact: true }).click();
  await expect(jeu.getByText('Amène l’eau à la fleur !')).toBeVisible();
  await jeu.locator('.aventure-clavier button').first().press('Enter');
  await jeu.getByRole('button', { name: 'Quitter', exact: true }).click();
  await expect(jeu).toHaveCount(0);
  expect((await lire(page))?.mondes?.jungle?.heros?.gagne ?? false).toBe(false);
  await appuyer(arbre);
  await expect(jeu.getByRole('button', { name: 'Jouer', exact: true })).toBeVisible();
});
