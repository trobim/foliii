import { expect, test, type Page } from '@playwright/test';

/** Popcorn Tricycle : un jeu à part, servi sous /tricycle/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornTricycle: { partie: { x: number; s: number; air: number; niveau: { longueur: number } } };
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
  await page.mouse.up();
  // L'autre coin saute.
  const saut = (await page.locator('#saut').boundingBox())!;
  await page.mouse.click(saut.x + saut.width / 2, saut.y + saut.height / 2);
  expect(
    await page.evaluate(() => (window as unknown as Fenetre).popcornTricycle.partie.air),
  ).toBeGreaterThanOrEqual(0);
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
  await expect(page.getByRole('heading', { name: 'Saute !' })).toBeVisible();
});
