import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** Popcorn Metal : un jeu à part, servi sous /metal/ par le même site que la ferme. */
const ecran = (page: Page) => page.locator('html');
const bouton = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test.beforeEach(async ({ page }) => {
  // Le jeu se joue couché : en hauteur, un téléphone affiche « Tourne ton téléphone ».
  await page.setViewportSize({ width: 860, height: 400 });
  await page.goto('/metal/');
});

test('Popcorn Metal : créer une partie, jouer, quitter et la retrouver @fumee', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await expect(page).toHaveTitle('Popcorn Metal');
  await expect(bouton(page, 'CONTINUER')).toBeHidden();
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOCOLAT').click();
  await bouton(page, 'CHOISIR').click();
  await expect(bouton(page, /SERRE/)).toBeDisabled();
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyF');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/metal-jeu.png' });
  await bouton(page, 'Pause').click();
  await bouton(page, 'REPRENDRE').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await bouton(page, 'Pause').click();
  await bouton(page, 'CARTE').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'carte');

  await page.reload();
  await expect(bouton(page, 'CONTINUER')).toBeVisible();
  await bouton(page, 'PARTIES').click();
  await expect(page.locator('[data-partie]')).toHaveCount(1);
  await expect(page.locator('[data-partie]')).toContainText('CHOCOLAT');

  // Changer de héros, puis CONTINUER ; le son se coupe aussi depuis la pause.
  await bouton(page, 'Retour').click();
  await bouton(page, 'Héros').click();
  await bouton(page, 'POPCORN').click();
  await bouton(page, 'CHOISIR').click();
  await bouton(page, 'CONTINUER').click();
  await expect(page.locator('.niveau .tete')).toHaveAttribute('src', /popcorn|data:/);
  await bouton(page, 'JOUER').click();
  await bouton(page, 'Pause').click();
  const son = page.locator('.ecran:not([hidden])').getByRole('switch', { name: 'SON' });
  await expect(son).toBeChecked();
  await son.click();
  await expect(son).not.toBeChecked();
  await page.locator('.ecran:not([hidden])').getByRole('slider', { name: 'SON' }).fill('30');
  await expect(son).toBeChecked();
  await page.screenshot({ path: 'test-results/metal-pause.png' });
  await expect(bouton(page, 'REPRENDRE')).toBeVisible();
  await expect(page.locator('#titre-pause ~ .tuiles').getByRole('link')).toHaveText(
    /CHANGER DE JEU/,
  );
  expect(erreurs).toEqual([]);
});

test('Popcorn Metal : un ancien « Son » coupé coupe aussi la musique, une seule fois', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.evaluate(() => localStorage.setItem('popcorn-metal.muet', '1'));
  await page.reload();
  const menu = page.locator('.ecran:not([hidden])');
  await bouton(page, 'Menu').click();
  const musique = menu.getByRole('switch', { name: 'MUSIQUE' });
  await expect(menu.getByRole('switch', { name: 'SON' })).not.toBeChecked();
  await expect(musique).not.toBeChecked();
  // Tout se règle au clavier (et à la manette, qui passe par le même chemin).
  await musique.press('Enter');
  await expect(musique).toBeChecked();
  const force = menu.getByRole('slider', { name: 'MUSIQUE' });
  await force.press('ArrowRight');
  await expect(force).toHaveValue('60');
  await expect(force).toBeFocused();
  await page.reload();
  await bouton(page, 'Menu').click();
  await expect(force).toHaveValue('60');
  expect(erreurs).toEqual([]);
});

test('Popcorn Metal : on sait toujours par où partir', async ({ page }) => {
  await expect(page.getByRole('link', { name: 'Retour aux jeux' })).toBeVisible();
  // Le geste retour du téléphone sort du plein écran : le menu s'ouvre sur le titre…
  const reculer = () => page.evaluate(() => document.dispatchEvent(new Event('fullscreenchange')));
  await reculer();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'options');
  await bouton(page, 'Fermer').click();
  // Échap ne quitte pas le jeu depuis le titre.
  await page.keyboard.press('Escape');
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
  // … et la pause dans un niveau.
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOISIR').click();
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await reculer();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'pause');
  await page.setViewportSize({ width: 412, height: 839 });
  await page.locator('#tourner').getByRole('link', { name: 'CHANGER DE JEU' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test('Popcorn Metal : en arrivant debout, on demande juste de tourner', async ({ page }) => {
  const tourner = page.getByText('Tourne ton téléphone, ça va chauffer.');
  const sortie = page.locator('#tourner a');
  await page.setViewportSize({ width: 412, height: 839 });
  await page.reload();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
  await expect(tourner).toBeVisible();
  await expect(sortie).toBeHidden();
  await page.screenshot({ path: 'test-results/metal-debout-arrivee.png' });
  // Une fois entré dans le jeu, la sortie est là.
  await page.setViewportSize({ width: 860, height: 400 });
  await expect(tourner).toBeHidden();
  // Le jeu apprend qu'il est couché à l'image suivante : tourner deux fois entre deux images (ce que
  // seul un test sait faire) lui cacherait le premier tour.
  await expect(sortie).not.toHaveAttribute('hidden');
  await page.setViewportSize({ width: 412, height: 839 });
  await expect(sortie).toBeVisible();
  await page.screenshot({ path: 'test-results/metal-debout.png' });
});

test('Popcorn Metal : Mimou et Poupi se gagnent, puis se jouent', async ({ page }) => {
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, /^MIMOU/).click();
  await expect(page.getByText('Mimou te rejoint')).toBeVisible();
  await expect(page.locator('[data-fait=choisir]')).toBeDisabled();
  await bouton(page, 'POPCORN').click();
  await expect(page.locator('[data-fait=choisir]')).toBeEnabled();

  await page.goto('/metal/?heros');
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, /^POUPI/).click();
  await bouton(page, 'CHOISIR').click();
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');

  // L'essai n'a rien laissé : ni partie, ni héros ouvert.
  await page.goto('/metal/');
  await expect(bouton(page, 'CONTINUER')).toBeHidden();
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, /^POUPI/).click();
  await expect(page.locator('[data-fait=choisir]')).toBeDisabled();
});

test('Popcorn Metal : trois parties au plus, et effacer demande une confirmation', async ({
  page,
}) => {
  for (const heros of ['POPCORN', 'CHOCOLAT', 'POPCORN']) {
    await bouton(page, 'NOUVELLE').click();
    await bouton(page, heros).click();
    await bouton(page, 'CHOISIR').click();
    await bouton(page, 'Retour').click();
  }
  await bouton(page, 'NOUVELLE').click();
  await expect(page.getByText('Tes 3 places sont prises')).toBeVisible();
  const parties = page.locator('[data-partie]');
  await bouton(page, 'Effacer la partie de CHOCOLAT').click();
  await bouton(page, 'GARDER').click();
  await expect(parties).toHaveCount(3);
  await bouton(page, 'Effacer la partie de CHOCOLAT').click();
  await bouton(page, 'EFFACER').click();
  await expect(parties).toHaveCount(2);
  await expect(bouton(page, 'NOUVELLE')).toBeVisible();
});

test('Popcorn Metal : effacée ailleurs, une partie n’en fait pas effacer une autre', async ({
  page,
}) => {
  const partie = (n: number, heros: string) => ({
    emplacement: n,
    revision: n,
    majLe: '2026-12-25T12:00:00.000Z',
    partie: {
      id: `1111111${n}-1111-4111-8111-111111111111`,
      heros,
      joue: 60,
      niveaux: {},
      enCours: null,
    },
  });
  let parties = [partie(1, 'popcorn'), partie(2, 'chocolat')];
  const effacees: string[] = [];
  await page.route('**/api/metal/parties**', (route) => {
    if (route.request().method() === 'DELETE') effacees.push(route.request().url());
    return route.fulfill({ json: { parties } });
  });
  await page.evaluate(() =>
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: 0 },
        joueur: { id: '22222222-2222-4222-8222-222222222222', pseudo: 'Zoe', admin: false },
      }),
    ),
  );
  await page.reload();
  await bouton(page, 'PARTIES').click();
  await expect(page.getByText('Parties gardées dans ton compte.')).toBeVisible();
  await bouton(page, 'Effacer la partie de CHOCOLAT').click();
  parties = [partie(1, 'popcorn')];
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'parties');
  await expect(page.locator('[data-partie]')).toHaveCount(1);
  expect(effacees).toEqual([]);
});

test('Popcorn Metal : au doigt, le plein écran commence dès le titre', async ({ page }) => {
  const plein = () => page.evaluate(() => document.fullscreenElement !== null);
  expect(await plein()).toBe(false);
  await bouton(page, 'Menu').tap();
  await expect.poll(plein).toBe(true);
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'options');
  await bouton(page, 'Fermer').tap();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
  expect(await plein()).toBe(true);
});

test('Popcorn Metal : le menu et les records se referment comme partout', async ({ page }) => {
  await bouton(page, 'Menu').click();
  await expect(page.getByRole('link', { name: 'CHANGER DE JEU' }).last()).toBeVisible();
  // Les réglages et les commandes du jeu y restent tous.
  await expect(page.getByRole('switch', { name: 'SECOUSSES' })).toBeVisible();
  await expect(page.locator('.commandes').first()).not.toBeEmpty();
  await page.screenshot({ path: 'test-results/metal-menu.png' });
  await bouton(page, 'CLASSEMENT').click();
  await bouton(page, 'Fermer').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
});

test('Popcorn Metal : le menu garde le niveau choisi, la pause est prête à reprendre', async ({
  page,
}) => {
  await page.goto('/metal/?niveau=grotte');
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOISIR').click();
  await page.locator('[data-niveau=serre]').click();
  await bouton(page, 'Menu').click();
  await bouton(page, 'Fermer').click();
  await expect(page.locator('[data-niveau=serre]')).toHaveAttribute('aria-pressed', 'true');
  await bouton(page, 'JOUER').click();
  await bouton(page, 'Pause').click();
  await expect(bouton(page, 'REPRENDRE')).toBeFocused();
});

test('Popcorn Metal : le potager fini, la grange s’ouvre et se joue', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.evaluate(() => {
    const partie = {
      id: '11111111-1111-4111-8111-111111111111',
      heros: 'popcorn',
      joue: 90,
      niveaux: { potager: { medailles: ['fini'], score: 9000 } },
      enCours: null,
    };
    const place = { revision: 0, majLe: 1, aEnvoyer: false, idServeur: null, partie };
    localStorage.setItem(
      'popcorn-metal.parties.appareil',
      JSON.stringify({ places: [place, null, null] }),
    );
  });
  await page.reload();
  await bouton(page, 'CONTINUER').click();
  // « Du nouveau ! » une seule fois ; l'autocollant gagné attend la visite suivante de la carte.
  const neuf = page.getByRole('heading', { name: 'Du nouveau !' });
  await expect(neuf).toBeVisible();
  await page.screenshot({ path: 'test-results/metal-nouveau.png' });
  await page.locator('#fenetre').getByRole('button', { name: 'Fermer' }).click();
  await expect(neuf).toHaveCount(0);
  await page.reload();
  await bouton(page, 'CONTINUER').click();
  await rangerAutocollants(page, 'metal-1');
  await expect(neuf).toHaveCount(0);
  await expect(bouton(page, /GRANGE/)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#lieu')).toContainText('tracteur');
  await expect(bouton(page, /GROTTE/)).toBeDisabled();
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/metal-grange-suite.png' });

  // Une adresse d'essai ouvre la carte sur son niveau, sans toucher à la partie.
  await page.goto('/metal/?niveau=frigo');
  const garde = await page.evaluate(() => localStorage.getItem('popcorn-metal.parties.appareil'));
  await bouton(page, 'CONTINUER').click();
  await expect(bouton(page, /FRIGO/)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#lieu')).toContainText('Grand Frigo');
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  expect(await page.evaluate(() => localStorage.getItem('popcorn-metal.parties.appareil'))).toBe(
    garde,
  );
  expect(erreurs).toEqual([]);
});

test('Popcorn Metal : la difficulté se choisit, et la victoire ramène à la carte avec une note', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // Avant toute partie, dans le menu du titre : la partie neuve la garde.
  await bouton(page, 'Menu').click();
  await bouton(page, 'FACILE').click();
  await expect(bouton(page, 'FACILE')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/metal-difficulte.png' });
  await bouton(page, 'Fermer').click();
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOISIR').click();
  await expect(bouton(page, 'Difficulté : FACILE')).toBeVisible();
  // D'un toucher sur la carte, on passe à la suivante ; elle reste après un rechargement.
  await bouton(page, 'Difficulté : FACILE').click();
  await bouton(page, 'Difficulté : MOYEN').click();
  await page.reload();
  await bouton(page, 'CONTINUER').click();
  await expect(bouton(page, 'Difficulté : DIFFICILE')).toBeVisible();

  // Devant le tank en facile, il suffit de tirer : la carte revient, la grange est déjà choisie.
  await page.evaluate(() => {
    const cle = 'popcorn-metal.parties.appareil';
    const garde = JSON.parse(localStorage.getItem(cle)!);
    const enCours = { niveau: 'potager', reprise: 4, score: 900, legumes: 35, chutes: 0, t: 5000 };
    Object.assign(garde.places[0].partie, {
      difficulte: 'facile',
      enCours: { ...enCours, difficulte: 'facile' },
    });
    localStorage.setItem(cle, JSON.stringify(garde));
  });
  await page.reload();
  await bouton(page, 'CONTINUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(5000);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('f');
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'gagne', { timeout: 90_000 });
  await expect(page.locator('#bilan .note')).toBeVisible();
  await rangerAutocollants(page, 'metal-1');
  await bouton(page, 'CARTE').click();
  await expect(page.locator('.niveau.potager .note')).toBeVisible();
  await expect(page.locator('#niveaux').getByRole('button', { name: /GRANGE/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: 'test-results/metal-notes.png' });
});

test('Popcorn Metal : les mondes se tournent comme des pages, le train se joue, un monde fermé se regarde', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await bouton(page, 'NOUVELLE').click();
  await bouton(page, 'CHOISIR').click();
  await expect(bouton(page, /POTAGER/)).toBeVisible();
  await bouton(page, 'Monde d’après').click();
  await expect(bouton(page, /TRAIN/)).toBeDisabled();
  await expect(page.locator('#lieu')).toContainText(
    'Boss à battre dans le monde 1 pour ouvrir celui-ci : 8',
  );
  await expect(bouton(page, 'JOUER')).toBeHidden();
  await bouton(page, 'Monde d’avant').click();
  await expect(bouton(page, 'JOUER')).toBeVisible();

  await page.goto('/metal/?niveau=train');
  await bouton(page, 'CONTINUER').click();
  await expect(bouton(page, /TRAIN/)).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: 'test-results/metal-monde2.png' });
  await bouton(page, 'JOUER').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/metal-train.png' });
  expect(erreurs).toEqual([]);
});

// Un essai court par niveau : la carte s'ouvre dessus, et il se joue, seconde moitié ou boss compris.
for (const [niveau, nom, reprise] of [
  ['pirates', /PIRATES/, 5],
  ['marais', /MARAIS/, 3],
  ['usine', /USINE/, 3],
  ['ciel', /CIEL/, 3],
  ['espace', /ESPACE/, 3],
  // Le monde 3 : on nage au récif, on finit devant le Kraken. Le monde 4 : la cavalcade, puis le Rex.
  ['recif', /RECIF/, 1],
  ['palais', /PALAIS/, 5],
  ['cavalcade', /CAVALCADE/, 2],
  ['cratere', /CRATERE/, 5],
  ['autoroute', /AUTOROUTE/, 2],
  ['gratteciel', /GRATTE-CIEL/, 5],
  ['souk', /SOUK/, 2],
  ['pyramide', /PYRAMIDE/, 5],
  ['remparts', /REMPARTS/, 2],
  ['donjon', /DONJON/, 5],
  ['montagnes', /RAILS/, 2],
  ['chapiteau', /CIRQUE/, 5],
  ['grange', /GRANGE/, 5],
  ['ski', /SKI/, 5],
] as const)
  test(`Popcorn Metal : le niveau ${niveau} s’ouvre depuis la carte et se joue`, async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await bouton(page, 'NOUVELLE').click();
    await bouton(page, 'CHOISIR').click();
    await expect(bouton(page, /POTAGER/)).toBeVisible();
    await page.goto(`/metal/?niveau=${niveau}&reprise=${reprise}`);
    await bouton(page, 'CONTINUER').click();
    await expect(bouton(page, nom)).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: `test-results/metal-carte-${niveau}.png` });
    await bouton(page, 'JOUER').click();
    await expect(ecran(page)).toHaveAttribute('data-ecran', 'jeu');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `test-results/metal-${niveau}.png` });
    expect(erreurs).toEqual([]);
  });

test('Popcorn Metal : les records entre amis, au total et par niveau', async ({ page }) => {
  await bouton(page, 'Menu').click();
  await bouton(page, 'CLASSEMENT').click();
  await expect(page.locator('#astuce')).toContainText('Connecte-toi');
  const potager = (score: number, heros: string) => ({ potager: { score, heros } });
  const lignes = [
    { pseudo: 'Zoe', moi: true, records: potager(9000, 'popcorn') },
    {
      pseudo: 'Tom',
      moi: false,
      records: { ...potager(4000, 'popcorn'), serre: { score: 12500, heros: 'chocolat' } },
    },
    { pseudo: 'Lina', moi: false, records: {} },
  ];
  await page.route('**/api/metal/parties**', (route) => route.fulfill({ json: { parties: [] } }));
  await page.route('**/api/metal/classement', (route) => route.fulfill({ json: { lignes } }));
  await page.evaluate(() =>
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: 0 },
        joueur: { id: '22222222-2222-4222-8222-222222222222', pseudo: 'Zoe', admin: false },
      }),
    ),
  );
  await page.reload();
  await bouton(page, 'Menu').click();
  await bouton(page, 'CLASSEMENT').click();
  const rangs = page.locator('#classement li');
  await expect(rangs).toHaveCount(2);
  await expect(rangs.nth(0)).toContainText('Tom');
  await expect(rangs.nth(0)).toContainText('16 500');
  await expect(rangs.nth(1)).toHaveClass('moi');
  await expect(page.locator('#astuce')).toContainText('Encore 7 501 points pour doubler Tom');
  await page.screenshot({ path: 'test-results/metal-records.png' });
  await bouton(page, 'MONDE 1').click();
  await bouton(page, 'POTAGER').click();
  await expect(rangs.nth(0)).toContainText('Zoe');
  await expect(page.locator('#astuce')).toContainText('Personne devant toi');
  // Session finie : on le dit, au lieu d'accuser le réseau.
  await page.route('**/api/compte/rafraichir', (r) => r.fulfill({ status: 401, json: {} }));
  await page.route('**/api/metal/classement', (r) => r.fulfill({ status: 401, json: {} }));
  await bouton(page, 'Fermer').click();
  await bouton(page, 'Menu').click();
  await bouton(page, 'CLASSEMENT').click();
  await expect(page.locator('#astuce')).toContainText('Reconnecte-toi');
  await bouton(page, 'Fermer').click();
  await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
});

test.describe('Sans rien de gardé sur l’appareil', () => {
  // Le service worker rendrait les dessins qu'on fait semblant de perdre.
  test.use({ serviceWorkers: 'block' });
  test('Popcorn Metal : dessins introuvables, on peut réessayer', async ({ page }) => {
    await page.route(/\/atlas-[^/]*\.png$/, (route) => route.abort());
    await page.reload();
    await expect(page.getByText('Le jeu n’arrive pas')).toBeVisible();
    await page.unroute(/\/atlas-[^/]*\.png$/);
    await bouton(page, 'Réessayer').click();
    await expect(ecran(page)).toHaveAttribute('data-ecran', 'titre');
  });
});
