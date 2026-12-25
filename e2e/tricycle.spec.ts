import { expect, test, type Page } from '@playwright/test';

/** Popcorn Tricycle : un jeu à part, servi sous /tricycle/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornTricycle: { partie: { x: number; s: number; niveau: { longueur: number } } };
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
  await expect(page.getByRole('heading', { name: 'Glisse le pouce' })).toBeVisible();

  await page.goto('/tricycle/?niveau=1');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Le pouce part de n'importe où : le tricycle va du même côté.
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height * 0.85);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 70, height * 0.85, { steps: 5 });
  await expect.poll(async () => (await partie(page)).x).toBeGreaterThan(30);
  await page.mouse.up();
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
  await presqueFini(page);
  await expect(page.getByRole('heading', { name: 'Presque !' })).toBeVisible();
  await bouton(page, 'Rejouer').click();
  await expect(page.getByRole('heading', { name: 'Gare aux flaques' })).toBeVisible();
});
