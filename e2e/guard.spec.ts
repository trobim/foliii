import { expect, test, type Page } from '@playwright/test';

/** Popcorn Guard : un jeu à part, servi sous /guard/ par le même site que la ferme. */
const bouton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornGuard: {
    partie: { popcorn: number; gardes: { qui: string; rang: number; col: number }[] };
    milieuCase: (rang: number, col: number) => [number, number];
  };
};
const gardes = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Fenetre).popcornGuard.partie.gardes.map((g) => [g.qui, g.rang, g.col]),
  );
const caseDe = (page: Page, rang: number, col: number) =>
  page.evaluate(
    ([r, c]) => (window as unknown as Fenetre).popcornGuard.milieuCase(r!, c!),
    [rang, col],
  );

test('Popcorn Guard : la carte, poser un garde, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/guard/');
  await expect(page).toHaveTitle('Popcorn Guard');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/guard-carte.png' });
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'On veut ton foin !' })).toBeVisible();

  await page.goto('/guard/?niveau=1');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await expect(page.locator('#annonce')).toHaveText('Touche le maïs, puis une case.');
  // Téléphone debout, le jardin se couche tout seul.
  if (page.viewportSize()!.width <= 600)
    expect(await page.locator('#toile').evaluate((t) => t.clientWidth > t.clientHeight * 1.5)).toBe(
      true,
    );
  // En touchant : la carte, puis la case.
  await bouton(page, 'Maïs, 2 popcorns').click();
  await page.mouse.click(...(await caseDe(page, 2, 0)));
  expect(await gardes(page)).toEqual([['mais', 2, 0]]);
  await expect(page.locator('#compteur')).toHaveText('2');
  await page.screenshot({ path: 'test-results/guard-jeu.png' });
  await bouton(page, 'Pause').click();
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('Popcorn Guard : glisser une carte jusqu’au jardin', async ({ page }) => {
  await page.goto('/guard/?niveau=2');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Déjà choisie d'un premier toucher, la carte se glisse quand même.
  await bouton(page, 'Bébé, 4 popcorns').click();
  const carte = (await bouton(page, 'Bébé, 4 popcorns').boundingBox())!;
  const but = await caseDe(page, 1, 1);
  await page.mouse.move(carte.x + carte.width / 2, carte.y + carte.height / 2);
  await page.mouse.down();
  await page.mouse.move(...but, { steps: 5 });
  await page.mouse.up();
  expect(await gardes(page)).toEqual([['bebe', 1, 1]]);
});

test('Popcorn Guard : gagner ouvre le niveau suivant', async ({ page }) => {
  // Le robot joue le premier niveau en vitesse double : long sans carte graphique.
  test.setTimeout(240_000);
  await page.goto('/guard/?robot');
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await bouton(page, 'Vite').click();
  await expect(bouton(page, 'Suivant')).toBeVisible({ timeout: 200_000 });
  await page.screenshot({ path: 'test-results/guard-victoire.png' });
  await page.goto('/guard/');
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
});
