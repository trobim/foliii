import { expect, test, type Page } from '@playwright/test';

/** Popcorn Pop : un jeu à part, servi sous /pop/ par le même site que la ferme. */
const bouton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornPop: {
    etat: {
      occupe: boolean;
      partie: { coups: number; score: number };
      disposition: { x0: number; y0: number; cote: number };
    };
    indiquer: () => [number, number];
  };
};

test('Popcorn Pop : la carte, un coup au doigt, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/pop/');
  await expect(page).toHaveTitle('Popcorn Pop');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/pop-carte.png' });
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Popcorn a faim' })).toBeVisible();
  await bouton(page, 'OK').click();
  await bouton(page, 'Pause').click();
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 1')).toBeVisible();

  await page.goto('/pop/?niveau=1');
  await bouton(page, 'OK').click();
  const libre = () =>
    page.waitForFunction(() => !(window as unknown as Fenetre).popcornPop.etat.occupe);
  await libre();
  const [a, b] = await page.evaluate(() => {
    const { etat, indiquer } = (window as unknown as Fenetre).popcornPop;
    const { x0, y0, cote } = etat.disposition;
    return indiquer().map((i) => ({
      x: x0 + ((i % 7) + 0.5) * cote,
      y: y0 + (Math.floor(i / 7) + 0.5) * cote,
    }));
  });
  await page.mouse.move(a!.x, a!.y);
  await page.mouse.down();
  await page.mouse.move(b!.x, b!.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#coups')).toHaveText('13 coups');
  await libre();
  await page.screenshot({ path: 'test-results/pop-jeu.png' });
  expect(erreurs).toEqual([]);
});

test('Popcorn Pop : quitter pendant la fête ne perd pas la victoire', async ({ page }) => {
  test.slow();
  await page.goto('/pop/?robot');
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  // La sauvegarde arrive dès le dernier coup : on recharge aussitôt, avant la fenêtre de victoire.
  await page.waitForFunction(
    () => localStorage.getItem('popcorn-pop.progression.appareil')?.includes('"niveau":2'),
    undefined,
    { timeout: 60_000 },
  );
  await page.goto('/pop/');
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
});

test('Popcorn Pop : gagner ouvre le niveau suivant', async ({ page }) => {
  // Le robot joue le premier niveau jusqu'au bout : long sur une machine sans carte graphique.
  test.slow();
  await page.goto('/pop/?niveau=1&robot');
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Suivant')).toBeVisible({ timeout: 45_000 });
  await page.screenshot({ path: 'test-results/pop-victoire.png' });
  await bouton(page, 'Suivant').click();
  await expect(page.locator('#titre-niveau')).toHaveText('Niveau 2');
});
