import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** L'album d'autocollants, commun à tous les jeux (docs/decisions/0021). */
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
  await page.addInitScript((id) => {
    localStorage.setItem(`popcorn-machine.finis.${id}`, '3');
    localStorage.setItem('foliii.nouveautes-vues.v1.machine', 'casse-tete');
  }, ID);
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

test('Nouvel autocollant : tourner le téléphone le cache, puis il repasse devant', async ({
  page,
}) => {
  await connecter(page, () => []);
  await page.addInitScript((id) => {
    const p = { version: 1, niveau: 6, etoiles: [1, 1, 1, 1, 1], echecs: 0 };
    localStorage.setItem(`popcorn-guard.progression.${id}`, JSON.stringify(p));
    localStorage.setItem('foliii.nouveautes-vues.v1.guard', 'gardes-des-mondes');
  }, ID);
  await page.setViewportSize({ width: 860, height: 400 });
  await page.goto('/guard/');
  const fenetre = page.locator('#nouvel-autocollant');
  await expect(fenetre).toBeVisible();
  await page.setViewportSize({ width: 400, height: 860 });
  await expect(page.locator('#tourner')).toBeVisible();
  await expect(fenetre).toHaveCount(0);
  await page.setViewportSize({ width: 860, height: 400 });
  await rangerAutocollants(page, 'guard-1');
  // Rangé pour de bon.
  await page.setViewportSize({ width: 400, height: 860 });
  await page.setViewportSize({ width: 860, height: 400 });
  await expect(fenetre).toHaveCount(0);
});

test('Nouvel autocollant : à la ferme, un bébé déjà accueilli', async ({ page }) => {
  await connecter(page, () => []);
  await page.addInitScript(() => {
    // Le parcours sans tuto fait aussi taire les autocollants.
    localStorage.removeItem('foliii.essai.sans-tuto');
    const t = Date.now();
    const loin = t + 36e6;
    const cochon = (id: string, nom: string, sexe: string) => ({
      ...{ id, nom, type: id, sexe, satiete: 95, hydratation: 95, bonheur: 95 },
      ...{ dernierCalinLe: 0, neLe: t - 36e5 },
    });
    const ferme = {
      ...{ version: 5, creeLe: t, majLe: t, proprete: 100, champignons: 3, champignonsMajLe: t },
      ...{ visites: 3, nid: { etat: 'vide' }, prochainId: 4, voyages: [], pieces: 50, xp: 80 },
      cochons: [cochon('popcorn', 'Popcorn', 'male'), cochon('chocolat', 'Chocolat', 'femelle')],
      carnet: { types: { popcorn: 1, chocolat: 1, americain: 2 }, recettes: [] },
      ...{ achats: [], villageois: [], envie: null, quete: { index: 0, progres: 0 } },
      marche: {
        ...{ graine: 12345, arrivees: 1, envies: 1 },
        ...{ prochaineArriveeLe: loin, prochaineEnvieLe: loin },
      },
    };
    if (!localStorage.getItem('foliii.ferme.v1'))
      localStorage.setItem('foliii.ferme.v1', JSON.stringify(ferme));
  });
  await page.goto('/farm/');
  await bouton(page, 'Non').click({ timeout: 20_000 });
  // La fenêtre attend que rien d'autre ne soit ouvert ou en cours.
  await expect(page.locator('#nouvel-autocollant')).toBeVisible({ timeout: 20_000 });
  await rangerAutocollants(page, 'farm-1');
});

test('L’album ne cache ni Popcorn ni Chocolat, debout comme couché', async ({ page }) => {
  await connecter(page, () => []);
  await page.goto('/');
  for (const [width, height] of [
    [393, 851],
    [851, 393],
    [820, 1180],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height });
    const album = (await bouton(page, 'Autocollants').boundingBox())!;
    expect(album.x + album.width).toBeLessThanOrEqual(width);
    for (const nom of ['popcorn', 'chocolat']) {
      const c = (await page.locator(`.cochon-${nom}`).boundingBox())!;
      const separes =
        album.y + album.height <= c.y + 2 ||
        album.x >= c.x + c.width ||
        album.x + album.width <= c.x;
      expect(separes, `${nom} en ${width} × ${height}`).toBe(true);
    }
  }
});
