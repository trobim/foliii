import { expect, test, type Page } from '@playwright/test';

/** Popcorn Guard : un jeu à part, servi sous /guard/ par le même site que la ferme. */
const bouton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornGuard: {
    partie: {
      t: number;
      popcorn: number;
      grains: { x: number; y: number }[];
      gardes: { qui: string; rang: number; col: number }[];
    };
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

test.beforeEach(async ({ page }) => {
  // Un téléphone se tient couché, comme pour Popcorn Metal ; debout, le jeu demande de le tourner.
  if (page.viewportSize()!.width <= 600) await page.setViewportSize({ width: 860, height: 400 });
});

test('Popcorn Guard : la carte, poser un garde, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/guard/');
  await expect(page).toHaveTitle('Popcorn Guard');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/guard-carte.png' });
  // Au doigt : le tout premier toucher lance le niveau, même s'il passe aussi en plein écran.
  await bouton(page, 'Jouer').tap();
  await expect(page.getByRole('heading', { name: 'On veut ton foin !' })).toBeVisible();

  await page.goto('/guard/?niveau=1');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await expect(page.locator('#annonce')).toHaveText('Touche le maïs, puis une case.');
  // En touchant : la carte, puis la case.
  await bouton(page, 'Maïs, 2 popcorns').click();
  await page.mouse.click(...(await caseDe(page, 2, 0)));
  expect(await gardes(page)).toEqual([['mais', 2, 0]]);
  await expect(page.locator('#compteur')).toHaveText('8');
  // Le geste suivant : toucher un popcorn tombé, puis seulement poser le bébé.
  await expect(page.locator('#annonce')).toHaveText('Touche le popcorn !');
  const [y, x] = await page.evaluate(() => {
    const g = (window as unknown as Fenetre).popcornGuard.partie.grains[0]!;
    return [g.y, g.x];
  });
  await page.mouse.click(...(await caseDe(page, y! - 0.5, x! - 0.5)));
  await expect(page.locator('#compteur')).toHaveText('9');
  await expect(page.locator('#annonce')).toHaveText('Pose un bébé sur le rang de la carotte.');
  await page.screenshot({ path: 'test-results/guard-jeu.png' });
  await bouton(page, 'Pause').click();
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('Popcorn Guard : le menu et la pause', async ({ page }) => {
  await page.goto('/guard/');
  await bouton(page, 'Menu').click();
  const musique = page.getByRole('switch', { name: 'Musique' });
  await expect(musique).toBeChecked();
  await musique.click();
  await expect(musique).not.toBeChecked();
  await expect(bouton(page, 'Changer de jeu')).toBeVisible();
  await page.screenshot({ path: 'test-results/guard-menu.png' });
  await bouton(page, 'Fermer').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/guard/?niveau=9');
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('dialog')).toContainText('Niveau 9');
  await page.screenshot({ path: 'test-results/guard-pause.png' });
  await bouton(page, 'Reprendre').click();
  await expect(page.getByRole('dialog')).toBeHidden();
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

test('Popcorn Guard : téléphone debout, on demande de le tourner et le niveau attend', async ({
  page,
}) => {
  const tourner = page.getByText('Tourne ton téléphone, le foin t’attend.');
  await page.goto('/guard/?niveau=9');
  await expect(bouton(page, 'Pause')).toBeVisible();
  await expect(tourner).toBeHidden();
  await page.setViewportSize({ width: 412, height: 839 });
  await expect(tourner).toBeVisible();
  // La fenêtre de pause attend derrière, et le temps ne passe plus.
  await expect(page.locator('#fenetre')).toHaveJSProperty('open', true);
  await expect(page.locator('#fenetre')).toBeHidden();
  const temps = () => page.evaluate(() => (window as unknown as Fenetre).popcornGuard.partie.t);
  const avant = await temps();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect(await temps()).toBe(avant);
  await page.screenshot({ path: 'test-results/guard-debout.png' });
  await page.setViewportSize({ width: 860, height: 400 });
  await expect(tourner).toBeHidden();
  await bouton(page, 'Reprendre').click();
  await expect(bouton(page, 'Pause')).toBeVisible();
  await page.screenshot({ path: 'test-results/guard-couche.png' });
});

test('Popcorn Guard : la carte défile au doigt', async ({ page }) => {
  await page.goto('/guard/');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  const bord = () => page.locator('#chemin').evaluate((c) => c.scrollLeft);
  const avant = await bord();
  // Le doigt part d'un rondin.
  const doigt = await page.context().newCDPSession(page);
  const { x, y, width, height } = (await bouton(page, 'Niveau 3').boundingBox())!;
  const point = (d: number) => [{ x: x + width / 2 - d, y: y + height / 2 }];
  await doigt.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
  for (const d of [20, 50, 90])
    await doigt.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(d) });
  // Le doigt s'arrête avant de se lever : après un geste lancé, le navigateur ignore le toucher suivant.
  await page.waitForTimeout(200);
  await doigt.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(bord).toBeGreaterThan(avant + 60);
  // Glisser n'ouvre pas le niveau ; toucher, si.
  await expect(page.locator('#jeu')).toBeHidden();
  await bouton(page, 'Niveau 1').tap();
  await expect(page.locator('#jeu')).toBeVisible();
});

test('Popcorn Guard : la carte avance à la souris', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.goto('/guard/');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  const bord = () => page.locator('#chemin').evaluate((c) => c.scrollLeft);
  expect(await bord()).toBe(0);
  await page.mouse.move(600, 700);
  await page.mouse.wheel(0, 300);
  // La molette simulée est divisée par la densité de l'écran.
  await expect.poll(bord).toBeGreaterThan(80);
  // Glisser depuis le niveau ouvert ne le lance pas.
  await page.mouse.wheel(0, -900);
  await expect.poll(bord).toBe(0);
  const { x, y } = (await bouton(page, 'Niveau 1').boundingBox())!;
  await page.mouse.move(x + 20, y + 20);
  await page.mouse.down();
  await page.mouse.move(x - 200, y + 20, { steps: 4 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await expect.poll(bord).toBeGreaterThan(150);
  await expect(page.locator('#jeu')).toBeHidden();
});

test('Popcorn Guard : la progression vient du compte, et le classement des copains', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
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
    // Assez de copains pour devoir faire défiler la suite, dans l'autre onglet.
    ...Array.from({ length: 12 }, (_, i) => ({ ...ligne(`Ami${i + 10}`, 0), toujours: 2 })),
  ];
  const progression = { version: 1, niveau: 9, etoiles: [3, 3, 2, 3, 1, 2, 3, 3], echecs: 0 };
  await page.route('**/api/guard/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement') ? { lignes } : { progression },
    }),
  );
  await page.goto('/guard/');
  await expect(bouton(page, 'Niveau 9')).toBeEnabled();
  await expect(page.locator('#total')).toHaveText('20');
  await page.screenshot({ path: 'test-results/guard-carte-compte.png' });

  await bouton(page, 'Classement').click();
  await expect(page.getByText('Encore 5 popcorns dorés pour doubler Tom.')).toBeVisible();
  await expect(page.locator('#podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await expect(page.locator('#suite .pseudo')).toHaveText(['Max', 'Samuel-le-Grand', 'Capucine']);
  await page.screenshot({ path: 'test-results/guard-classement.png' });
  await bouton(page, 'Toujours').click();
  await expect(page.locator('#podium .total')).toHaveText(['90', '63', '51']);
  const suite = page.locator('#suite');
  const avant = await suite.evaluate((e) => e.scrollTop);
  if (page.viewportSize()!.height <= 480) {
    // Au doigt, sur téléphone.
    const r = (await suite.boundingBox())!;
    const [x, y] = [r.x + r.width / 3, r.y + r.height / 2];
    const doigt = await page.context().newCDPSession(page);
    const toucher = (type: 'touchStart' | 'touchMove' | 'touchEnd', dy = 0) =>
      doigt.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - dy }],
      });
    await toucher('touchStart');
    for (const dy of [20, 40, 60, 80]) await toucher('touchMove', dy);
    await toucher('touchEnd');
    await expect.poll(() => suite.evaluate((e) => e.scrollTop)).toBeGreaterThan(avant + 30);
    await page.screenshot({ path: 'test-results/guard-classement-defile.png' });
  }
  await bouton(page, 'Fermer').click();

  // Le cadeau du jour sert au premier niveau lancé, une seule fois.
  await bouton(page, 'Niveau 3').click();
  await expect(page.locator('#annonce')).toHaveText('Cadeau du jour : 2 popcorns de plus !');
  await expect(page.locator('#compteur')).toHaveText('12');
  await page.screenshot({ path: 'test-results/guard-cadeau.png' });
  expect(erreurs).toEqual([]);
});

test('Popcorn Guard : on sait toujours par où partir', async ({ page }) => {
  await page.goto('/guard/');
  await expect(page.getByRole('link', { name: 'Retour aux jeux' })).toHaveAttribute('href', '/');
  // Le geste retour du téléphone sort du plein écran : le menu s'ouvre sur la carte…
  const reculer = () => page.evaluate(() => document.dispatchEvent(new Event('fullscreenchange')));
  await reculer();
  await expect(
    page.getByRole('dialog').getByRole('button', { name: 'Changer de jeu' }),
  ).toBeVisible();
  // … et la pause dans un niveau.
  await page.goto('/guard/?niveau=2');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  await reculer();
  await expect(bouton(page, 'Reprendre')).toBeVisible();
  await page.setViewportSize({ width: 412, height: 839 });
  await page.locator('#tourner').getByRole('link', { name: 'Changer de jeu' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
});
