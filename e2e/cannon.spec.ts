import { expect, test, type Page } from '@playwright/test';

/** Popcorn Cannon : un jeu à part, servi sous /cannon/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornCannon: {
    robot: boolean;
    passer(dt: number): void;
    partie: { phase: string; tirs: [number, number]; gagnant: number | null };
  };
};
const phase = (page: Page) =>
  page.evaluate(() => {
    const { phase, tirs } = (window as unknown as Fenetre).popcornCannon.partie;
    return { phase, tirs: tirs[0] };
  });

test('Popcorn Cannon : la carte, la base, viser et tirer, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/');
  await expect(page).toHaveTitle('Popcorn Cannon');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/cannon-carte.png' });
  await bouton(page, 'Ma base').click();
  await expect(page.locator('.achat')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/cannon-base.png' });

  await page.goto('/cannon/?niveau=1');
  await bouton(page, 'OK').click();
  // Le doigt tire en arrière, puis lâche.
  await page.mouse.move(400, 120);
  await page.mouse.down();
  await page.mouse.move(330, 180, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await phase(page)).tirs).toBe(1);
  await page.screenshot({ path: 'test-results/cannon-tir.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Niveau 1' })).toBeVisible();
  await bouton(page, 'Reprendre').click();
  await expect(page.locator('#fenetre')).toBeHidden();
  expect(erreurs).toEqual([]);
});

test('Popcorn Cannon : un combat va jusqu’à la cloche', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/?niveau=2&robot');
  await expect(bouton(page, 'Pause')).toBeVisible();
  // Le temps passe plus vite : on avance le combat à la main.
  await page.waitForFunction(() => 'popcornCannon' in window);
  await page.evaluate(() => {
    const scene = (window as unknown as Fenetre).popcornCannon;
    for (let i = 0; i < 9000 && scene.partie.phase !== 'fini'; i++) scene.passer(1 / 30);
  });
  await expect(page.locator('.gain')).toBeVisible({ timeout: 20_000 });
});

test('Popcorn Cannon : tout vient du compte, le cadeau, et le classement des copains', async ({
  page,
}) => {
  await page.setViewportSize({ width: 780, height: 360 });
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
    ligne('Zoe', 7, true),
    ligne('Tom', 9),
    ligne('Lina', 12),
    ligne('Max', 4),
    ligne('Samuel-le-Grand', 2),
  ];
  const progression = {
    ...{ version: 1, etoiles: [3, 2, 3], gagnees: 200, equipe: ['mimou'] },
    ameliorations: { murs: 1, taille: 0, canon: 0, munitions: 0 },
  };
  await page.route('**/api/cannon/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement')
        ? { lignes }
        : { progression: route.request().postDataJSON()?.progression ?? progression },
    }),
  );
  await page.goto('/cannon/');
  // 200 pièces gagnées, un mur à 60 déjà acheté, 20 offertes.
  await expect(page.getByRole('heading', { name: 'Cadeau du jour' })).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-cadeau.png' });
  await bouton(page, 'OK').click();
  await expect(page.locator('#carte .bourse')).toHaveText('160');
  await expect(bouton(page, 'Niveau 4')).toBeInViewport();
  await page.reload();
  await expect(page.locator('#carte .bourse')).toHaveText('160');
  await expect(page.locator('#fenetre')).toBeHidden();

  await bouton(page, 'Classement').click();
  await expect(page.getByText('Encore 3 étoiles pour doubler Tom.')).toBeVisible();
  await expect(page.locator('#podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await page.screenshot({ path: 'test-results/cannon-classement.png' });
  await bouton(page, 'Toujours').click();
  await expect(page.locator('#podium .total')).toHaveText(['36', '27', '21']);
  await bouton(page, 'Fermer').click();
});

test('Popcorn Cannon : téléphone debout, « Changer de jeu » seulement après avoir vu le jeu', async ({
  page,
}) => {
  const debout = { width: 360, height: 780 };
  const couche = { width: 780, height: 360 };
  const sortie = page.locator('#tourner a');
  await page.setViewportSize(debout);
  await page.goto('/cannon/?niveau=1');
  await page.waitForFunction(() => 'popcornCannon' in window);
  await expect(page.locator('#tourner p')).toBeVisible();
  await expect(sortie).toBeHidden();
  await page.screenshot({ path: 'test-results/cannon-tourner-debut.png' });
  await page.setViewportSize(couche);
  await expect(bouton(page, 'OK')).toBeVisible();
  await page.setViewportSize(debout);
  await expect(sortie).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-tourner-apres.png' });
  await sortie.click();
  await expect(page).toHaveURL(/\/$/);
});
