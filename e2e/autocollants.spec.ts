import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** L'album d'autocollants, commun à tous les jeux (docs/decisions/0020). */
const ID = '11111111-1111-4111-8111-111111111111';
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function connecter(page: Page, gagnes: () => string[]) {
  await page.addInitScript((id) => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 3_600_000 };
    const joueur = { id, pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
  }, ID);
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/api/autocollants', (r) => r.fulfill({ json: { gagnes: gagnes() } }));
}

test('L’album : ce qui est gagné, les silhouettes, puis la couronne @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  let gagnes = ['farm-1', 'metal-1', 'pop-1', 'guard-1', 'tricycle-2', 'machine-1', 'steam-1'];
  await connecter(page, () => gagnes);
  await page.goto('/');
  await bouton(page, 'Autocollants, 7 à découvrir').click();
  await expect(bouton(page, 'Popcorn Cannon : 0 sur 6')).toBeVisible();
  await page.screenshot({ path: 'test-results/album.png' });
  await bouton(page, 'Popcorn Tricycle : 1 sur 6').click();
  await expect(page.getByRole('heading', { name: 'Tricycle' })).toBeVisible();
  await expect(page.locator('.album-ombre')).toHaveCount(5);
  await expect(page.locator('li:not(.album-ombre)')).toHaveText('Le port');
  await page.screenshot({ path: 'test-results/album-tricycle.png' });
  await bouton(page, 'Retour').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Un de chaque jeu : la couronne se fête une fois.
  gagnes = [...gagnes, 'cannon-1'];
  await page.reload();
  await bouton(page, 'Autocollants, 8 à découvrir').click();
  await expect(page.getByRole('heading', { name: 'Couronne dorée !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/album-couronne.png' });
  await bouton(page, 'OK').click();
  await bouton(page, 'Fermer').click();
  await bouton(page, 'Autocollants, 7 à découvrir').click();
  await expect(page.getByRole('heading', { name: 'Autocollants' })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('L’album : gagné dans un jeu, il y est même sans réseau', async ({ page }) => {
  await connecter(page, () => []);
  await page.addInitScript((id) => localStorage.setItem(`popcorn-machine.finis.${id}`, '3'), ID);
  await page.route('**/api/autocollants', (r) => r.abort());
  await page.goto('/machine/');
  await rangerAutocollants(page, 'machine-1');
  // Une seule fois.
  await page.reload();
  await expect(bouton(page, 'Niveau 4')).toBeInViewport();
  await expect(page.locator('#nouvel-autocollant')).toHaveCount(0);
  await page.goto('/');
  await bouton(page, 'Autocollants, 1 à découvrir').click();
  await expect(bouton(page, 'Popcorn Machine : 1 sur 6')).toBeVisible();
});
