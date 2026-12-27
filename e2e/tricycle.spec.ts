import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** Popcorn Tricycle : un jeu à part, servi sous /tricycle/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornTricycle: {
    partie: {
      x: number;
      s: number;
      allure: number;
      cornets: unknown[];
      niveau: { longueur: number };
    };
  };
};
const partie = (page: Page) =>
  page.evaluate(() => {
    const { x, s } = (window as unknown as Fenetre).popcornTricycle.partie;
    return { x, s };
  });
/** Saute presque jusqu'à l'arrivée : le reste se joue pour de vrai. */
const presqueFini = (page: Page) =>
  page.evaluate(() => {
    const { partie: p } = (window as unknown as Fenetre).popcornTricycle;
    p.s = p.niveau.longueur - 100;
  });

test('Popcorn Tricycle : la carte, le pouce, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/tricycle/');
  await expect(page).toHaveTitle('Popcorn Tricycle');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/tricycle-carte.png' });
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Un pouce dans le coin' })).toBeVisible();

  await page.goto('/tricycle/?niveau=1');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Le pouce reste sur la manette du coin : à droite de son milieu, le tricycle va à droite.
  const manette = (await page.locator('#manette').boundingBox())!;
  const y = manette.y + manette.height / 2;
  await page.mouse.move(manette.x + manette.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(manette.x + manette.width / 2 + 40, y, { steps: 5 });
  await expect.poll(async () => (await partie(page)).x).toBeGreaterThan(30);
  // Vers le bas, il freine.
  await page.mouse.move(manette.x + manette.width / 2, y + 44, { steps: 3 });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Fenetre).popcornTricycle.partie.allure))
    .toBeLessThan(0.8);
  await page.mouse.up();
  // L'autre coin lance un cornet : deux popcorns de moins, et un cornet en l'air.
  const lancer = (await page.locator('#lancer').boundingBox())!;
  await page.mouse.click(lancer.x + lancer.width / 2, lancer.y + lancer.height / 2);
  expect(
    await page.evaluate(() => (window as unknown as Fenetre).popcornTricycle.partie.cornets.length),
  ).toBe(1);
  await page.screenshot({ path: 'test-results/tricycle-jeu.png' });

  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Niveau 1' })).toBeVisible();
  const arret = await partie(page);
  await bouton(page, 'Reprendre').click();
  await expect.poll(async () => (await partie(page)).s).toBeGreaterThan(arret.s);
  expect(erreurs).toEqual([]);
});

test('Popcorn Tricycle : sans clients servis, on rejoue ou on rentre', async ({ page }) => {
  await page.goto('/tricycle/?niveau=2');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await presqueFini(page);
  await expect(page.getByRole('heading', { name: 'Presque !' })).toBeVisible();
  await bouton(page, 'Rejouer').click();
  await expect(page.getByRole('heading', { name: 'Attention, bûche !' })).toBeVisible();
});

test('Popcorn Tricycle : gagner ouvre le niveau suivant, même après un retour', async ({
  page,
}) => {
  // Le robot joue le premier niveau jusqu'au bout : long sur une machine sans carte graphique.
  test.slow();
  await page.goto('/tricycle/?robot');
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await expect(page.locator('.moisson')).toBeVisible({ timeout: 80_000 });
  await rangerAutocollants(page, 'tricycle-1');
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
  await page.goto('/tricycle/');
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
  await expect(bouton(page, 'Niveau 3')).toBeDisabled();
});

test('Popcorn Tricycle : la carte continue sans fin', async ({ page }) => {
  await page.goto('/tricycle/?carte=300');
  await expect(bouton(page, 'Niveau 300')).toBeInViewport();
  await expect(bouton(page, 'Niveau 301')).toBeDisabled();
  // Seuls les mondes autour de l'écran sont dans la page.
  expect(await page.locator('#etages .terre').count()).toBeLessThan(5);
});

test('Popcorn Tricycle : la progression vient du compte, et le classement des copains', async ({
  page,
}) => {
  const joueurId = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript((id) => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 0 };
    const joueur = { id, pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
    localStorage.setItem('foliii.cadeau-jour.v1', JSON.stringify({ joueurId: id, numero: 1 }));
  }, joueurId);
  const ligne = (pseudo: string, semaine: number, moi = false) => ({
    ...{ pseudo, moi, semaine },
    toujours: semaine * 3,
  });
  const lignes = [
    ligne('Zoe', 17, true),
    ligne('Tom', 21),
    ligne('Lina', 30),
    ligne('Max', 8),
    ligne('Samuel-le-Grand', 2),
    ligne('Capucine', 1),
  ];
  const progression = { version: 1, etoiles: [3, 3, 2, 3, 1, 2, 3, 3] };
  await page.route('**/api/tricycle/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement') ? { lignes } : { progression },
    }),
  );
  await page.route('**/api/defis/**', (route) =>
    route.fulfill({ json: { joueur: { pseudo: 'Zoe', avatar: '' }, amis: [] } }),
  );
  await page.goto('/tricycle/');
  // Il a déjà joué : les défis s'annoncent, une seule fois.
  await expect(page.getByRole('heading', { name: 'Du nouveau !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/tricycle-nouveautes.png' });
  await bouton(page, 'Fermer').click();
  await page.reload();
  await rangerAutocollants(page, 'tricycle-1', 'tricycle-2');
  await expect(bouton(page, 'Niveau 9')).toBeInViewport();
  // Le vrai site refuse les styles écrits dans le HTML : chaque niveau doit quand même être à sa place.
  await expect(page.locator('.attend')).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('#points')).toHaveText('20');

  await bouton(page, 'Classement').click();
  await expect(page.getByText('Encore 5 étoiles pour doubler Tom.')).toBeVisible();
  await expect(page.locator('#podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await expect(page.locator('#suite .pseudo')).toHaveText(['Max', 'Samuel-le-Grand', 'Capucine']);
  await page.screenshot({ path: 'test-results/tricycle-classement.png' });
  await bouton(page, 'Toujours').click();
  await expect(page.locator('#podium .total')).toHaveText(['90', '63', '51']);
  await bouton(page, 'Fermer').click();

  // Le cadeau du jour sert au premier niveau lancé, une seule fois.
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Cadeau du jour' })).toBeVisible();
  await expect(page.getByText('4 popcorns de plus dans la carriole !')).toBeVisible();
});
