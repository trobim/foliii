import { expect, test, type Page } from '@playwright/test';
import { avancer, creerDefi, Enregistreur, RIEN, robot } from '../apps/metal/src/regles';
import { creerNiveau } from '../apps/pop/src/regles';
import {
  commandesRobot,
  CourseDefi,
  PAS_DEFI,
  REGLAGE_DEFI,
} from '../packages/game-core/src/piste';
import type { TraceTricycle } from '../packages/protocol/src/defis';
import { rangerAutocollants } from './autocollants';
import { fermeConnue } from './ferme';
import { sansPeindre } from './images';

/** Les défis entre amis : la page des jeux, puis une partie dans chaque jeu. L'API est imitée. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const id = (n: number) => `${n}2222222-2222-4222-8222-222222222222`;
const ami = (n: number, pseudo: string, etat: string, plus = {}) => ({
  ...{ id: id(n), pseudo, etat, avatar: 'dessin-magie', la: false, moi: 2, lui: 1 },
  ...{ jours: etat === 'libre' ? 0 : 2, niveau: null, score: null, ...plus },
});

async function connecter(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 9e15 };
    const joueur = { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur, revision: 1 }));
  });
}
/** Mila attend une réponse ; `recu` retient ce que le jeu envoie. */
async function imiter(
  page: Page,
  jeu: string,
  defi: {
    niveau: number;
    score?: number;
    trace: unknown;
    moi?: number;
    lui?: number;
    suite?: boolean;
    refus?: boolean;
  },
) {
  const recu: { chemin: string; corps: Record<string, unknown> }[] = [];
  const mila = ami(1, 'Mila', 'moi', { niveau: defi.niveau, score: defi.score ?? 3 });
  await page.route('**/api/defis/**', (route) => {
    const chemin = new URL(route.request().url()).pathname.replace(`/api/defis/${jeu}`, '');
    if (chemin === '')
      return route.fulfill({
        json: {
          joueur: { pseudo: 'Zoe', avatar: 'feutrine-popcorn' },
          amis: [ami(2, 'Tom', 'lui'), ami(3, 'Lulu', 'libre', { la: true }), mila],
        },
      });
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { ...mila, numero: 4, trace: defi.trace, fin: null } });
    recu.push({ chemin, corps: route.request().postDataJSON() as Record<string, unknown> });
    if (defi.refus) return route.fulfill({ status: 400, json: { erreur: 'partieInvalide' } });
    // La réponse ne finit pas toujours le défi : dans Guard, c'est d'abord à Mila de défendre.
    if (defi.suite)
      return route.fulfill({
        json: { ...ami(1, 'Mila', 'lui'), numero: 4, trace: null, fin: null },
      });
    const fin = { numero: 4, niveau: defi.niveau, moi: defi.moi ?? 0, lui: defi.lui ?? 3 };
    return route.fulfill({
      json: { ...ami(1, 'Mila', 'libre', { lui: 2 }), numero: 4, trace: null, fin },
    });
  });
  return recu;
}

test('Défis : la page des jeux mène droit à celui qui attend', async ({ page }) => {
  await connecter(page);
  await page.route('**/api/defis', (route) =>
    route.fulfill({
      json: {
        defis: [{ jeu: 'tricycle', ...ami(1, 'Mila', 'moi', { score: 15 }) }],
      },
    }),
  );
  await page.goto('/');
  const banniere = page.getByTestId('defi-banniere');
  await expect(banniere).toContainText('Mila te défie !');
  await expect(banniere).toContainText('Popcorn Tricycle, 15 servis');
  await expect(banniere).toHaveAttribute('href', '/tricycle/#defis');
  await expect(page.locator('.jeu-defi')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/defis-page.png' });
});

test('Défis : la croix ferme la bannière, les cartes gardent leur mot', async ({ page }) => {
  await connecter(page);
  const defis = [
    { jeu: 'tricycle', ...ami(1, 'Mila', 'moi', { score: 15 }), depuis: 200 },
    { jeu: 'pop', ...ami(2, 'Tom', 'fini'), depuis: 100 },
  ];
  await page.route('**/api/defis', (route) => route.fulfill({ json: { defis } }));
  await page.goto('/');
  const banniere = page.getByTestId('defi-banniere');
  await expect(banniere).toContainText('Mila te défie !');
  await page.screenshot({ path: 'test-results/defis-croix.png' });
  await bouton(page, 'Fermer').click();
  // Tout ce qui attendait se range d'un coup, et reste rangé à la visite suivante.
  await expect(banniere).toHaveCount(0);
  await expect(page).toHaveURL('/');
  await page.reload();
  await expect(page.locator('.jeu-defi')).toHaveText(['Résultat !', 'À toi !']);
  await expect(page.getByRole('link', { name: /Popcorn Pop.*Résultat !/ })).toHaveAttribute(
    'href',
    '/pop/#defis',
  );
  await expect(banniere).toHaveCount(0);
  await page.screenshot({ path: 'test-results/defis-croix-fermee.png' });
  // Un nouveau défi la ramène.
  defis.unshift({ jeu: 'guard', ...ami(3, 'Lulu', 'moi'), depuis: 300 });
  await page.reload();
  await expect(banniere).toContainText('Lulu te défie !');
});

test('Défis : dans Popcorn Tricycle, l’ami roule à côté et le résultat arrive', async ({
  page,
}) => {
  await connecter(page);
  // Un ami arrêté au départ : on le voit, et la partie finit vite (quatre chutes) sans rien toucher.
  const trace: TraceTricycle = [
    [40, 60, 0],
    [60, 60, 3],
  ];
  const recu = await imiter(page, 'tricycle', { niveau: 2, trace });
  await page.goto('/tricycle/#defis');
  await expect(page.locator('.defis .defi-qui b')).toHaveText(['Mila', 'Lulu', 'Tom']);
  await expect(page.locator('#defis-neufs')).toHaveText('1');
  await page.screenshot({ path: 'test-results/defis-liste.png', animations: 'disabled' });
  await bouton(page, 'Jouer : Mila').click();
  // Qui n'a jamais roulé apprend d'abord.
  for (const titre of ['Un pouce dans le coin', 'Ramasse, lance !', 'Fais mieux que Mila']) {
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await bouton(page, 'OK').click();
  }
  await expect(page.locator('#contre .lui b')).toHaveText('3');
  await page.screenshot({ path: 'test-results/defis-tricycle.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Contre Mila' })).toBeVisible();
  await expect(bouton(page, 'Rejouer')).toHaveCount(0);
  await bouton(page, 'Arrêter').click();
  await expect(page.locator('#carte')).toBeVisible();
  // Arrêter n'envoie rien : le défi attend toujours.
  expect(recu).toEqual([]);
});

test('Défis : dans Popcorn Pop, le même plateau et la réponse envoyée', async ({ page }) => {
  test.setTimeout(90_000);
  await connecter(page);
  const recu = await imiter(page, 'pop', { niveau: 1, trace: [10, 20, 3000] });
  await page.route('**/reponse', (route) => route.abort());
  await page.goto('/pop/?robot#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Popcorn a faim' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.getByRole('heading', { name: 'Fais mieux que Mila' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.locator('#coups')).toContainText(String(creerNiveau(1).coups));
  await expect(page.locator('#contre .lui b')).toHaveText(/3.000/, { timeout: 30_000 });
  await page.screenshot({ path: 'test-results/defis-pop.png' });
  // La réponse ne part pas : le score reste là, on réessaie.
  await expect(page.getByText('Ton score est gardé ici')).toBeVisible({ timeout: 60_000 });
  await page.unroute('**/reponse');
  await bouton(page, 'Réessayer').click();
  await expect(page.getByRole('heading', { name: 'Mila gagne !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-resultat.png', animations: 'disabled' });
  expect(recu[0]).toMatchObject({ chemin: `/${id(1)}/reponse`, corps: { numero: 4 } });
  expect((recu[0]!.corps.resultat as unknown[]).length).toBeGreaterThan(2);
  await bouton(page, 'Revanche').click();
  await expect(page.getByRole('heading', { name: 'Fais ton meilleur score' })).toBeVisible();
  await bouton(page, 'OK').click();
  await bouton(page, 'Pause').click();
  await bouton(page, 'Arrêter').click();
  // Un défi ne fait pas avancer la carte : on en est toujours au niveau 1.
  await expect(page.locator('#points')).toContainText(/^0/);
});

test('Défis : dans Popcorn Steam, tenir plus longtemps que l’ami', async ({ page }) => {
  await connecter(page);
  const recu = await imiter(page, 'steam', { niveau: 8, trace: [20, 20, 20, 0], moi: 187, lui: 3 });
  // Le robot joue à notre place.
  await page.goto('/steam/?robot#defis');
  await expect(page.getByText('0:03. À toi !')).toBeVisible();
  await bouton(page, 'Jouer : Mila').click();
  // Qui n'a jamais joué apprend d'abord.
  const titres = ['Touche un endroit', 'Ramasse et construis', 'Tiens plus longtemps que Mila'];
  for (const titre of titres) {
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
    await bouton(page, 'OK').click();
  }
  await expect(page.locator('#contre .lui b')).toHaveText('0:03');
  await expect(page.getByText('Mila est dépassé !')).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/defis-steam.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Contre Mila' })).toBeVisible();
  await expect(bouton(page, 'Rejouer')).toHaveCount(0);
  await bouton(page, 'Reprendre').click();
  // Sans attendre quatre minutes : l'usine est vide.
  await page.evaluate(() => {
    type Essai = { popcornSteam: { partie: { popcorn: number } } };
    (window as unknown as Essai).popcornSteam.partie.popcorn = 0;
  });
  await expect(page.getByRole('heading', { name: 'Tu as tenu plus longtemps !' })).toBeVisible();
  await expect(page.locator('.defi-fin strong')).toHaveText(['3:07', '0:03']);
  await page.screenshot({ path: 'test-results/defis-steam-fin.png', animations: 'disabled' });
  const { resultat } = recu[0]!.corps as { resultat: number[] };
  expect(resultat.length).toBeGreaterThan(3);
  expect(resultat.at(-1)).toBe(0);

  // La revanche : personne à battre, on voit seulement son temps.
  await bouton(page, 'Revanche').click();
  await expect(
    page.getByRole('heading', { name: 'Tiens le plus longtemps possible' }),
  ).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.locator('#contre b')).toHaveText(['0:01']);
  await bouton(page, 'Pause').click();
  await bouton(page, 'Arrêter').click();
  // Un défi ne fait pas avancer la carte.
  await expect(page.locator('#points')).toHaveText('0');
  expect(recu).toHaveLength(1);
});

/** Un miroir puis un prisme, trois grains. */
const CASSE_TETE = [
  '......',
  '>..\\..',
  '....#.',
  '#.....',
  'b..p.r',
  '......',
  '..#j..',
  '......',
];
/** Du tiroir (`de` : sa place) ou du plateau (une case), vers une case. */
async function glisser(page: Page, de: number | [number, number], [x, y]: [number, number]) {
  const lu = await page.locator('#toile').getAttribute('data-reperes');
  const r = JSON.parse(lu!) as { x: number; y: number; c: number; places: P[] };
  type P = { x: number; y: number };
  const centre = (a: number, b: number): P => ({
    x: r.x + (a + 0.5) * r.c,
    y: r.y + (b + 0.5) * r.c,
  });
  const a = typeof de === 'number' ? r.places[de]! : centre(...de);
  const b = centre(x, y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 3 });
  await page.mouse.up();
}
async function toucher(page: Page, x: number, y: number) {
  const lu = await page.locator('#toile').getAttribute('data-reperes');
  const r = JSON.parse(lu!) as { x: number; y: number; c: number };
  await page.mouse.click(r.x + (x + 0.5) * r.c, r.y + (y + 0.5) * r.c);
}

test('Défis : dans Popcorn Machine, inventer un casse-tête et l’envoyer', async ({ page }) => {
  await connecter(page);
  const recu = await imiter(page, 'machine', { niveau: 8, trace: CASSE_TETE });
  await page.goto('/machine/');
  await expect(page.locator('#defis-neufs')).toHaveText('1');
  await bouton(page, 'Menu').click();
  await page.screenshot({ path: 'test-results/defis-machine-menu.png', animations: 'disabled' });
  await bouton(page, 'Défis').click();
  await expect(page.getByText('Son défi t’attend')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-machine-liste.png', animations: 'disabled' });
  await bouton(page, 'Inventer : Lulu').click();
  await expect(page.getByText('Pose une torche.')).toBeVisible();
  const [torche, jaune, rouge, bleu, caisse, miroir, prisme] = [0, 1, 2, 3, 4, 5, 6];
  await glisser(page, torche, [0, 1]);
  await expect(page.getByText('Ajoute un grain.')).toBeVisible();
  await glisser(page, jaune, [4, 1]);
  await expect(page.getByText('Trop facile ! Ajoute un miroir.')).toBeVisible();
  // Déplacer, tourner, enlever.
  await glisser(page, [4, 1], [3, 6]);
  await glisser(page, miroir, [3, 1]);
  await toucher(page, 3, 1);
  await glisser(page, prisme, [3, 4]);
  await glisser(page, rouge, [5, 4]);
  await glisser(page, bleu, [1, 5]);
  for (const k of [
    [4, 2],
    [0, 3],
    [2, 6],
  ] as [number, number][])
    await glisser(page, caisse, k);
  await page.screenshot({ path: 'test-results/defis-machine-atelier.png' });
  // Pas encore prêt : il dit pourquoi.
  await bouton(page, 'Envoyer : Lulu').click({ force: true });
  await expect(page.getByText('Éclaire tous les grains.')).toBeVisible();
  await glisser(page, [1, 5], [0, 4]);
  await expect(bouton(page, 'Envoyer : Lulu')).toHaveAttribute('aria-disabled', 'false');
  await page.screenshot({ path: 'test-results/defis-machine-pret.png' });

  // Il se garde quand on part, et revient.
  await page.reload();
  await page.goto('/machine/#defis');
  await bouton(page, 'Inventer : Lulu').click();
  await bouton(page, 'Envoyer : Lulu').click();
  await expect(page.getByRole('heading', { name: 'C’est envoyé !' })).toBeVisible();
  expect(recu).toEqual([{ chemin: `/${id(3)}`, corps: { niveau: 1, resultat: CASSE_TETE } }]);
  await bouton(page, 'OK').click();
  await expect(page.locator('#carte')).toBeVisible();
});

test('Défis : dans Popcorn Machine, résoudre celui d’un ami', async ({ page }) => {
  await connecter(page);
  const recu = await imiter(page, 'machine', { niveau: 8, trace: CASSE_TETE, moi: 1, lui: 0 });
  await page.goto('/machine/#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Signé Mila' })).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-machine-recu.png' });
  await bouton(page, 'Lancer').click();
  await expect(page.getByText('Un grain attend encore sa lumière.')).toBeVisible();
  await bouton(page, 'Recommencer').click();
  await glisser(page, 0, [3, 1]);
  await toucher(page, 3, 1);
  await glisser(page, 1, [3, 4]);
  await bouton(page, 'Lancer').click();
  await expect(page.getByRole('heading', { name: 'Bien trouvé !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-machine-fin.png', animations: 'disabled' });
  expect(recu).toMatchObject([{ corps: { numero: 4, resultat: CASSE_TETE } }]);
  // La revanche : à son tour d'en inventer un, sans l'ampoule de la partie d'avant.
  await bouton(page, 'En faire un').click();
  await expect(bouton(page, 'Envoyer : Mila')).toBeVisible();
  await expect(page.locator('#solution')).toBeHidden();
  await page.locator('#retour').click();
  await expect(page.locator('#carte')).toBeVisible();
});

test('Défis : dans Popcorn Machine, demander la solution donne le point à l’ami', async ({
  page,
}) => {
  await connecter(page);
  const recu = await imiter(page, 'machine', { niveau: 8, trace: CASSE_TETE, moi: 0, lui: 1 });
  await page.goto('/machine/#defis');
  await bouton(page, 'Jouer : Mila').click();
  await bouton(page, 'Solution').click();
  await expect(page.getByText('Alors Mila gagne le point.')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-machine-aide.png', animations: 'disabled' });
  await page.locator('#fenetre').getByRole('button', { name: 'Solution', exact: true }).click();
  await expect(page.getByText('Voilà la solution !')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-machine-solution.png' });
  await expect(page.getByRole('heading', { name: 'Mila gagne !' })).toBeVisible();
  expect(recu).toMatchObject([{ corps: { numero: 4, resultat: null } }]);
});

test('Défis : dans Popcorn Farm, la course contre le cochon d’Inde de l’ami', async ({ page }) => {
  test.setTimeout(180_000);
  await connecter(page);
  await page.route('**/api/ferme', (route) => route.fulfill({ status: 503, json: {} }));
  // Mila a couru sans une faute.
  const mila = new CourseDefi(12, null);
  while (mila.vue.place === null)
    mila.avancer(PAS_DEFI, commandesRobot(mila.vue, 'parfait', REGLAGE_DEFI));
  const trace = { coureur: { type: 'chocolat', graine: 'chocolat' }, gestes: mila.gestes };
  const recu = await imiter(page, 'farm', { niveau: 12, score: 2966, trace, moi: 3512, lui: 2966 });
  await page.goto('/farm/#defis');
  await expect(page.getByText('29,66 s. À toi !')).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'test-results/defis-farm-liste.png', animations: 'disabled' });
  await bouton(page, 'Jouer : Mila').click();

  // Je choisis mon coureur dans ma ferme : chacun a son portrait.
  const course = page.locator('.course');
  await expect(page.getByRole('heading', { name: 'Qui court contre Mila ?' })).toBeVisible();
  const coureurs = page.locator('.course-grille button');
  await expect(coureurs.locator('img')).toHaveCount(await coureurs.count(), { timeout: 30_000 });
  await coureurs.filter({ hasText: 'Chocolat' }).click();
  await expect(coureurs.filter({ hasText: 'Chocolat' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/defis-farm-choix.png', animations: 'disabled' });
  await bouton(page, 'Courir').click();
  await expect(course).toHaveAttribute('data-phase', 'course', { timeout: 20_000 });
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await expect(page.locator('.course-nom')).toHaveText('Mila');
  await expect(page.locator('.course-nom')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'test-results/defis-farm-course.png' });

  await sansPeindre(page, () =>
    expect(page.getByRole('heading', { name: 'Mila arrive en premier !' })).toBeVisible({
      timeout: 120_000,
    }),
  );
  await expect(page.locator('.defi-fin')).toContainText('35,12 s');
  await page.screenshot({ path: 'test-results/defis-farm-resultat.png', animations: 'disabled' });
  expect(recu[0]).toMatchObject({
    chemin: `/${id(1)}/reponse`,
    corps: { numero: 4, resultat: { coureur: { type: 'chocolat' } } },
  });
  // Le premier geste, puis le saut : ce que l'ami rejouera.
  const { gestes } = (recu[0]!.corps as { resultat: { gestes: unknown[] } }).resultat;
  expect(gestes.length).toBeGreaterThan(0);

  await bouton(page, 'Revanche').click();
  await expect(page.getByRole('heading', { name: 'Qui court ?' })).toBeVisible();
  await bouton(page, 'Quitter').click();
  await expect(course).toHaveCount(0);

  // On y revient par l'arche de départ.
  await page.locator('.jeton-course button').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Défier un ami' })).toContainText('1');
  await page.screenshot({ path: 'test-results/defis-farm-arche.png', animations: 'disabled' });
  await page.getByRole('button', { name: 'Défier un ami' }).click();
  await expect(bouton(page, 'Jouer : Mila')).toBeVisible();
});

test('Défis : « Du nouveau ! » se montre une fois à la ferme', async ({ page }) => {
  test.setTimeout(90_000);
  await connecter(page);
  await fermeConnue(page);
  await page.route('**/api/ferme', (route) => route.fulfill({ status: 503, json: {} }));
  await imiter(page, 'farm', { niveau: 12, trace: null });
  await page.goto('/farm/');
  await bouton(page, 'Non').click({ timeout: 20_000 });
  // L'autocollant gagné passe d'abord.
  await expect(page.locator('#nouvel-autocollant')).toBeVisible({ timeout: 20_000 });
  await rangerAutocollants(page, 'farm-1');
  const titre = page.getByRole('heading', { name: 'Du nouveau !' });
  await expect(titre).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: 'test-results/defis-farm-nouveau.png', animations: 'disabled' });
  await bouton(page, 'Essayer').click();
  // Ni mangeoire ni abreuvoir achetés : la carte du garde-manger.
  await expect(page.getByRole('dialog', { name: 'Garde-manger' })).toBeVisible();
  await page.reload();
  await expect(page.locator('.jeton-course button')).toHaveCount(1, { timeout: 30_000 });
  await page.waitForTimeout(4_000);
  await expect(titre).toHaveCount(0);
});

type EssaiGuard = {
  popcornGuard: { vitesse: number; milieuCase(rang: number, col: number): [number, number] };
};
/** Popcorn Guard se joue couché. */
async function coucher(page: Page): Promise<void> {
  if (page.viewportSize()!.width <= 600) await page.setViewportSize({ width: 844, height: 390 });
}
const caseDuJardin = (page: Page, rang: number, col: number) =>
  page.evaluate(
    ([r, c]) => (window as unknown as EssaiGuard).popcornGuard.milieuCase(r!, c!),
    [rang, col],
  );
async function envoyerUn(page: Page, carte: string, rang: number, col: number): Promise<void> {
  await bouton(page, carte).click();
  await page.mouse.click(...(await caseDuJardin(page, rang, col)));
}
/** Une à deux minutes de défense, en quelques secondes. */
const accelerer = (page: Page) =>
  page.evaluate(() => void ((window as unknown as EssaiGuard).popcornGuard.vitesse = 12));

test('Défis : dans Popcorn Guard, poser ses attaquants chez un ami', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  const recu = await imiter(page, 'guard', { niveau: 2, trace: null });
  await page.goto('/guard/?essai');
  await expect(page.locator('#defis-neufs')).toHaveText('1');
  await bouton(page, 'Menu').click();
  await page.screenshot({ path: 'test-results/defis-guard-menu.png', animations: 'disabled' });
  await bouton(page, 'Défis').click();
  await expect(page.getByText('Ses attaquants arrivent !')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-guard-liste.png', animations: 'disabled' });
  await bouton(page, 'Lancer : Lulu').click();
  await expect(page.getByRole('heading', { name: 'Qui attaque Lulu ?' })).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-guard-comment.png', animations: 'disabled' });
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Envoyer')).toBeDisabled();
  await expect(page.locator('#compteur')).toHaveText('20 points');

  await envoyerUn(page, 'Carotte zombie, 1 point', 0, 0);
  // Il reste choisi : on en pose un autre tout de suite, et toucher quelqu'un le reprend.
  await page.mouse.click(...(await caseDuJardin(page, 1, 0)));
  await expect(page.locator('#compteur')).toHaveText('18 points');
  await page.mouse.click(...(await caseDuJardin(page, 1, 0)));
  await expect(page.locator('#compteur')).toHaveText('19 points');
  await envoyerUn(page, 'Renard, 2 points', 3, 2);
  await envoyerUn(page, 'Aspirateur-traîneau, 3 points', 1, 5);
  await envoyerUn(page, 'Carotte géante, 4 points', 2, 7);
  // La carte se glisse aussi.
  const carte = (await bouton(page, 'Carotte géante, 4 points').boundingBox())!;
  await page.mouse.move(carte.x + carte.width / 2, carte.y + carte.height / 2);
  await page.mouse.down();
  await page.mouse.move(...(await caseDuJardin(page, 4, 8)), { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('#compteur')).toHaveText('6 points');
  await page.screenshot({ path: 'test-results/defis-guard-poser.png' });
  await bouton(page, 'Envoyer').click();
  await expect(page.getByRole('heading', { name: 'C’est envoyé !' })).toBeVisible();
  const attaque = [
    ['carotte', 0],
    ['renard', 29],
    ['traineau', 14],
    ['geante', 25],
    ['geante', 44],
  ];
  expect(recu).toEqual([{ chemin: `/${id(3)}`, corps: { niveau: 1, resultat: { attaque } } }]);
  await bouton(page, 'OK').click();
  await expect(page.locator('#carte')).toBeVisible();
});

test('Défis : dans Popcorn Guard, garder son foin puis attaquer à son tour', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  const attaque = [
    ['carotte', 9],
    ['robot', 27],
  ];
  const trace = { attaque, retour: false };
  const recu = await imiter(page, 'guard', { niveau: 2, score: 0, trace, suite: true });
  await page.goto('/guard/?essai#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Garde ton foin' })).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.locator('#contre')).toHaveText('Mila attaque');
  await bouton(page, 'Maïs, 2 popcorns').click();
  await page.mouse.click(...(await caseDuJardin(page, 2, 0)));
  await page.screenshot({ path: 'test-results/defis-guard-defendre.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Contre Mila' })).toBeVisible();
  await expect(bouton(page, 'Rejouer')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/defis-guard-pause.png', animations: 'disabled' });
  await bouton(page, 'Reprendre').click();
  await accelerer(page);
  // Deux rangs vides : deux bottes emportées.
  await expect(page.getByRole('heading', { name: 'Tu as gardé 3 bottes !' })).toBeVisible({
    timeout: 60_000,
  });
  await page.screenshot({ path: 'test-results/defis-guard-garde.png', animations: 'disabled' });

  // La défense est gardée : après un départ, il ne reste qu'à attaquer.
  await page.reload();
  await page.goto('/guard/?essai&#defis');
  await bouton(page, 'Jouer : Mila').click();
  await bouton(page, 'OK').click();
  await envoyerUn(page, 'Aspirateur robot, 2 points', 4, 0);
  await bouton(page, 'Envoyer').click();
  await expect(page.getByText('Au tour de Mila de défendre.')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-guard-suite.png', animations: 'disabled' });
  expect(recu).toMatchObject([
    { chemin: `/${id(1)}/reponse`, corps: { numero: 4, resultat: { attaque: [['robot', 36]] } } },
  ]);
  const { gestes } = (recu[0]!.corps as { resultat: { gestes: number[][] } }).resultat;
  // Le maïs (deuxième carte) au début du troisième rang.
  expect(gestes[0]!.slice(1)).toEqual([1, 0, 18]);
});

test('Défis : dans Popcorn Guard, la dernière défense dit qui gagne', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  const trace = { attaque: [['carotte', 9]], retour: true };
  const recu = await imiter(page, 'guard', { niveau: 3, score: 3, trace, moi: 4, lui: 3 });
  await page.goto('/guard/?essai#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Garde plus de foin que Mila' })).toBeVisible();
  await expect(page.getByText('Mila a gardé 3 bottes sur 5.')).toBeVisible();
  await bouton(page, 'OK').click();
  await expect(page.locator('#contre b')).toHaveText(['5', '3']);
  await page.screenshot({ path: 'test-results/defis-guard-retour.png' });
  await accelerer(page);
  await expect(page.getByRole('heading', { name: 'Ton foin est bien gardé !' })).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.locator('.defi-fin strong')).toHaveText(['4', '3']);
  await page.screenshot({ path: 'test-results/defis-guard-fin.png', animations: 'disabled' });
  expect(recu).toMatchObject([{ corps: { numero: 4, resultat: { gestes: [] } } }]);
  await bouton(page, 'Revanche').click();
  await expect(bouton(page, 'Envoyer')).toBeVisible();
});

test('Défis : dans Popcorn Guard, une défense refusée se rejoue', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  // Celle d'une ancienne version du jeu, restée sur l'appareil.
  await page.addInitScript((ami) => {
    if (sessionStorage.getItem('pret')) return;
    sessionStorage.setItem('pret', '1');
    const joueur = '11111111-1111-4111-8111-111111111111';
    const defense = { joueur, ami, numero: 4, gestes: [], foin: 5 };
    localStorage.setItem('popcorn-guard.defense', JSON.stringify(defense));
  }, id(1));
  const trace = { attaque: [['carotte', 9]], retour: false };
  await imiter(page, 'guard', { niveau: 2, score: 0, trace, refus: true });
  // Après un bowling, où le popcorn ne se compte pas, les points se voient quand même.
  await page.goto('/guard/?essai#defis');
  await page.evaluate(() => document.querySelector('#jeu')!.classList.add('sans-popcorn'));
  await bouton(page, 'Jouer : Mila').click();
  await bouton(page, 'OK').click();
  await expect(page.locator('#compteur')).toBeVisible();
  await envoyerUn(page, 'Renard, 2 points', 1, 1);
  await bouton(page, 'Envoyer').click();
  await expect(page.getByRole('heading', { name: 'Ce défi est fini' })).toBeVisible();
  // La liste, puis la croix : la carte, jamais une partie figée.
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Jouer : Mila')).toBeVisible();
  await bouton(page, 'Fermer').click();
  await expect(page.locator('#carte')).toBeVisible();
  await page.goto('/guard/?essai=2#defis');
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByRole('heading', { name: 'Garde ton foin' })).toBeVisible();
});

/** Mila joue bien dix secondes, puis court sans tirer : elle tombe. */
function passageDeMila() {
  const m = creerDefi('chocolat', 1);
  const film = new Enregistreur();
  while (m.phase === 'jeu') {
    avancer(m, m.t < 600 ? robot(m) : { ...RIEN, droite: true });
    film.noter(m);
  }
  return { trace: film.conclure(m), score: m.score };
}
const metalVite = (page: Page, vitesse: number) =>
  page.evaluate(
    (v) =>
      void ((window as unknown as { popcornMetal: { vitesse: number } }).popcornMetal.vitesse = v),
    vitesse,
  );

test('Défis : dans Popcorn Metal, le héros de l’ami joue à côté, une vie chacun', async ({
  page,
}) => {
  await coucher(page);
  await connecter(page);
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const { trace, score } = passageDeMila();
  const recu = await imiter(page, 'metal', { niveau: 1, score, trace, moi: 14_747, lui: score });
  await page.goto('/metal/?robot#defis');
  await expect(bouton(page, 'Jouer : Mila')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-metal-liste.png' });
  await bouton(page, 'Jouer : Mila').click();
  await expect(page.getByText('Fais mieux que Mila')).toBeVisible();
  await expect(page.getByText('Une seule vie !')).toBeVisible();
  await page.screenshot({ path: 'test-results/defis-metal-but.png' });
  await bouton(page, 'JOUER').click();
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'test-results/defis-metal-a-cote.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Contre Mila' })).toBeVisible();
  await expect(page.locator('.suite [data-va=carte]')).toBeHidden();
  await page.screenshot({ path: 'test-results/defis-metal-pause.png' });
  await bouton(page, 'REPRENDRE').click();
  await metalVite(page, 12);
  await expect(page.getByRole('heading', { name: 'Tu gagnes !' })).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('.defi-bilan dd')).toHaveCount(3);
  await expect(page.locator('.defi-bilan')).toContainText('Vie qui reste');
  await page.screenshot({ path: 'test-results/defis-metal-fin.png', animations: 'disabled' });
  expect(recu).toHaveLength(1);
  const { resultat } = recu[0]!.corps as { resultat: { gagne: boolean; releve: unknown[] } };
  expect(resultat.gagne).toBe(true);
  expect(resultat.releve.length).toBeGreaterThan(100);

  // La revanche : personne à côté. On l'arrête, rien ne compte dans les parties.
  await metalVite(page, 1);
  await bouton(page, 'Revanche').click();
  await expect(page.getByText('Mila jouera le même niveau')).toBeVisible();
  await bouton(page, 'JOUER').click();
  await bouton(page, 'Pause').click();
  await bouton(page, 'STOP').click();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'titre');
  await expect(bouton(page, 'CONTINUER')).toHaveCount(0);
  expect(erreurs).toEqual([]);
});

test('Défis : dans Popcorn Metal, un défi refusé ramène au titre', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  const { trace, score } = passageDeMila();
  await imiter(page, 'metal', { niveau: 1, score, trace, refus: true });
  await page.goto('/metal/?robot#defis');
  await bouton(page, 'Jouer : Mila').click();
  await bouton(page, 'JOUER').click();
  await metalVite(page, 12);
  // Refusé par le serveur : la liste, puis la croix ; jamais la scène figée.
  await expect(page.getByRole('heading', { name: 'Ce défi est fini' })).toBeVisible({
    timeout: 40_000,
  });
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Jouer : Mila')).toBeVisible();
  await bouton(page, 'Fermer').click();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'titre');
});

test('Défis : dans Popcorn Metal, « Du nouveau ! » une fois, puis la carte', async ({ page }) => {
  await coucher(page);
  await connecter(page);
  await imiter(page, 'metal', { niveau: 1, trace: null });
  await page.goto('/metal/');
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOISIR').click();
  // Un nouveau joueur n'a rien à apprendre de neuf.
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'carte');
  await expect(page.getByRole('heading', { name: 'Du nouveau !' })).toHaveCount(0);
  await expect(page.locator('.carte .pastille-defis')).toHaveText('1');
  await page.screenshot({ path: 'test-results/defis-metal-carte.png' });
  await page.locator('.carte .defis-bouton').click();
  await expect(bouton(page, 'Jouer : Mila')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#fenetre')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'carte');
});
