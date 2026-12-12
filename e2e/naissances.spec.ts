import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Parcours de J2 (naissances et carnet), écrits à partir du contrat J2 et des noms accessibles
 * de TEXTES.interface : menu « Bébés » → mini-défi → nid douillet → naissance annoncée → bébé dans
 * la ferme → page du carnet débloquée ; nom d'un bébé ; migration d'une ferme v1 ; Pérou quand la
 * cabane est pleine. Le temps passe avec page.clock ; les fermes particulières sont injectées dans
 * localStorage (`foliii.ferme.v1`, ferme v2).
 */

const DEPART = new Date('2030-01-01T10:00:00');
const T0 = DEPART.getTime();
const MIN = 60_000;
const CLE = 'foliii.ferme.v1';

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
/** Appui par le bouton caché (clavier, lecteur d'écran) : focus puis Entrée. */
async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const cactus = (page: Page) => page.getByRole('status', { name: 'Le cactus' });
const reaction = (page: Page) => page.getByRole('status', { name: 'Réaction' });
const menu = (page: Page, cochon: string) =>
  page.getByRole('group', { name: `Soins de ${cochon}` });
const menus = (page: Page) => page.getByRole('group', { name: /^Soins de/ });
const defi = (page: Page) => page.locator('[data-minidefi]');
const carnet = (page: Page) => page.getByRole('dialog', { name: 'Carnet' });
const completion = async (page: Page) =>
  Number(await page.getByRole('meter', { name: /% du carnet$/ }).getAttribute('aria-valuenow'));
/** Les boutons cachés des cochons d'Inde de la ferme. */
const jetons = (page: Page) =>
  page.getByRole('group', { name: 'Choisis un cochon d’Inde' }).locator('.jeton-bouton');
const nomsDesCochons = async (page: Page) =>
  (await jetons(page).locator('.jeton-nom').allTextContents()).map((n) => n.trim());

async function ouvrir(page: Page) {
  await page.clock.install({ time: DEPART });
  await page.goto('/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
}

async function choisir(page: Page, cochon: string) {
  const jeton = bouton(page, cochon);
  if ((await jeton.getAttribute('aria-pressed')) !== 'true') await appuyer(jeton);
  await expect(menu(page, cochon)).toBeAttached();
}

/** Fait passer le temps (un tic de l'horloge de l'écran, toutes les 5 s, suffit à rattraper). */
async function passerLeTemps(page: Page, minutes: number) {
  await page.clock.fastForward(minutes * MIN);
  await page.clock.runFor(200);
}

/* ---------------------------------------------------------------------------------- fermes */

interface CochonInjecte {
  id: string;
  nom: string;
  type: string;
  sexe: 'male' | 'femelle';
  neLe?: number;
  parents?: [string, string];
  nomDonne?: boolean;
}

const cochonInjecte = (c: CochonInjecte) => ({
  satiete: 80,
  hydratation: 80,
  bonheur: 80,
  dernierCalinLe: 0,
  neLe: T0,
  ...c,
});

const POPCORN: CochonInjecte = { id: 'popcorn', nom: 'Popcorn', type: 'popcorn', sexe: 'male' };
const CHOCOLAT: CochonInjecte = {
  id: 'chocolat',
  nom: 'Chocolat',
  type: 'chocolat',
  sexe: 'femelle',
};

/** Un bébé né à la ferme, déjà adulte (né il y a une heure) sauf précision. */
const bebe = (n: number, nom: string, extra: Partial<CochonInjecte> = {}): CochonInjecte => ({
  id: `bebe-${n}`,
  nom,
  type: n % 2 === 0 ? 'americain' : 'abyssin',
  sexe: n % 2 === 0 ? 'male' : 'femelle',
  neLe: T0 - 60 * MIN,
  parents: ['popcorn', 'chocolat'],
  ...extra,
});

/** Une ferme v2 à la date de départ ; `nid` et le carnet peuvent être précisés. */
function fermeV2(
  cochons: CochonInjecte[],
  extra: { nid?: unknown; types?: Record<string, number>; prochainId?: number } = {},
) {
  return {
    version: 2,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: cochons.map(cochonInjecte),
    carnet: { types: extra.types ?? { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: extra.nid ?? null,
    prochainId: extra.prochainId ?? 1,
  };
}

/**
 * Pose une sauvegarde avant le premier chargement seulement (un drapeau en sessionStorage évite
 * qu'un rechargement n'écrase la partie en cours).
 */
async function injecter(page: Page, sauvegarde: unknown) {
  await page.addInitScript(
    ([cle, brut]) => {
      if (sessionStorage.getItem('e2e.injecte')) return;
      sessionStorage.setItem('e2e.injecte', '1');
      localStorage.setItem(cle as string, brut as string);
    },
    [CLE, JSON.stringify(sauvegarde)],
  );
}

const lireSauvegarde = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);

/* --------------------------------------------------------------------------------- parcours */

test.describe('Une naissance, de « Bébés » au carnet', () => {
  test('@fumee un bébé naît au nid et sa page se débloque dans le carnet', async ({ page }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    const avant = await nomsDesCochons(page);
    expect(avant).toEqual(['Popcorn', 'Chocolat']);

    // 1. Bébés → mini-défi (on le passe : raté, mais la naissance a quand même lieu).
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toBeVisible();
    await expect(defi(page)).toHaveAttribute('data-phase', 'demo');
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);

    // 2. Le nid est occupé : toucher le nid dit où en est la naissance.
    await expect(menus(page)).toHaveCount(0);
    await appuyer(bouton(page, 'Le nid douillet'));
    await expect(cactus(page)).toContainText('Naissance dans 3 min');

    // 3. Le temps passe : le bébé naît, Piquou l'annonce, il est dans la ferme.
    await passerLeTemps(page, 4);
    await expect(cactus(page)).toContainText(/né|nés/);
    const apres = await nomsDesCochons(page);
    expect(apres.length).toBeGreaterThan(2);
    expect(apres.length).toBeLessThanOrEqual(5);
    expect(apres.slice(0, 2)).toEqual(['Popcorn', 'Chocolat']);
    expect((await lireSauvegarde(page)).nid).toBeNull();

    // 4. Le carnet a une nouvelle page, annoncée par « Nouveau ! » et plus de complétion.
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await expect(carnet(page)).toBeVisible();
    // Au départ, seules les pages dorées de Popcorn et Chocolat sont obtenues (2 pages).
    expect(await completion(page)).toBeGreaterThan(0);
    const pagesObtenues = carnet(page).locator('[data-page]:not(.cachee)');
    expect(await pagesObtenues.count()).toBeGreaterThan(2);
    await expect(carnet(page).getByText('Nouveau !').first()).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('le bébé est petit, nommé « Bébé » sur sa fiche, sans bouton Bébés', async ({ page }) => {
    // Un nid dont la fin prévue est passée : la naissance a lieu dès l'ouverture.
    await injecter(
      page,
      fermeV2([POPCORN, CHOCOLAT], {
        nid: {
          parents: ['popcorn', 'chocolat'],
          debut: T0 - 10 * MIN,
          finPrevue: T0 - 5 * MIN,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 12345,
        },
      }),
    );
    await ouvrir(page);
    await expect.poll(async () => (await nomsDesCochons(page)).length).toBeGreaterThan(2);
    // Annoncé par Piquou dès le retour.
    await expect(cactus(page)).toContainText(/né|nés/);
    const nouveaux = (await nomsDesCochons(page)).slice(2);
    await choisir(page, nouveaux[0]!);
    const m = menu(page, nouveaux[0]!);
    await expect(m.locator('.carte-etat')).toHaveText('Bébé');
    // Un bébé n'a pas encore « Bébés » : six boutons ronds seulement.
    await expect(bouton(page, 'Bébés')).toHaveCount(0);
    await expect(m.locator(':scope > .bouton-rond')).toHaveCount(6);
    // Né à la ferme : il peut recevoir un nom (le crayon), pas de Pérou tant que la place ne manque.
    await expect(bouton(page, 'Donner un nom')).toBeVisible();
    await expect(bouton(page, 'Vacances au Pérou')).toHaveCount(0);
  });

  test('un mini-défi lancé et laissé en route : démonstration, partie, message de fin, nid', async ({
    page,
  }) => {
    // Temps réel (les défis durent 8 ou 15 s) : une horloge truquée rejouerait des centaines d'images.
    // Le pas de temps d'un défi est plafonné par image : sur un WebGL logiciel (CI), il dure plus longtemps.
    test.setTimeout(120_000);
    await page.goto('/');
    await expect(bouton(page, 'Chocolat')).toBeAttached();
    await choisir(page, 'Chocolat');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toHaveAttribute('data-phase', 'demo');
    await expect(page.getByRole('img', { name: 'Regarde, c’est comme ça !' })).toBeVisible();
    await bouton(page, 'C’est parti !').click();
    await expect(defi(page)).toHaveAttribute('data-phase', 'jeu');
    // Rien n'est touché : le temps finit la partie, jamais de blocage.
    await expect(defi(page)).toHaveAttribute('data-phase', 'fin', { timeout: 90_000 });
    await expect(bouton(page, 'Passer')).toHaveCount(0);
    await expect(defi(page)).toHaveCount(0, { timeout: 5000 });
    expect((await lireSauvegarde(page)).nid).not.toBeNull();
    await expect(reaction(page)).toContainText(/nid/i);
  });

  test('Passer fait aussi partir les deux parents au nid, et « Bébés » est alors refusé gentiment', async ({
    page,
  }) => {
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    const nid = (await lireSauvegarde(page)).nid;
    expect(nid.parents.sort()).toEqual(['chocolat', 'popcorn']);
    expect(nid.finPrevue - nid.debut).toBe(3 * MIN);
    // Un parent au nid : sa fiche le dit, et Bébés répond par une raison, sans mini-défi.
    await choisir(page, 'Popcorn');
    await expect(menu(page, 'Popcorn')).toContainText('Au nid douillet');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toHaveCount(0);
    await expect(cactus(page)).toContainText(/nid/i);
  });

  test('une naissance a lieu même quand le jeu est resté fermé : retour après des heures', async ({
    page,
  }) => {
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    // « Quitte en plein milieu » : on recharge pendant la gestation, le nid est toujours là.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    expect((await lireSauvegarde(page)).nid).not.toBeNull();
    await appuyer(bouton(page, 'Le nid douillet'));
    await expect(cactus(page)).toContainText(/Naissance dans [123] min|moins d’une minute/);
    // Il revient plus tard (veille de 3 h) : les bébés sont nés, ont grandi (adultes), le nid est libre.
    await passerLeTemps(page, 180);
    await expect.poll(async () => (await nomsDesCochons(page)).length).toBeGreaterThan(2);
    expect((await lireSauvegarde(page)).nid).toBeNull();
    const nouveaux = (await nomsDesCochons(page)).slice(2);
    await choisir(page, nouveaux[0]!);
    // Adulte (20 min) : la fiche n'affiche plus « Bébé » et l'action Bébés revient.
    await expect(menu(page, nouveaux[0]!).locator('.carte-etat')).toHaveCount(0);
    await expect(bouton(page, 'Bébés')).toBeVisible();
  });

  test('le nid douillet vide répond gentiment', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Le nid douillet'));
    await expect(cactus(page)).toContainText(/nid douillet attend/);
  });
});

test.describe('Refus gentils', () => {
  test('une ferme sans Chocolat est refusée : ferme neuve avec le duo, sans plantage', async ({
    page,
  }) => {
    await injecter(
      page,
      fermeV2([POPCORN, { ...CHOCOLAT, id: 'bouclette', nom: 'Bouclette', sexe: 'male' }]),
    );
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
  });

  test('un cochon pas content : Bébés est en attente et Piquou dit pourquoi', async ({ page }) => {
    await injecter(page, {
      ...fermeV2([POPCORN, CHOCOLAT]),
      cochons: [
        { ...cochonInjecte(POPCORN), satiete: 40, hydratation: 40, bonheur: 40 },
        cochonInjecte(CHOCOLAT),
      ],
    });
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toHaveCount(0);
    await expect(cactus(page)).toContainText(/cœur|content/);
  });

  test('cabane pleine : Bébés est refusé gentiment', async ({ page }) => {
    const noms = ['Nougat', 'Praline', 'Brioche', 'Biscotte', 'Pistache', 'Noisette'];
    const cochons = [POPCORN, CHOCOLAT, ...noms.map((nom, i) => bebe(i + 1, nom))];
    await injecter(page, fermeV2(cochons, { prochainId: 7 }));
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toHaveLength(8);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toHaveCount(0);
    await expect(cactus(page)).toContainText(/cabane est pleine/);
  });
});

test.describe('Le nom d’un bébé', () => {
  const ferme = () =>
    fermeV2([POPCORN, CHOCOLAT, bebe(1, 'Nougat')], {
      types: { popcorn: 1, chocolat: 1, abyssin: 1 },
    });

  test('le crayon n’existe que pour les cochons nés à la ferme', async ({ page }) => {
    await injecter(page, ferme());
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await expect(bouton(page, 'Donner un nom')).toHaveCount(0);
    await choisir(page, 'Nougat');
    await expect(bouton(page, 'Donner un nom')).toBeVisible();
  });

  test('donner un nom : saisie, refus gentils, annuler, valider, sauvegarde', async ({ page }) => {
    test.slow();
    await injecter(page, ferme());
    await ouvrir(page);
    await choisir(page, 'Nougat');
    await bouton(page, 'Donner un nom').click();
    const dialogue = page.getByRole('dialog', { name: 'Donner un nom' });
    await expect(dialogue).toBeVisible();
    const champ = dialogue.getByRole('textbox', { name: 'Nom du bébé' });
    await expect(champ).toHaveValue('Nougat');
    await expect(dialogue.getByText('2 à 12 lettres')).toBeVisible();

    // 12 caractères au plus.
    await champ.fill('Abcdefghijklmnopq');
    expect((await champ.inputValue()).length).toBeLessThanOrEqual(12);
    // Pas de chiffres.
    await champ.fill('Nougat2');
    await dialogue.getByRole('button', { name: 'Valider', exact: true }).click();
    await expect(dialogue).toBeVisible();
    await expect(dialogue.getByRole('status')).toContainText('2 à 12 lettres');
    // Trop court.
    await champ.fill('A');
    await dialogue.getByRole('button', { name: 'Valider', exact: true }).click();
    await expect(dialogue).toBeVisible();
    // Le nom d'un héros est réservé.
    await champ.fill('Popcorn');
    await dialogue.getByRole('button', { name: 'Valider', exact: true }).click();
    await expect(dialogue).toBeVisible();
    await expect(dialogue.getByRole('status')).toContainText(/héros/);
    // Le dé : un nom au hasard, valide.
    await dialogue.getByRole('button', { name: 'Nom au hasard', exact: true }).click();
    const hasard = await champ.inputValue();
    expect(hasard).toMatch(/^\p{L}{2,12}$/u);
    // Annuler garde l'ancien nom.
    await dialogue.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(dialogue).toHaveCount(0);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat', 'Nougat']);

    // Valider un vrai nom, avec accent.
    await choisir(page, 'Nougat');
    await bouton(page, 'Donner un nom').click();
    await champ.fill('Pépito');
    await page
      .getByRole('dialog', { name: 'Donner un nom' })
      .getByRole('button', { name: 'Valider', exact: true })
      .click();
    await expect(page.getByRole('dialog', { name: 'Donner un nom' })).toHaveCount(0);
    await expect(reaction(page)).toContainText('Pépito');
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat', 'Pépito']);

    // Le nom est gardé après rechargement, sur le bon cochon.
    await page.reload();
    await expect(bouton(page, 'Pépito')).toBeAttached();
    await expect(bouton(page, 'Nougat')).toHaveCount(0);
    const s = await lireSauvegarde(page);
    expect(s.cochons.find((c: { id: string }) => c.id === 'bebe-1')).toMatchObject({
      nom: 'Pépito',
    });
  });

  test('Échap et un appui sur le voile ferment la saisie sans rien changer', async ({ page }) => {
    await injecter(page, ferme());
    await ouvrir(page);
    await choisir(page, 'Nougat');
    await bouton(page, 'Donner un nom').click();
    const dialogue = page.getByRole('dialog', { name: 'Donner un nom' });
    await expect(dialogue).toBeVisible();
    await page.getByRole('textbox', { name: 'Nom du bébé' }).fill('Zozo');
    await page.keyboard.press('Escape');
    await expect(dialogue).toHaveCount(0);
    expect(await nomsDesCochons(page)).toContain('Nougat');
    await choisir(page, 'Nougat');
    await bouton(page, 'Donner un nom').click();
    await expect(dialogue).toBeVisible();
    await page.locator('.voile').click({ position: { x: 4, y: 4 } });
    await expect(dialogue).toHaveCount(0);
    expect(await nomsDesCochons(page)).toContain('Nougat');
  });
});

test.describe('Vacances au Pérou', () => {
  const NOMS = ['Nougat', 'Praline', 'Brioche', 'Biscotte', 'Pistache', 'Noisette'];
  const pleine = () =>
    fermeV2([POPCORN, CHOCOLAT, ...NOMS.map((nom, i) => bebe(i + 1, nom))], {
      types: { popcorn: 1, chocolat: 1, americain: 3, abyssin: 3 },
      prochainId: 7,
    });

  test('pas de Pérou tant que la cabane a de la place', async ({ page }) => {
    await injecter(page, fermeV2([POPCORN, CHOCOLAT, bebe(1, 'Nougat')]));
    await ouvrir(page);
    await choisir(page, 'Nougat');
    await expect(bouton(page, 'Vacances au Pérou')).toHaveCount(0);
  });

  test('cabane pleine : « reste ici » garde le cochon, « Bon voyage ! » libère une place', async ({
    page,
  }) => {
    test.slow();
    await injecter(page, pleine());
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toHaveLength(8);

    // Les héros ne partent jamais au Pérou.
    await choisir(page, 'Popcorn');
    await expect(bouton(page, 'Vacances au Pérou')).toHaveCount(0);

    await choisir(page, 'Brioche');
    await bouton(page, 'Vacances au Pérou').click();
    const dialogue = page.getByRole('dialog', { name: 'Vacances au Pérou' });
    await expect(dialogue).toBeVisible();
    await expect(dialogue).toContainText('Brioche');
    // Jamais de départ par erreur : le bouton qui garde le cochon a le focus.
    await expect(dialogue.getByRole('button', { name: 'Brioche reste ici' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialogue).toHaveCount(0);
    expect(await nomsDesCochons(page)).toHaveLength(8);

    // Cette fois, il part.
    await choisir(page, 'Brioche');
    await bouton(page, 'Vacances au Pérou').click();
    await dialogue.getByRole('button', { name: 'Bon voyage !' }).click();
    await expect(dialogue).toHaveCount(0);
    await expect(reaction(page)).toContainText(/Pérou/);
    await expect(menus(page)).toHaveCount(0);
    expect(await nomsDesCochons(page)).toHaveLength(7);
    expect(await nomsDesCochons(page)).not.toContain('Brioche');
    // Une place est libre : Bébés relance un mini-défi.
    await choisir(page, 'Chocolat');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toBeVisible();
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    // Le carnet garde les pages obtenues : un départ ne les efface jamais.
    const s = await lireSauvegarde(page);
    expect(s.carnet.types.americain).toBe(3);
  });

  test('Échap ferme la confirmation sans partir', async ({ page }) => {
    await injecter(page, pleine());
    await ouvrir(page);
    await choisir(page, 'Nougat');
    await bouton(page, 'Vacances au Pérou').click();
    await expect(page.getByRole('dialog', { name: 'Vacances au Pérou' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Vacances au Pérou' })).toHaveCount(0);
    expect(await nomsDesCochons(page)).toHaveLength(8);
  });

  test('un parent au nid ne peut pas partir (le bouton n’est pas proposé)', async ({ page }) => {
    // Le nid est occupé par deux bébés adultes : ils sont les parents, ils restent.
    await injecter(
      page,
      fermeV2([POPCORN, CHOCOLAT, ...NOMS.map((nom, i) => bebe(i + 1, nom))], {
        prochainId: 7,
        nid: {
          parents: ['bebe-1', 'bebe-2'],
          debut: T0,
          finPrevue: T0 + 3 * MIN,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 7,
        },
      }),
    );
    await ouvrir(page);
    await choisir(page, 'Nougat');
    await expect(menu(page, 'Nougat')).toContainText('Au nid douillet');
    await expect(bouton(page, 'Vacances au Pérou')).toHaveCount(0);
  });
});

test.describe('Migration de la sauvegarde v1', () => {
  test('Mimou et Poupi deviennent Popcorn et Chocolat, leurs besoins sont gardés', async ({
    page,
  }) => {
    await injecter(page, {
      version: 1,
      creeLe: T0 - 1000 * MIN,
      majLe: T0,
      proprete: 70,
      champignons: 2,
      champignonsMajLe: T0,
      visites: 4,
      cochons: [
        {
          id: 'mimou',
          nom: 'Mimou',
          satiete: 55,
          hydratation: 61,
          bonheur: 72,
          dernierCalinLe: 0,
        },
        {
          id: 'poupi',
          nom: 'Poupi',
          satiete: 90,
          hydratation: 45,
          bonheur: 66,
          dernierCalinLe: 0,
        },
      ],
    });
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
    await expect(bouton(page, 'Mimou')).toHaveCount(0);
    await expect(bouton(page, 'Poupi')).toHaveCount(0);
    await expect(page.getByRole('meter', { name: 'Propreté de la cabane' })).toHaveAttribute(
      'aria-valuenow',
      '70',
    );
    // Besoins gardés (Mimou -> Popcorn) : la valeur de départ de J1 (80) n'est pas revenue.
    await choisir(page, 'Popcorn');
    const v = async (nom: string) =>
      Number(await page.getByRole('meter', { name: nom }).getAttribute('aria-valuenow'));
    expect(await v('Satiété de Popcorn')).toBe(55);
    expect(await v('Eau de Popcorn')).toBe(61);
    expect(await v('Bonheur de Popcorn')).toBe(72);
    await expect(bouton(page, 'Champignons exotiques')).toHaveAccessibleDescription('2 en stock');
    await choisir(page, 'Chocolat');
    expect(await v('Satiété de Chocolat')).toBe(90);
    expect(await v('Eau de Chocolat')).toBe(45);
    // Le sexe vient du héros, pas de la v1.
    await expect(menu(page, 'Chocolat').getByRole('img', { name: 'Femelle' })).toBeVisible();

    // La ferme est réécrite en v2, avec le carnet de départ.
    await expect.poll(async () => (await lireSauvegarde(page))?.version).toBe(2);
    const s = await lireSauvegarde(page);
    expect(s.cochons.map((c: { id: string }) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(s.carnet.types).toMatchObject({ popcorn: 1, chocolat: 1 });
    expect(s.nid).toBeNull();
    // Les anciens noms ne reviennent jamais, même après un rechargement.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(bouton(page, 'Mimou')).toHaveCount(0);
  });

  test('une ferme migrée peut avoir des bébés tout de suite', async ({ page }) => {
    await injecter(page, {
      version: 1,
      creeLe: T0,
      majLe: T0,
      proprete: 100,
      champignons: 3,
      champignonsMajLe: T0,
      visites: 1,
      cochons: [
        { id: 'mimou', nom: 'Mimou', satiete: 80, hydratation: 80, bonheur: 80, dernierCalinLe: 0 },
        { id: 'poupi', nom: 'Poupi', satiete: 80, hydratation: 80, bonheur: 80, dernierCalinLe: 0 },
      ],
    });
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toBeVisible();
    await bouton(page, 'Passer').click();
    await expect.poll(async () => (await lireSauvegarde(page)).nid).not.toBeNull();
  });
});

test.describe('Le carnet', () => {
  const ouvrirCarnet = async (page: Page) => {
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await expect(carnet(page)).toBeVisible();
  };

  test('pages, pourcentage, détail d’une page, recettes, fermeture', async ({ page }) => {
    await ouvrir(page);
    await ouvrirCarnet(page);
    const c = carnet(page);
    await expect(c.getByRole('meter', { name: /% du carnet$/ })).toBeVisible();
    const pct = await completion(page);
    expect(pct).toBeGreaterThan(0);
    expect(pct).toBeLessThan(100);

    await expect(c.getByRole('tab', { name: 'Pages' })).toHaveAttribute('aria-selected', 'true');
    // Popcorn et Chocolat : pages dorées, déjà obtenues ; les races à découvrir restent « ??? ».
    for (const id of ['popcorn', 'chocolat']) {
      await expect(c.locator(`[data-page="${id}"]`)).toBeVisible();
      await expect(c.locator(`[data-page="${id}"]`)).toHaveClass(/doree/);
      await expect(c.locator(`[data-page="${id}"]`)).not.toHaveClass(/cachee/);
    }
    const cachees = c.locator('[data-page].cachee');
    expect(await cachees.count()).toBeGreaterThan(3);
    await expect(cachees.first()).toContainText('???');

    // Détail d'une page obtenue, puis retour aux pages.
    await c.locator('[data-page="popcorn"]').click();
    await expect(c.getByRole('heading', { name: 'Popcorn' })).toBeVisible();
    await expect(c.getByText('Héros de la ferme')).toBeVisible();
    await expect(c.getByText('Obtenus : 1')).toBeVisible();
    await bouton(page, 'Retour aux pages').click();
    await expect(c.locator('[data-page="popcorn"]')).toBeVisible();

    // Détail d'une page cachée : pas de nom, un indice.
    await cachees.first().click();
    await expect(c.getByRole('heading', { name: '???' })).toBeVisible();
    await bouton(page, 'Retour aux pages').click();

    // Recettes : aucune découverte au départ.
    await c.getByRole('tab', { name: 'Recettes' }).click();
    await expect(c.getByRole('tab', { name: 'Recettes' })).toHaveAttribute('aria-selected', 'true');
    await expect(c.locator('.recette.cachee').first()).toBeVisible();
    await expect(c.locator('.recette:not(.cachee)')).toHaveCount(0);

    await bouton(page, 'Fermer le carnet').click();
    await expect(carnet(page)).toHaveCount(0);
  });

  test('une page obtenue montre son nom, une recette découverte se lit', async ({ page }) => {
    const f = fermeV2([POPCORN, CHOCOLAT, bebe(1, 'Nougat')], {
      types: { popcorn: 1, chocolat: 1, abyssin: 2 },
    });
    await injecter(page, f);
    await ouvrir(page);
    await ouvrirCarnet(page);
    const c = carnet(page);
    await expect(c.locator('[data-page="abyssin"]')).not.toHaveClass(/cachee/);
    await expect(c.locator('[data-page="abyssin"]')).toContainText('Abyssin');
    await expect(c.locator('[data-page="abyssin"]')).toContainText('×2');
    await expect(c.locator('[data-page="americain"]')).toHaveClass(/cachee/);
    // Fermer puis rouvrir : les pages vues n'ont plus de pastille « Nouveau ! ».
    await expect(c.getByText('Nouveau !').first()).toBeVisible();
    await bouton(page, 'Fermer le carnet').click();
    await ouvrirCarnet(page);
    await expect(carnet(page).getByText('Nouveau !')).toHaveCount(0);
  });

  test('Échap ferme le carnet, qui rend la main au jeu', async ({ page }) => {
    await ouvrir(page);
    await ouvrirCarnet(page);
    await page.keyboard.press('Escape');
    await expect(carnet(page)).toHaveCount(0);
    await choisir(page, 'Popcorn');
  });
});

test.describe('Séance « enfant » de J2', () => {
  test('appuis très rapides sur Bébés, Passer et le nid : un seul nid, aucune erreur', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    // Deux appuis de suite, dans le même instant : un seul mini-défi.
    await bouton(page, 'Bébés').evaluate((el: HTMLElement) => {
      el.click();
      el.click();
    });
    await expect(defi(page)).toHaveCount(1);
    // Deux appuis de suite sur Passer : une seule naissance lancée.
    await bouton(page, 'Passer').evaluate((el: HTMLElement) => {
      el.click();
      el.click();
    });
    await expect(defi(page)).toHaveCount(0);
    const nid = (await lireSauvegarde(page)).nid;
    expect(nid).not.toBeNull();
    // On retape le nid et Bébés dans le désordre.
    await bouton(page, 'Le nid douillet').dispatchEvent('click');
    await choisir(page, 'Chocolat');
    await bouton(page, 'Bébés').dispatchEvent('click');
    await expect(defi(page)).toHaveCount(0);
    expect((await lireSauvegarde(page)).nid.debut).toBe(nid.debut);
    expect(erreurs).toEqual([]);
  });

  test('pendant un mini-défi : Échap et appuis à côté ne sortent pas, le carnet est inatteignable', async ({
    page,
  }) => {
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(defi(page)).toBeVisible();
    // Le bouton « + » est sous la surcouche : un appui à son emplacement n'ouvre rien.
    const plus = await bouton(page, 'Plus d’actions').boundingBox();
    if (plus) await page.mouse.click(plus.x + plus.width / 2, plus.y + plus.height / 2);
    await expect(carnet(page)).toHaveCount(0);
    await expect(defi(page)).toBeVisible();
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
  });

  test('rotation de l’écran pendant un mini-défi puis un menu : tout reste dans l’écran', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await expect(defi(page)).toBeVisible();
    const vue = page.viewportSize()!;
    await page.setViewportSize({ width: vue.height, height: vue.width });
    await expect(defi(page)).toBeVisible();
    const passer = await bouton(page, 'Passer').boundingBox();
    expect(passer).not.toBeNull();
    expect((passer?.x ?? -1) + (passer?.width ?? 0)).toBeLessThanOrEqual(vue.height);
    expect((passer?.y ?? -1) + (passer?.height ?? 0)).toBeLessThanOrEqual(vue.width);
    await bouton(page, 'Passer').click();
    // Menu et carnet après la rotation.
    await page.setViewportSize(vue);
    await page.clock.runFor(500);
    await choisir(page, 'Chocolat');
    for (const nom of ['Foin', 'Câlin', 'Eau']) {
      const r = await bouton(page, nom).boundingBox();
      expect(r?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((r?.x ?? 0) + (r?.width ?? 0)).toBeLessThanOrEqual(vue.width);
    }
  });

  test('le carnet reste lisible dans l’écran, sur toute la largeur de l’appareil', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    const vue = page.viewportSize()!;
    const boite = await carnet(page).boundingBox();
    expect(boite?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((boite?.x ?? 0) + (boite?.width ?? 0)).toBeLessThanOrEqual(vue.width + 1);
    expect((boite?.y ?? 0) + (boite?.height ?? 0)).toBeLessThanOrEqual(vue.height + 1);
    // Les cibles du carnet font au moins 48 px.
    for (const b of await carnet(page).getByRole('button').all()) {
      const r = await b.boundingBox();
      if (!r) continue;
      expect(r.width, (await b.innerText()).slice(0, 20)).toBeGreaterThanOrEqual(48);
      expect(r.height).toBeGreaterThanOrEqual(48);
    }
  });

  test('deux jeux ouverts : une naissance dans un onglet, l’autre la voit', async ({
    page,
    context,
  }) => {
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Bébés').click();
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    const autre = await context.newPage();
    await autre.clock.install({ time: DEPART });
    await autre.goto('/');
    await expect(autre.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
    await appuyer(autre.getByRole('button', { name: 'Le nid douillet', exact: true }));
    await expect(autre.getByRole('status', { name: 'Le cactus' })).toContainText(
      /Naissance dans|moins d’une minute/,
    );
    await autre.close();
  });

  test('la sauvegarde v2 cassée ou sans le duo ne plante pas : ferme neuve et copie de secours', async ({
    page,
  }) => {
    await injecter(page, { ...fermeV2([POPCORN, CHOCOLAT]), cochons: 'cassé' });
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
    await expect(cactus(page)).toContainText(/Bonjour/);
  });
});
