import { nouveauDe } from '../packages/content/src/jeux';
import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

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

/** Attend la fin des animations. */
const libre = (page: Page) =>
  page.waitForFunction(() => !(window as unknown as Fenetre).popcornPop.etat.occupe);
/** Joue un bon coup, du bout du doigt. */
async function glisser(page: Page): Promise<void> {
  await libre(page);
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
}

test('Popcorn Pop : la carte, un coup au doigt, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/pop/');
  await expect(page).toHaveTitle('Popcorn Pop');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  // Une zone qui remplit exactement l'écran ferait glisser les boutons sur Android (style.css).
  expect(
    await page.locator('#chemin').evaluate((e) => e.getBoundingClientRect().height - innerHeight),
  ).toBe(1);
  await page.screenshot({ path: 'test-results/pop-carte.png' });
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'Popcorn a faim' })).toBeVisible();
  await bouton(page, 'OK').click();
  await bouton(page, 'Pause').click();
  await bouton(page, 'Carte').click();
  await expect(bouton(page, 'Niveau 1')).toBeVisible();

  await page.goto('/pop/?niveau=1');
  await bouton(page, 'OK').click();
  await glisser(page);
  await expect(page.locator('#coups')).toHaveText('13 coups');
  await libre(page);
  await page.screenshot({ path: 'test-results/pop-jeu.png' });
  expect(erreurs).toEqual([]);
});

test('Popcorn Pop : chaque monde a sa façon de jouer', async ({ page }) => {
  test.slow();
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  for (const [niveau, titre, reste] of [
    [11, 'Fais rouler les pastèques', /^Pastèques à sortir : [1-9]/],
    [41, 'Fais chauffer le maïs', /^Grains à faire éclater : [1-9]/],
    [61, 'La tête en bas', /^Étoiles à sortir : [1-9]/],
  ] as const) {
    await page.goto(`/pop/?niveau=${niveau}`);
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await bouton(page, 'OK').click();
    await expect(page.getByRole('img', { name: reste })).toBeVisible();
  }
  // Dans l'espace, la gravité se retourne à chaque coup.
  await expect(page.locator('.fleche')).not.toHaveClass(/haut/);
  await glisser(page);
  await expect(page.locator('.fleche')).toHaveClass(/haut/);
  await glisser(page);
  await expect(page.locator('.fleche')).not.toHaveClass(/haut/);
  await page.screenshot({ path: 'test-results/pop-espace.png' });
  // La carte passe d'un monde à l'autre sans rien entre les deux.
  await page.goto('/pop/?carte=21');
  await expect(bouton(page, 'Niveau 21')).toBeVisible();
  await page.screenshot({ path: 'test-results/pop-passage.png' });
  expect(erreurs).toEqual([]);
});

test('Popcorn Pop : le menu, l’aide et la pause', async ({ page }) => {
  await page.goto('/pop/');
  await bouton(page, 'Menu').click();
  const fenetre = page.getByRole('dialog');
  const musique = fenetre.getByRole('switch', { name: 'Musique' });
  await expect(musique).toBeChecked();
  await musique.click();
  await expect(musique).not.toBeChecked();
  // Le curseur descend à zéro quand c'est coupé ; le bouger rallume, et le choix est gardé.
  const force = fenetre.getByRole('slider', { name: 'Musique' });
  await expect(force).toHaveValue('0');
  await force.fill('80');
  await expect(musique).toBeChecked();
  await page.reload();
  await bouton(page, 'Menu').click();
  await expect(force).toHaveValue('80');
  await bouton(page, 'Aide').click();
  await bouton(page, 'Fais rouler les pastèques').click();
  await expect(fenetre).toContainText('elles sortent par le bas');
  await page.screenshot({ path: 'test-results/pop-aide.png' });
  // La flèche ramène au menu, Échap aussi ; la croix ferme tout.
  await bouton(page, 'Retour').click();
  await bouton(page, 'Aide').click();
  await page.keyboard.press('Escape');
  await expect(bouton(page, 'Changer de jeu')).toBeVisible();
  await bouton(page, 'Fermer').click();
  await expect(fenetre).toBeHidden();

  // La pause rappelle ce qu'il faut faire, et le choix du son est gardé.
  await page.goto('/pop/?niveau=12');
  await bouton(page, 'OK').click();
  await bouton(page, 'Pause').click();
  await expect(fenetre).toContainText('Fais rouler les pastèques');
  await expect(force).toHaveValue('80');
  await bouton(page, 'Reprendre').click();
  await expect(fenetre).toBeHidden();
});

test('Popcorn Pop : tout le monde a mangé, le jeu montre ce qui reste', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const mission = page.locator('#titre-niveau');
  await page.goto('/pop/?niveau=12');
  await bouton(page, 'OK').click();
  await libre(page);
  await expect(mission).not.toHaveClass(/manque/);
  // Les ventres sont pleins : seules les pastèques empêchent de gagner.
  await page.goto('/pop/?niveau=12&repus');
  await bouton(page, 'OK').click();
  await libre(page);
  await expect(mission).toHaveClass(/manque/);
  await page.screenshot({ path: 'test-results/pop-manque.png' });
  await glisser(page);
  await libre(page);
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

/** Un joueur connecté et son serveur, joués par la page de test. */
async function connecter(page: Page, etat: Record<string, unknown>) {
  const serveur = {
    jour: '2026-12-25',
    progression: { version: 1, niveau: 3, graines: [3, 2], scores: [7000, 9000], echecs: 0 },
    bonus: 1000,
    gouters: 1,
    fleurs: 6,
    loto: null as unknown,
    puzzle: 0,
    ...etat,
  };
  await page.route('**/api/defis/**', (route) =>
    route.fulfill({ json: { joueur: { pseudo: 'Zoe', avatar: '' }, amis: [] } }),
  );
  // Le temps de jeu, sans limite des parents (`e2e/parents.spec.ts` les vérifie).
  await page.route('**/api/temps', (route) =>
    route.fulfill({ json: { maintenant: Date.now(), ailleurs: 0, regles: null } }),
  );
  // La fenêtre « Du nouveau ! » est déjà vue (`e2e/tricycle.spec.ts` la vérifie).
  await page.addInitScript(
    (vu) => localStorage.setItem('foliii.nouveautes-vues.v1.pop', vu),
    nouveauDe('pop') ?? '',
  );
  await page.addInitScript(() =>
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: 0 },
        joueur: { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false },
      }),
    ),
  );
  await page.route('**/api/pop/**', async (route) => {
    const quoi = route.request().url().split('/api/pop/')[1];
    if (quoi === 'loto') {
      const gain = { points: 2000, gouters: 1 };
      const bouquet = { points: 5000, gouters: 3 };
      Object.assign(serveur, { fleurs: 7, gouters: 5, bonus: 8000 });
      serveur.loto = { gain, dore: false, bouquet };
    }
    if (quoi === 'gouter') serveur.gouters--;
    const ligne = (pseudo: string, semaine: number, moi = false) => ({
      ...{ pseudo, moi, semaine },
      ...{ toujours: semaine * 3, puzzle: 0 },
    });
    await route.fulfill({
      json:
        quoi === 'classement'
          ? {
              lignes: [
                ligne('Zoe', 17_000, true),
                ligne('Tom', 21_500),
                ligne('Lina', 30_250),
                ligne('Max', 8200),
                ligne('Samuel-le-Grand', 950),
              ],
            }
          : serveur,
    });
  });
}

test('Popcorn Pop : le loto du jour, la guirlande et le classement', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await connecter(page, {});
  await page.goto('/pop/');
  await expect(page.locator('#points')).toContainText(/17.000/);
  await page.screenshot({ path: 'test-results/pop-carte-connecte.png' });
  await bouton(page, 'Loto').click();
  await expect(page.getByText('Lequel fait pop ?')).toBeVisible();
  await page.screenshot({ path: 'test-results/pop-loto.png' });
  await bouton(page, 'Grain 3').click();
  await expect(page.locator('#gain')).toContainText(/2.000/);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/pop-loto-ouvert.png' });
  await expect(page.getByRole('heading', { name: 'Guirlande finie !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/pop-bouquet.png' });
  // « OK » ferme tout : la carte revient, avec les points gagnés.
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  await rangerAutocollants(page, 'pop-3');
  await expect(page.locator('#points')).toContainText(/24.000/);
  // Déjà joué aujourd'hui : on revoit son lot, plus aucun grain à toucher.
  await bouton(page, 'Loto').click();
  await expect(page.getByText('Reviens demain')).toBeVisible();
  await expect(page.locator('#grains button:enabled')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/pop-loto-deja.png' });
  await bouton(page, 'OK').click();

  await bouton(page, 'Classement').click();
  await expect(page.getByText(/Encore 4.501 points pour doubler Tom\./)).toBeVisible();
  await page.screenshot({ path: 'test-results/pop-classement.png' });
  await bouton(page, 'Puzzle').click();
  await expect(page.getByText('Gagne le puzzle du jour')).toBeVisible();
  await bouton(page, 'Fermer').click();
  expect(erreurs).toEqual([]);
});

test('Popcorn Pop : le puzzle du jour s’ouvre, et sans réseau on le dit', async ({ page }) => {
  await connecter(page, { puzzle: 12_400 });
  await page.goto('/pop/');
  await bouton(page, 'Puzzle').click();
  await expect(page.getByText(/Ton meilleur score : 12.400/)).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Jouer' }).click();
  // Un monde encore jamais joué sur cet appareil : sa consigne d'abord.
  await bouton(page, 'OK').click();
  // En haut, la mission du monde visité ; le titre se lit en pause.
  await expect(page.locator('#titre-niveau')).toHaveAttribute('aria-label', / : \d+$/);
  await page.screenshot({ path: 'test-results/pop-puzzle.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Puzzle du jour' })).toBeVisible();
  await bouton(page, 'Carte').click();
  await page.unroute('**/api/pop/**');
  await page.route('**/api/pop/**', (route) => route.abort());
  await bouton(page, 'Loto').click();
  await expect(page.getByRole('heading', { name: 'Pas de réseau' })).toBeVisible();
  await bouton(page, 'Retour').click();
  await expect(bouton(page, 'Niveau 3')).toBeVisible();
});

test('Popcorn Pop : un goûter fait repartir une partie perdue', async ({ page }) => {
  // Le robot perd le niveau 49 de justesse, puis le gagne avec les coups du goûter.
  test.slow();
  await connecter(page, {
    progression: {
      ...{ version: 1, niveau: 49, echecs: 0 },
      ...{ graines: Array(48).fill(1), scores: Array(48).fill(6000) },
    },
  });
  await page.goto('/pop/?robot');
  await rangerAutocollants(page, 'pop-1', 'pop-2', 'pop-4');
  await bouton(page, 'Niveau 49').click();
  // Première partie au volcan sur cet appareil : sa consigne se lit une fois.
  await expect(page.getByRole('dialog')).toContainText('maïs');
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Goûter (1)')).toBeVisible({ timeout: 60_000 });
  // Sans réseau : on le dit, et « Retour » ramène au choix, pas à un plateau figé.
  await page.route('**/api/pop/gouter', (route) => route.abort());
  await bouton(page, 'Goûter (1)').click();
  await expect(page.getByRole('heading', { name: 'Pas de réseau' })).toBeVisible();
  await bouton(page, 'Retour').click();
  await page.unroute('**/api/pop/gouter');
  await bouton(page, 'Goûter (1)').click();
  await expect(page.locator('#coups')).toContainText('coup');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(bouton(page, 'Suivant')).toBeVisible({ timeout: 45_000 });
  // Gagné avec une aide : un défi demande de rejouer sans elle.
  await bouton(page, 'Défier un ami').click();
  await expect(page.getByText('Tu avais une aide')).toBeVisible();
  // La flèche ramène au résultat ; la croix, partie finie, à la carte.
  await bouton(page, 'Retour').click();
  await expect(bouton(page, 'Suivant')).toBeVisible();
  await bouton(page, 'Défier un ami').click();
  await bouton(page, 'Fermer').click();
  await expect(page.locator('#carte')).toBeVisible();
});
