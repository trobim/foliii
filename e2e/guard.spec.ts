import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** Popcorn Guard : un jeu à part, servi sous /guard/ par le même site que la ferme. */
const bouton = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornGuard: {
    partie: {
      t: number;
      battus: number;
      boules: { y: number }[];
      wagons: { id: number }[];
      intrus: { qui: string; rang: number; x: number }[];
      cadeau: { x: number; y: number; reste: number } | null;
      popcorn: number;
      grains: { x: number; y: number }[];
      gardes: { qui: string; rang: number; col: number }[];
      objets: { rang: number; col: number; actif: number }[];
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

/** Lit les présentations l'une après l'autre : terrain, épreuve, gardes de ce monde. */
async function lirePresentations(page: Page): Promise<void> {
  const fenetre = page.getByRole('dialog');
  await expect(fenetre).toBeVisible();
  for (let k = 0; k < 5 && (await fenetre.isVisible()); k++) await bouton(page, 'OK').click();
  await expect(fenetre).toBeHidden();
}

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
  await page.goto('/guard/?niveau=61');
  await lirePresentations(page);
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('dialog')).toContainText('Niveau 61');
  await page.screenshot({ path: 'test-results/guard-pause.png' });
  await bouton(page, 'Reprendre').click();
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('Popcorn Guard : un monde présente ses propres gardes', async ({ page }) => {
  await page.goto('/guard/?niveau=43');
  const ok = bouton(page, 'OK');
  for (const titre of ['Attention, ça chauffe', 'Sous tes pieds', 'Qui s’y frotte s’y pique']) {
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await ok.click();
  }
  // Huit cartes, sur une seule ligne et entières à l'écran.
  const cartes = page.locator('#cartes .carte');
  await expect(cartes).toHaveCount(8);
  const places = await cartes.evaluateAll((c) => c.map((x) => x.getBoundingClientRect().toJSON()));
  const { width } = page.viewportSize()!;
  for (const p of places) {
    expect(p.y).toBe(places[0].y);
    expect(p.width).toBeGreaterThan(44);
    expect(p.right).toBeLessThanOrEqual(width);
  }
  // Piquou est le seul à pouvoir s'asseoir sur un geyser.
  const [rang, col] = await page.evaluate(() => {
    const o = (window as unknown as Fenetre).popcornGuard.partie.objets[0]!;
    return [o.rang, o.col];
  });
  await bouton(page, 'Piquou, 4 popcorns').click();
  await page.mouse.click(...(await caseDe(page, rang!, col!)));
  expect(await gardes(page)).toEqual([['piquou', rang, col]]);
  await page.screenshot({ path: 'test-results/guard-piquou.png' });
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
  // Il vient de commencer : rien n'est nouveau pour lui.
  await expect(page.locator('#fenetre')).toBeHidden();
});

test('Popcorn Guard : téléphone debout, on demande de le tourner et le niveau attend', async ({
  page,
}) => {
  const tourner = page.getByText('Tourne ton téléphone, le foin t’attend.');
  await page.goto('/guard/?niveau=61');
  await lirePresentations(page);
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
  // Il est déjà entré dans le jeu : il peut en changer d'ici.
  const sortie = page.locator('#tourner a');
  await expect(sortie).toBeVisible();
  await page.screenshot({ path: 'test-results/guard-debout.png' });
  await page.setViewportSize({ width: 860, height: 400 });
  await expect(tourner).toBeHidden();
  await bouton(page, 'Reprendre').click();
  await expect(bouton(page, 'Pause')).toBeVisible();
  await page.screenshot({ path: 'test-results/guard-couche.png' });
  // En arrivant debout, on demande juste de tourner.
  await page.setViewportSize({ width: 412, height: 839 });
  await page.reload();
  await expect(tourner).toBeVisible();
  await page.waitForFunction(() => 'popcornGuard' in window);
  await expect(sortie).toBeHidden();
  await page.screenshot({ path: 'test-results/guard-debout-arrivee.png' });
  await page.setViewportSize({ width: 860, height: 400 });
  await expect(tourner).toBeHidden();
  // Le jeu apprend qu'il est couché à l'image suivante : on l'attend avant de tourner encore.
  await expect(sortie).not.toHaveAttribute('hidden');
  await page.setViewportSize({ width: 412, height: 839 });
  await expect(sortie).toBeVisible();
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
  // Il jouait déjà : la mise à jour se raconte une fois, puis plus jamais.
  await expect(page.getByRole('heading', { name: 'Du nouveau !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/guard-nouveautes.png' });
  await bouton(page, 'Fermer').click();
  await page.reload();
  await rangerAutocollants(page, 'guard-1');
  await expect(page.locator('#total')).toHaveText('20');
  await expect(page.locator('#fenetre')).toBeHidden();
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

test('Popcorn Guard : les épreuves se jouent au doigt, et le cadeau de Piquou s’ouvre', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const partie = () => page.evaluate(() => (window as unknown as Fenetre).popcornGuard.partie);
  const ouvrir = async (n: number, titre: string) => {
    await page.goto(`/guard/?niveau=${n}`);
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await lirePresentations(page);
  };

  // Le bowling : toucher un rang y envoie la première boule.
  await ouvrir(6, 'Bowling de foin');
  const file = (await partie()).wagons.map((w) => w.id);
  await page.mouse.click(...(await caseDe(page, 3, 4)));
  const apres = await partie();
  expect(apres.boules.map((b) => Math.floor(b.y))).toEqual([3]);
  expect(apres.wagons.map((w) => w.id)).not.toContain(file[0]);
  await page.screenshot({ path: 'test-results/guard-bowling.png' });

  // Le petit train : un passager se glisse du wagon au jardin.
  await ouvrir(8, 'Le petit train');
  await expect(page.locator('#compteur')).toBeHidden();
  const passager = page.locator(
    '.wagon:not([aria-label="Gros grain"], [aria-label="Botte de foin"])',
  );
  await page.waitForTimeout(600);
  const b = (await passager.first().boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(...(await caseDe(page, 2, 2)), { steps: 5 });
  await page.mouse.up();
  expect((await gardes(page)).map(([, rang, col]) => [rang, col])).toEqual([[2, 2]]);
  await page.screenshot({ path: 'test-results/guard-train.png' });

  // Le cache-cache : on tape le premier qui sort.
  await ouvrir(12, 'Cache-cache');
  await expect
    .poll(async () => {
      // Tout dans la même image : il ne reste pas longtemps dehors.
      const ou = await page.evaluate(() => {
        const { partie: p, milieuCase } = (window as unknown as Fenetre).popcornGuard;
        const e = p.intrus.find((i) => i.qui !== 'taupe');
        return e
          ? milieuCase.call((window as unknown as Fenetre).popcornGuard, e.rang, e.x - 0.5)
          : null;
      });
      if (ou) await page.mouse.click(...ou);
      return (await partie()).battus;
    })
    .toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/guard-cache.png' });

  // La pastèque : rien ne se pose sur elle ; le cadeau tombé se touche.
  await ouvrir(14, 'La pastèque géante');
  await bouton(page, 'Bébé, 4 popcorns').click();
  await page.mouse.click(...(await caseDe(page, 2, 4)));
  expect(await gardes(page)).toEqual([]);
  await page.mouse.click(...(await caseDe(page, 2, 2)));
  expect(await gardes(page)).toEqual([['bebe', 2, 2]]);
  await page.evaluate(() => {
    (window as unknown as Fenetre).popcornGuard.partie.cadeau = { x: 6.5, y: 3, reste: 9 };
  });
  await page.mouse.click(...(await caseDe(page, 2, 6)));
  expect((await partie()).cadeau).toBeNull();
  await page.screenshot({ path: 'test-results/guard-pasteque.png' });
  expect(erreurs).toEqual([]);
});

test('Popcorn Guard : chaque monde a son terrain', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const partie = () => page.evaluate(() => (window as unknown as Fenetre).popcornGuard.partie);
  for (const [n, titre] of [
    [13, 'La rivière'],
    [23, 'Dans le noir'],
    [33, 'Ça glisse !'],
    [43, 'Attention, ça chauffe'],
    [53, 'Les portails'],
  ] as const) {
    // Le champ de bataille pèse bien plus que la boule de neige, qui porte presque le même nom.
    const decor = page.waitForResponse(
      async (r) =>
        /(foret|minuit|neige|volcan|espace)[^/]*webp/.test(r.url()) &&
        (await r.body()).length > 50_000,
    );
    await page.goto(`/guard/?niveau=${n}`);
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await decor;
    await lirePresentations(page);
    if (n === 23) {
      // Un champignon éteint s'allume au doigt.
      const { rang, col } = (await partie()).objets[1]!;
      await page.mouse.click(...(await caseDe(page, rang, col)));
      expect((await partie()).objets[1]!.actif).toBeGreaterThan(0);
    }
    await page.screenshot({ path: `test-results/guard-terrain-${n}.png` });
  }
  expect(erreurs).toEqual([]);
});
