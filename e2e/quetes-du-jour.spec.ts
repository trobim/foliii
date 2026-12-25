import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Quêtes du jour (fil « Ajouter les niveaux 6 à 10 et les quêtes du jour ») : premiers pas finis,
 * la carte de Piquou montre 3 quêtes du jour ; 3 câlins finissent la quête « câlins » (badge),
 * « Ma récompense ! » sur sa ligne donne les pièces et la marque « Reçue ».
 *
 * Ferme v5 posée dans localStorage, horloge fixée (10 h à Zurich) : avec la graine 12345, le 1er janvier 2030 tire
 * « bébé », « câlins » et « nid » (vérifié par game-core, `tirerQuetesDuJour`).
 * `CAPTURES=dossier` enregistre aussi les captures d'écran de la carte.
 */

const DEPART = new Date('2030-01-01T09:00:00Z');
const T0 = DEPART.getTime();
const MIN = 60_000;
const CLE = 'foliii.ferme.v1';
const CAPTURES = process.env.CAPTURES;

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const pieces = async (page: Page) =>
  Number(await page.getByTestId('pastille-pieces').getAttribute('data-pieces'));
const menu = (page: Page, cochon: string) =>
  page.getByRole('group', { name: `Soins de ${cochon}` });

const cochon = (id: string, nom: string, sexe: 'male' | 'femelle') => ({
  id,
  nom,
  type: id,
  sexe,
  satiete: 80,
  hydratation: 80,
  bonheur: 60,
  dernierCalinLe: 0,
  neLe: T0 - 60 * MIN,
});

/** Premiers pas finis (quête 5 sur 5), aucun villageois ni envie avant 1 h. */
const FERME = {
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
  prochainId: 1,
  voyages: [],
  pieces: 0,
  xp: 200,
  achats: [],
  villageois: [],
  envie: null,
  quete: { index: 5, progres: 0 },
  marche: {
    graine: 12345,
    arrivees: 1,
    envies: 1,
    prochaineArriveeLe: T0 + 60 * MIN,
    prochaineEnvieLe: T0 + 60 * MIN,
  },
};

async function ouvrir(page: Page) {
  await page.addInitScript(
    ([cle, brut]) => {
      if (sessionStorage.getItem('e2e.injecte')) return;
      sessionStorage.setItem('e2e.injecte', '1');
      localStorage.setItem(cle as string, brut as string);
    },
    [CLE, JSON.stringify(FERME)],
  );
  await page.clock.install({ time: DEPART });
  await page.goto('/farm/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
}

/** Capture d'écran une fois la carte ouverte en entier (fin de son fondu). */
async function capture(page: Page, nom: string) {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${CAPTURES}/${nom}.png` });
}

async function calin(page: Page, nom: string) {
  await appuyer(bouton(page, nom));
  await menu(page, nom).getByRole('button', { name: 'Câlin' }).click();
  await page.keyboard.press('Escape');
}

test('quêtes du jour : 3 quêtes sur la carte de Piquou, 3 câlins → étoile → « Prendre »', async ({
  page,
}, info) => {
  await ouvrir(page);
  const piquou = bouton(page, 'Aide de Piquou');
  await appuyer(piquou);
  const carte = page.getByRole('region', { name: 'Carte de Piquou' });
  const jour = carte.getByTestId('quetes-du-jour');
  await expect(jour).toContainText('Quêtes du jour');
  await expect(jour.getByRole('listitem')).toHaveCount(3);
  await expect(carte.getByTestId('quete-du-jour-calins')).toContainText('0/3');
  if (CAPTURES) await capture(page, `carte-${info.project.name}`);
  await carte.getByRole('button', { name: 'Fermer l’aide' }).click();

  await calin(page, 'Popcorn');
  await calin(page, 'Chocolat');
  // Un câlin redevient possible après 15 s.
  await page.clock.fastForward(20_000);
  await page.clock.runFor(200);
  await calin(page, 'Popcorn');
  await expect(page.getByTestId('bulle-scene-piquou')).toHaveAttribute('data-icone', 'etoile');

  // La carte : la quête du jour finie est en tête de « Quoi de neuf ? », avec « Prendre ».
  await appuyer(piquou);
  const ligne = carte.getByTestId('quete-du-jour-calins');
  await expect(ligne).toContainText('3/3');
  const neuf = carte.getByTestId('quoi-de-neuf');
  await expect(neuf).toContainText('Quête du jour finie !');
  if (CAPTURES) await capture(page, `finie-${info.project.name}`);
  await neuf.getByRole('button', { name: /^Prendre/ }).click();
  await expect.poll(() => pieces(page)).toBe(15);
  await expect(ligne).toContainText('Reçue');
  await expect(neuf).not.toContainText('Quête du jour finie !');
  await expect(page.getByTestId('bulle-scene-piquou')).toHaveCount(0);
  if (CAPTURES) await capture(page, `recue-${info.project.name}`);
});
