import { expect, test, type Page } from '@playwright/test';
import { ESSAI_SANS_COMPTE } from '../playwright.config';

/**
 * Tutoriel (contrat « tutoriel », décision de Fabio du 19 décembre 2026) : carte de bienvenue
 * d'une nouvelle ferme (Go / Passer), premiers pas en 8 étapes, guide de Piquou, carte « Nouveau ! »
 * du cache-cache. Ces parcours gardent le tutoriel allumé : ils retirent la clé
 * `foliii.essai.sans-tuto` que `playwright.config.ts` pose pour tous les autres.
 */
test.use({
  storageState: {
    cookies: [],
    origins: ESSAI_SANS_COMPTE.origins.map((o) => ({
      origin: o.origin,
      localStorage: o.localStorage.filter((l) => l.name !== 'foliii.essai.sans-tuto'),
    })),
  },
});

const CLE = 'foliii.ferme.v1';
const T0 = new Date('2030-01-01T10:00:00').getTime();
const MIN = 60_000;

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
const bienvenue = (page: Page) => page.getByTestId('carte-bienvenue');
const bandeau = (page: Page) => page.getByTestId('bandeau-tuto');

/** Touche un bouton caché (jeton d'un cochon d'Inde) au clavier, sans viser la 3D. */
async function appuyer(loc: import('@playwright/test').Locator) {
  await loc.focus();
  await loc.press('Enter');
}

async function ouvrir(page: Page) {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.goto('/farm/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  return erreurs;
}

/** Une ancienne ferme (v5, sans champ `tuto`) au niveau 2 : le cache-cache est ouvert. */
function fermeNiveau2() {
  const cochon = (id: string, nom: string, sexe: 'male' | 'femelle') => ({
    id,
    nom,
    type: id,
    sexe,
    satiete: 60,
    hydratation: 60,
    bonheur: 60,
    dernierCalinLe: 0,
    neLe: T0 - 60 * MIN,
  });
  return {
    version: 5,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: [cochon('popcorn', 'Popcorn', 'male'), cochon('chocolat', 'Chocolat', 'femelle')],
    carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 2,
    voyages: [],
    pieces: 0,
    // Niveau 2 : le cache-cache est ouvert.
    xp: 80,
    achats: [],
    villageois: [],
    envie: null,
    quete: { index: 0, progres: 0 },
    marche: {
      graine: 12345,
      arrivees: 1,
      envies: 1,
      prochaineArriveeLe: T0 + 600 * MIN,
      prochaineEnvieLe: T0 + 600 * MIN,
    },
  };
}

test.describe('Premiers pas', () => {
  test('@fumee nouvelle ferme : carte de bienvenue, « Passer » rend une ferme jouable', async ({
    page,
  }) => {
    const erreurs = await ouvrir(page);
    const carte = bienvenue(page);
    await expect(carte).toBeVisible();
    await expect(carte).toContainText('Salut, moi c’est Piquou !');
    await expect(carte.getByRole('button', { name: 'Go', exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/tuto-bienvenue.png' });

    await carte.getByRole('button', { name: 'Passer', exact: true }).click();
    await expect(carte).toBeHidden();
    await expect(bandeau(page)).toHaveCount(0);
    // La ferme est jouable : les coins (pièces, courrier, menu +) sont revenus.
    await expect(page.getByRole('button', { name: 'Courrier', exact: true })).toBeVisible();
    await expect(page.locator('[data-tuto="plus"]')).toBeVisible();
    await appuyer(bouton(page, 'Popcorn'));
    await expect(page.getByRole('group', { name: 'Soins de Popcorn' })).toBeAttached();
    expect(erreurs).toEqual([]);
  });

  test('@fumee nouvelle ferme : Go, caméra, puis nourrir Popcorn avec le foin fait avancer le bandeau', async ({
    page,
  }) => {
    const erreurs = await ouvrir(page);
    await bienvenue(page).getByRole('button', { name: 'Go', exact: true }).click();
    await expect(bienvenue(page)).toBeHidden();

    // Étape 2 : caméra. Le bandeau annonce « 2/8 » et le doigt est là.
    await expect(bandeau(page)).toBeVisible();
    await expect(bandeau(page)).toContainText('2/8');
    await expect(bandeau(page)).toContainText('Glisse pour tourner la ferme');
    await expect(page.getByTestId('doigt-tuto').first()).toBeAttached();
    await expect(page.locator('.doigt-geste .doigt-gant')).toBeVisible();

    // Un glissé de plus de 40 px sur la scène : on passe à la suite.
    const vue = page.viewportSize()!;
    await page.mouse.move(vue.width / 2, vue.height / 2);
    await page.mouse.down();
    await page.mouse.move(vue.width / 2 + 120, vue.height / 2 + 10, { steps: 8 });
    await page.mouse.up();

    // Étape 3 : nourrir.
    await expect(bandeau(page)).toContainText('3/8');
    await expect(bandeau(page)).toContainText('Popcorn a faim.');
    await page.screenshot({ path: 'test-results/tuto-nourrir.png' });
    await appuyer(bouton(page, 'Popcorn'));
    await expect(bandeau(page)).toContainText('Choisis un repas');
    const foin = page.locator('[data-tuto="nourriture"]');
    await expect(foin).toBeVisible();
    await foin.click();
    // L'étape avance : « 4/8 », c'est Chocolat qui a soif.
    await expect(bandeau(page)).toContainText('4/8');
    await expect(bandeau(page)).toContainText('Chocolat a soif');
    expect(erreurs).toEqual([]);
  });

  test('« Passer » dans le bandeau coupe les premiers pas en plein milieu, et un rechargement ne les relance pas', async ({
    page,
  }) => {
    const erreurs = await ouvrir(page);
    await bienvenue(page).getByRole('button', { name: 'Go', exact: true }).click();
    await expect(bandeau(page)).toBeVisible();
    await bandeau(page).getByRole('button', { name: 'Passer', exact: true }).click();
    await expect(bandeau(page)).toHaveCount(0);
    await page.reload();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(bienvenue(page)).toHaveCount(0);
    await expect(bandeau(page)).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('séance « enfant » : double toucher sur « Go », puis rechargement en plein tuto', async ({
    page,
  }) => {
    const erreurs = await ouvrir(page);
    const go = bienvenue(page).getByRole('button', { name: 'Go', exact: true });
    await go.dblclick();
    await expect(bienvenue(page)).toBeHidden();
    await expect(bandeau(page)).toBeVisible();
    // Quitter en plein milieu puis revenir : le tuto reprend là où il en était, sans carte de bienvenue.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(bienvenue(page)).toHaveCount(0);
    await expect(bandeau(page)).toBeVisible();
    await expect(bandeau(page)).toContainText(/\d\/8/);
    expect(erreurs).toEqual([]);
  });
});

test.describe('Guide de Piquou', () => {
  test('Piquou → Guide : 8 tuiles, une tuile ouvre ses cartes, « Revoir le tuto » relance les premiers pas', async ({
    page,
  }) => {
    const erreurs = await ouvrir(page);
    await bienvenue(page).getByRole('button', { name: 'Passer', exact: true }).click();
    // Piquou se touche dans la ferme : ici, son bouton caché (clavier).
    await appuyer(bouton(page, 'Aide de Piquou'));
    await page.getByRole('button', { name: 'Guide', exact: true }).click();
    const guide = page.getByTestId('guide-piquou');
    await expect(guide).toBeVisible();
    await expect(guide.locator('[data-tuile]')).toHaveCount(8);
    for (const nom of [
      'Soigner',
      'Bébés',
      'Villageois',
      'Construire',
      'Cache-cache',
      'Course',
      'Copains',
      'Mondes',
    ]) {
      // `typo` remplace le trait d'union de « Cache-cache » : on le tolère.
      const motif = new RegExp(nom.replace('-', '.'));
      await expect(guide.locator('[data-tuile]').filter({ hasText: motif })).toHaveCount(1);
    }
    // Une tuile pas encore débloquée est grisée avec son niveau ; l'ouvrir ne l'ouvre pas.
    const verrouillees = guide.locator('.tuile-guide.verrouillee');
    expect(await verrouillees.count()).toBeGreaterThan(0);
    await expect(verrouillees.first()).toContainText(/Niv\. \d+/);
    await page.screenshot({ path: 'test-results/tuto-guide.png' });

    // Une tuile libre ouvre 2-3 cartes et « Montre ».
    await guide.locator('[data-tuile="soigner"]').click();
    expect(await guide.locator('.guide-carte').count()).toBeGreaterThanOrEqual(2);
    await expect(guide.getByRole('button', { name: 'Montre', exact: true })).toBeVisible();
    await guide.getByRole('button', { name: 'Retour', exact: true }).click();

    await guide.getByRole('button', { name: 'Revoir le tuto', exact: true }).click();
    await expect(guide).toBeHidden();
    // Les premiers pas repartent de l'étape 1 : la carte de bienvenue revient.
    await expect(bienvenue(page)).toBeVisible();
    expect(erreurs).toEqual([]);
  });
});

test.describe('Ancienne ferme : proposition, puis carte « Nouveau ! » du cache-cache', () => {
  test('Piquou propose un tour (Non), puis la carte des règles du cache-cache s’affiche et « Jouer » la ferme', async ({
    page,
  }) => {
    await page.addInitScript(
      ([cle, brut]) => {
        if (sessionStorage.getItem('e2e.injecte')) return;
        sessionStorage.setItem('e2e.injecte', '1');
        localStorage.setItem(cle as string, brut as string);
      },
      [CLE, JSON.stringify(fermeNiveau2())],
    );
    await page.clock.install({ time: T0 });
    const erreurs = await ouvrir(page);
    const carte = page.getByRole('dialog', { name: /Nouveau : cache.cache !/ });
    // Une ferme sans `tuto` reçoit la proposition (Go / Non), jamais les premiers pas forcés.
    const proposition = page.getByTestId('carte-proposition');
    await expect(proposition).toBeVisible();
    await expect(bienvenue(page)).toHaveCount(0);
    await proposition.getByRole('button', { name: 'Non', exact: true }).click();
    await expect(proposition).toBeHidden();
    await expect(bandeau(page)).toHaveCount(0);
    // Quelques secondes de jeu : Piquou finit son bonjour, puis la carte due passe.
    // La carte attend un moment calme (pas d'annonce ni de bulle) : sur la CI lente, une annonce
    // peut repousser son minuteur. On avance l'horloge par pas jusqu'à ce qu'elle passe.
    // `fastForward` et pas `runFor` : `runFor` redessine la scène 3D à chaque image simulée (300
    // pour 5 s), plus long que tout le délai sur la CI.
    await page.clock.fastForward(30_000);
    await expect(async () => {
      await page.clock.fastForward(5_000);
      await expect(carte).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 45_000 });
    await expect(carte).toContainText('Chocolat se cache.');
    await expect(carte).toContainText('Touche les cachettes.');
    await expect(carte).toContainText(/Bloqué\s\?\sUne carotte\s!/);
    await page.screenshot({ path: 'test-results/tuto-nouveau-cache-cache.png' });
    await page.getByTestId('nouveau-cacheCache').click();
    await expect(carte).toBeHidden();
    expect(erreurs).toEqual([]);
  });
});
