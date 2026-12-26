import { expect, test, type Page } from '@playwright/test';

/** Popcorn Machine : un jeu à part, servi sous /machine/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('Popcorn Machine : la carte, poser un miroir, lancer, gagner @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/machine/');
  await expect(page).toHaveTitle('Popcorn Machine');
  await expect(bouton(page, 'Niveau 1')).toBeInViewport();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await bouton(page, 'Niveau 1').click();
  await expect(page.getByRole('heading', { name: 'Le miroir' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.getByText('Glisse le miroir sur le plateau.')).toBeVisible();
  await page.screenshot({ path: 'test-results/machine-jeu.png' });
  // Rien de posé : la lumière rate le grain, et le jeu dit pourquoi.
  await bouton(page, 'Lancer').click();
  await expect(page.getByText('Un grain attend encore sa lumière.')).toBeVisible();

  // Le robot pose la solution, puis lance.
  await page.goto('/machine/?robot');
  await bouton(page, 'Niveau 1').click();
  // Un appui de trop juste après la victoire ne vole pas la fête.
  await expect(page.locator('#cochon')).toHaveClass('joie');
  await bouton(page, 'Recommencer').click();
  await expect(page.getByRole('heading', { name: 'Pop !' })).toBeVisible();
  await bouton(page, 'Suivant').click();
  await expect(page.getByRole('heading', { name: 'Pop !' })).toBeVisible();
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 3')).toBeEnabled();
  // Le lien du robot n'enregistre rien.
  await page.goto('/machine/');
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  expect(erreurs).toEqual([]);
});

test('Popcorn Machine : la carte continue sans fin', async ({ page }) => {
  await page.goto('/machine/?niveau=300');
  await expect(bouton(page, 'Niveau 300')).toBeInViewport();
  await expect(bouton(page, 'Niveau 301')).toBeDisabled();
});

test('Popcorn Machine : le compte, les copains, un indice par jour et par niveau', async ({
  page,
}) => {
  const id = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript((joueurId) => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 0 };
    const joueur = { id: joueurId, pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
    localStorage.setItem('foliii.cadeau-jour.v1', JSON.stringify({ joueurId, numero: 1 }));
  }, id);
  const ligne = (pseudo: string, semaine: number, moi = false) => ({
    ...{ pseudo, moi, semaine },
    toujours: semaine * 3,
  });
  const lignes = [ligne('Zoe', 4, true), ligne('Tom', 6), ligne('Lina', 9), ligne('Max', 2)];
  await page.route('**/api/machine/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement') ? { lignes } : { finis: 7 },
    }),
  );
  await page.goto('/machine/');
  await expect(page.getByText('1 indice de plus !')).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Niveau 8')).toBeInViewport();

  await bouton(page, 'Menu').click();
  await bouton(page, 'Classement').click();
  await expect(page.locator('.podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await expect(page.locator('.suite .pseudo')).toHaveText(['Max']);
  await expect(page.getByText('Encore 3 casse-têtes pour doubler Tom.')).toBeVisible();
  await page.screenshot({ path: 'test-results/machine-classement.png' });
  await bouton(page, 'Fermer').click();

  await bouton(page, 'Niveau 8').click();
  await bouton(page, 'Indice (1)').click();
  await expect(page.locator('#indice')).toBeHidden();

  // Un essai raté part, un peu plus tard, pour les statistiques de l'admin.
  const envoi = page.waitForRequest('**/api/parties');
  await page.route('**/api/parties', (route) => route.fulfill({ json: { ok: true } }));
  await bouton(page, 'Lancer').click();
  expect((await envoi).postDataJSON()).toMatchObject({
    parties: [{ jeu: 'machine', niveau: '8', gagne: false }],
  });
});
