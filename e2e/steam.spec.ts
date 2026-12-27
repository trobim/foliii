import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** Popcorn Steam : un jeu à part, servi sous /steam/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
interface Lieu {
  x: number;
  y: number;
}
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornSteam: {
    vue: Lieu & { large: number; haut: number };
    partie: {
      temps: number;
      etat: string;
      popcorn: number;
      heros: Lieu;
      machines: (Lieu & { taille: number })[];
      file: unknown[];
      pauses: number[];
    };
  };
};
const partie = (page: Page) =>
  page.evaluate(() => {
    const { temps, heros, machines } = (window as unknown as Fenetre).popcornSteam.partie;
    return { temps, x: heros.x, y: heros.y, tour: machines[0]!.taille };
  });
/** Touche un point du village du doigt, donné en pas du village. */
async function toucher(page: Page, x: number, y: number) {
  const ou = await page.evaluate(
    ([vx, vy]) => {
      const { vue } = (window as unknown as Fenetre).popcornSteam;
      return {
        x: ((vx! - vue.x) * innerWidth) / vue.large,
        y: ((vy! - vue.y) * innerHeight) / vue.haut,
      };
    },
    [x, y],
  );
  await page.touchscreen.tap(ou.x, ou.y);
}

test('Popcorn Steam : la carte, courir, bâtir, agrandir, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/steam/');
  await expect(page).toHaveTitle('Popcorn Steam');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/steam-carte.png' });
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Touche un endroit' })).toBeVisible();

  await page.goto('/steam/?niveau=1&rouages=50');
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Popcorn court là où on touche.
  await toucher(page, 1240, 980);
  await expect.poll(async () => Math.round((await partie(page)).x)).toBe(1240);
  // Toucher le carré bâtit la tour ; la toucher encore la fait grandir.
  await toucher(page, 1350, 505);
  await expect.poll(async () => (await partie(page)).tour, { timeout: 15_000 }).toBe(1);
  await toucher(page, 1350, 505);
  await expect.poll(async () => (await partie(page)).tour, { timeout: 15_000 }).toBe(2);
  await page.screenshot({ path: 'test-results/steam-jeu.png' });

  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Niveau 1' })).toBeVisible();
  const arret = await partie(page);
  await bouton(page, 'Reprendre').click();
  await expect.poll(async () => (await partie(page)).temps).toBeGreaterThan(arret.temps);
  expect(erreurs).toEqual([]);
});

test('Popcorn Steam : tout le champ de bataille se voit, debout et couché', async ({ page }) => {
  for (const [width, height] of [
    [360, 643],
    [360, 780],
    [643, 360],
    [844, 390],
    [820, 1180],
  ]) {
    await page.setViewportSize({ width: width!, height: height! });
    await page.goto('/steam/?niveau=3&robot');
    await expect
      .poll(() =>
        page.evaluate(() => {
          const { vue, partie } = (window as unknown as Partial<Fenetre>).popcornSteam ?? {};
          if (!vue || !partie) return false;
          // Les deux routes, les carrés et la jauge de l'usine.
          const debout = innerHeight > innerWidth;
          const barre = document.querySelector('#jeu header')!.getBoundingClientRect();
          const haut = vue.y + (debout ? (barre.bottom * vue.haut) / innerHeight : 0);
          const lieux = [...partie.machines, { x: 960, y: 10 }, { x: 1792, y: 1490 }];
          return lieux.every(
            ({ x, y }) => x > vue.x && x < vue.x + vue.large && y > haut && y < vue.y + vue.haut,
          );
        }),
      )
      .toBe(true);
  }
});

test('Popcorn Steam : choisir une machine, puis un bonus', async ({ page }) => {
  await page.goto('/steam/?niveau=8&rouages=10');
  await expect(bouton(page, 'Pause')).toBeVisible();
  // Un carré libre ouvre le choix : 25 rouages en poche, l'éclair est trop cher.
  await toucher(page, 1376, 780);
  await expect(bouton(page, 'Éclair : 30 rouages')).toBeDisabled();
  // Le doigt s'est levé : la fenêtre reste, et rien n'est choisi à sa place.
  await page.waitForTimeout(500);
  await expect(page.locator('.chantier')).toBeVisible();
  // À côté, on n'en veut pas ; on touche encore le carré, et on choisit.
  await page.touchscreen.tap(200, 20);
  await expect(page.locator('.chantier')).toBeHidden();
  await toucher(page, 1376, 780);
  await page.screenshot({ path: 'test-results/steam-choix.png' });
  await bouton(page, 'Catapulte : 25 rouages').tap();
  await expect.poll(async () => (await partie(page)).tour, { timeout: 15_000 }).toBe(1);

  await page.evaluate(() => {
    const { partie: p } = (window as unknown as Fenetre).popcornSteam;
    p.temps = p.pauses[0]!;
  });
  await expect(page.getByRole('heading', { name: 'Choisis !' })).toBeVisible();
  // On en prend toujours un : Échap ne saute pas le choix.
  for (let i = 0; i < 4; i++) await page.keyboard.press('Escape');
  await expect(page.locator('.bonus .choix')).toHaveCount(3);
  const { temps } = await partie(page);
  await page.locator('.bonus .choix').first().tap();
  await expect.poll(async () => (await partie(page)).temps).toBeGreaterThan(temps);
});

test('Popcorn Steam : tout mangé, on rejoue ou on rentre', async ({ page }) => {
  await page.goto('/steam/?niveau=7');
  await expect(bouton(page, 'Pause')).toBeVisible();
  // L'usine est vide.
  await page.evaluate(() => {
    const { partie: p } = (window as unknown as Fenetre).popcornSteam;
    p.popcorn = 0;
  });
  await expect(page.getByRole('heading', { name: 'Ils ont tout mangé !' })).toBeVisible();
  await bouton(page, 'Rejouer').click();
  await expect(bouton(page, 'Pause')).toBeVisible();
});

test('Popcorn Steam : gagner ouvre le niveau suivant, même après un retour', async ({ page }) => {
  await page.goto('/steam/?essai');
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Un seul zombie reste à venir : Popcorn l'attend au bord de la route, longtemps sur une machine
  // sans carte graphique.
  test.slow();
  await page.evaluate(() => {
    const { partie: p } = (window as unknown as Fenetre).popcornSteam;
    p.file.splice(1);
  });
  await expect(page.locator('.moisson')).toBeVisible({ timeout: 60_000 });
  await rangerAutocollants(page, 'steam-1');
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
  await page.goto('/steam/');
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
  await expect(bouton(page, 'Niveau 3')).toBeDisabled();
  // Il vient de commencer : rien n'est nouveau pour lui.
  await expect(page.locator('#fenetre')).toBeHidden();
});

test('Popcorn Steam : partir pendant la fête ne perd pas la victoire', async ({ page }) => {
  await page.goto('/steam/?essai');
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  await bouton(page, 'OK').click();
  // Plus aucun zombie : c'est gagné, et on s'en va tout de suite.
  await page.evaluate(async () => {
    const { partie: p } = (window as unknown as Fenetre).popcornSteam;
    p.file.length = 0;
    while (p.etat !== 'gagne') await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    document.querySelector<HTMLElement>('[data-fait="pause"]')!.click();
  });
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
});

test('Popcorn Steam : la carte continue sans fin', async ({ page }) => {
  await page.goto('/steam/?carte=300');
  await expect(bouton(page, 'Niveau 300')).toBeInViewport();
  await expect(bouton(page, 'Niveau 301')).toBeDisabled();
  // Seuls les mondes autour de l'écran sont dans la page : l'écran, un de plus au-dessus et un
  // au-dessous. Le nombre de mondes dépend donc de la hauteur de l'écran.
  const { la, permis } = await page.locator('#etages').evaluate((etages) => {
    const terres = etages.querySelectorAll<HTMLElement>('.terre');
    const ecrans = 3 * etages.parentElement!.clientHeight;
    return { la: terres.length, permis: Math.ceil(ecrans / terres[0]!.offsetHeight) + 1 };
  });
  expect(la).toBeLessThanOrEqual(permis);
  expect(permis).toBeLessThan(7);
});

test('Popcorn Steam : la progression vient du compte, et le classement des copains', async ({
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
  await page.route('**/api/steam/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement') ? { lignes } : { progression },
    }),
  );
  await page.goto('/steam/');
  await expect(bouton(page, 'Niveau 9')).toBeInViewport();
  // Le vrai site refuse les styles écrits dans le HTML : chaque niveau doit quand même être à sa place.
  await expect(page.locator('.attend')).toBeInViewport({ ratio: 0.9 });
  await expect(page.locator('#points')).toHaveText('20');
  // Il jouait déjà : la mise à jour se raconte une fois, puis plus jamais.
  await expect(page.getByRole('heading', { name: 'Du nouveau !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/steam-nouveautes.png' });
  await bouton(page, 'Fermer').click();
  await page.reload();
  await rangerAutocollants(page, 'steam-1', 'steam-2');
  await expect(page.locator('#points')).toHaveText('20');
  await expect(page.locator('#fenetre')).toBeHidden();

  await bouton(page, 'Classement').click();
  await expect(page.getByText('Encore 5 rouages dorés pour doubler Tom.')).toBeVisible();
  await expect(page.locator('#podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await expect(page.locator('#suite .pseudo')).toHaveText(['Max', 'Samuel-le-Grand', 'Capucine']);
  await page.screenshot({ path: 'test-results/steam-classement.png' });
  await bouton(page, 'Toujours').click();
  await expect(page.locator('#podium .total')).toHaveText(['90', '63', '51']);
  await bouton(page, 'Fermer').click();

  // Le cadeau du jour sert au premier niveau lancé, une seule fois.
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Cadeau du jour' })).toBeVisible();
  await expect(page.getByText('5 rouages déjà en poche !')).toBeVisible();
});
