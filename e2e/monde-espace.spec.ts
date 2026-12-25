import { expect, test, type Page } from '@playwright/test';
import { appuyer, lire, partirVers } from './mondes';

/**
 * La Baie des Comètes : le portail de l'Espace est dans le monde Volcan. Lancer Popcorn entre les
 * planètes jusqu'à la lune (au clavier : le bouton dit quand le tir est bon), puis gagner la
 * confiance de la Comète (deux champignons) ; elle vient à la ferme. Et la fusée : décoller,
 * quitter, revenir. Les règles et les robots sont testés dans
 * apps/web/src/minigames/espace/logique.test.ts.
 */

const aLaBaie = (page: Page, adoptes = 0) =>
  partirVers(page, {
    xp: 10_325,
    portails: ['Portail du Volcan', 'Portail de l’Espace'],
    ...(adoptes > 0 && { mondes: { espace: { adoptes } } }),
  });

test('rejoindre la lune de la Comète et gagner sa confiance', async ({ page }) => {
  test.setTimeout(240_000);
  await aLaBaie(page);
  await appuyer(page.getByRole('button', { name: 'Comète sauvage 1', exact: true }));
  const jeu = page.locator('.aventure.espace');
  await expect(jeu).toHaveAttribute('data-tableau', 'planetes');
  await expect(jeu.getByText('Tire Popcorn en arrière, puis lâche !')).toBeVisible();

  // On balaie les angles, un peu plus fort à chaque passage, jusqu'à un tir « droit sur la lune ».
  const bouton = (nom: string) => jeu.getByRole('button', { name: nom, exact: true });
  const bon = bouton('Lancer, droit sur la lune');
  const regler = async (nom: string, fois: number) => {
    for (let k = 0; k < fois && (await bon.count()) === 0; k++) await bouton(nom).press('Enter');
  };
  await regler('Tirer plus', 1);
  for (let sens = 0; sens < 12 && (await bon.count()) === 0; sens++) {
    await regler(sens % 2 ? 'Viser à gauche' : 'Viser à droite', sens === 0 ? 15 : 29);
    await regler('Tirer plus', 1);
  }
  await bon.press('Enter');
  await expect(jeu).toHaveAttribute('data-tableau', 'constellation', { timeout: 60_000 });
  await expect(jeu.getByText(/^Le dessin : \d/)).toBeAttached();

  const jauge = jeu.getByRole('meter');
  await expect(jauge).toHaveAttribute('aria-valuenow', '0');
  const champignon = bouton('Champignon');
  await champignon.click();
  await expect(jauge).toHaveAttribute('aria-valuenow', '3');
  await champignon.click();
  await expect(jeu).toHaveCount(0, { timeout: 15_000 });
  await expect
    .poll(async () => (await lire(page))?.mondes?.espace?.adoptes, { timeout: 10_000 })
    .toBe(1);
});

test('la fusée : décoller, quitter sans rien perdre, revenir', async ({ page }) => {
  test.setTimeout(240_000);
  await aLaBaie(page, 2);
  const fusee = page.locator('.jeton-monde').getByRole('button', { name: 'Fusée', exact: true });
  await appuyer(fusee);
  const jeu = page.locator('.aventure.espace');
  await jeu.getByRole('button', { name: 'Décoller', exact: true }).click();
  await expect(jeu.getByRole('meter')).toBeVisible();
  await page.keyboard.press('ArrowUp');
  await jeu.getByRole('button', { name: 'Quitter', exact: true }).click();
  await expect(jeu).toHaveCount(0);
  expect((await lire(page))?.mondes?.espace?.heros?.gagne ?? false).toBe(false);
  await appuyer(fusee);
  await expect(jeu.getByRole('button', { name: 'Décoller', exact: true })).toBeVisible();
});
