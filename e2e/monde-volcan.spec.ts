import { expect, test, type Page } from '@playwright/test';
import { appuyer, lire, partirVers } from './mondes';

/**
 * Le Mont Braise : partir par le portail du Volcan, toucher une Braise (jeton clavier), traverser
 * la rivière de pierre en pierre, puis gagner sa confiance (deux champignons) ; elle vient à la
 * ferme. Et la grimpe de Mimou : sans bouger, la mousse gagne ; rien n'est perdu, on peut rejouer.
 * Les règles et les robots sont testés dans apps/web/src/minigames/volcan/logique.test.ts.
 */

const auMontBraise = (page: Page, adoptes = 0) =>
  partirVers(page, {
    xp: 2900,
    nom: 'Portail du Volcan',
    ...(adoptes > 0 && { mondes: { volcan: { adoptes } } }),
  });

test('suivre une Braise sur les pierres chaudes et gagner sa confiance', async ({ page }) => {
  test.setTimeout(240_000);
  await auMontBraise(page);
  await appuyer(page.getByRole('button', { name: 'Braise sauvage 1', exact: true }));
  const jeu = page.locator('.aventure.volcan');
  await expect(jeu).toHaveAttribute('data-tableau', 'pierres');
  await expect(jeu.getByText('Saute de pierre en pierre !')).toBeVisible();

  // Un plouf ne coûte que du temps : on recommence jusqu'à l'autre rive.
  let saut = 0;
  await expect(async () => {
    if ((await jeu.getAttribute('data-tableau')) === 'pierres') {
      const choix = jeu.locator('.aventure-clavier button');
      const n = await choix.count();
      if (n > 0) await choix.nth(saut++ % n).press('Enter', { timeout: 1_000 });
    }
    await expect(jeu).toHaveAttribute('data-tableau', 'souffle', { timeout: 300 });
  }).toPass({ timeout: 200_000, intervals: [50] });

  const jauge = jeu.getByRole('meter');
  await expect(jauge).toHaveAttribute('aria-valuenow', '0');
  const champignon = jeu.getByRole('button', { name: 'Champignon', exact: true });
  await champignon.click();
  await expect(jauge).toHaveAttribute('aria-valuenow', '3');
  await champignon.click();
  await expect(jeu).toHaveCount(0, { timeout: 15_000 });
  await expect
    .poll(async () => (await lire(page))?.mondes?.volcan?.adoptes, { timeout: 10_000 })
    .toBe(1);
});

test('la grimpe de Mimou : sans bouger, la mousse gagne ; on peut rejouer', async ({ page }) => {
  test.setTimeout(240_000);
  await auMontBraise(page, 2);
  const mimou = page.locator('.jeton-monde').getByRole('button', { name: 'Mimou', exact: true });
  await appuyer(mimou);
  const jeu = page.locator('.aventure.volcan');
  await jeu.getByRole('button', { name: 'Grimper', exact: true }).click();
  await expect(jeu.getByText('La mousse chaude te ramène en bas !')).toBeVisible({
    timeout: 200_000,
  });
  await expect(jeu.getByRole('button', { name: 'Rejouer', exact: true })).toBeVisible();
  // Sortir par le bouton, revenir : le Retour du téléphone marche encore.
  await jeu.getByRole('button', { name: 'Quitter', exact: true }).click();
  await expect(jeu).toHaveCount(0);
  await appuyer(mimou);
  await expect(jeu).toBeVisible();
  // Le bouton Retour du téléphone sort de la grimpe sans quitter le jeu ; Mimou attend toujours.
  await page.goBack();
  await expect(jeu).toHaveCount(0);
  await expect(mimou).toBeAttached();
  expect((await lire(page)).mondes?.volcan?.heros?.retrouve ?? false).toBe(false);
  // Un second Retour rentre à la ferme.
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Courrier' })).toBeAttached();
  await expect(mimou).toHaveCount(0);
});
