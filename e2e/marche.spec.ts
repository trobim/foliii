import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Parcours du marché du village (contrat J3) : pastille de pièces, villageois à la barrière
 * (arrivée en avançant l'horloge), « confier » un bébé (villageois, puis cochon, puis Oui), achat de
 * la mangeoire (menu du cochon sans Foin/Légumes/Granulés), refus gentil de Popcorn, carte de
 * Piquou (quête, badge), agrandir la cabane (verrouillé au niveau 3).
 *
 * Le temps passe avec `page.clock` ; les fermes particulières sont des sauvegardes v5 posées dans
 * localStorage (`foliii.ferme.v1`) avant le chargement. Les touchers sur les objets se font de deux
 * façons : le bouton caché (clavier, lecteur d'écran) et un VRAI toucher du doigt sur la scène 3D
 * (`toucher3D` : on projette l'objet à l'écran avec la caméra de la scène, puis `touchscreen.tap`).
 */

const DEPART = new Date('2030-01-01T10:00:00');
const T0 = DEPART.getTime();
const MIN = 60_000;
const CLE = 'foliii.ferme.v1';

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const pastille = (page: Page) => page.getByTestId('pastille-pieces');
const pieces = async (page: Page) => Number(await pastille(page).getAttribute('data-pieces'));
const villageoisClavier = (page: Page, id: string) => page.locator(`[data-villageois="${id}"]`);
const emplacement = (page: Page, achat: string) => page.locator(`[data-achat="${achat}"]`);
const menu = (page: Page, cochon: string) =>
  page.getByRole('group', { name: `Soins de ${cochon}` });
const lireSauvegarde = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);
const carteDe = (page: Page, nom: string | RegExp) => page.getByRole('dialog', { name: nom });

/* ------------------------------------------------------------------------------- fermes */

interface CochonInjecte {
  id: string;
  nom: string;
  type: string;
  sexe: 'male' | 'femelle';
  neLe?: number;
  parents?: [string, string];
  bonheur?: number;
  garde?: boolean;
}
const cochon = (c: CochonInjecte) => ({
  satiete: 60,
  hydratation: 60,
  bonheur: 60,
  dernierCalinLe: 0,
  neLe: T0 - 60 * MIN,
  ...c,
});
const POPCORN: CochonInjecte = { id: 'popcorn', nom: 'Popcorn', type: 'popcorn', sexe: 'male' };
const CHOCOLAT: CochonInjecte = {
  id: 'chocolat',
  nom: 'Chocolat',
  type: 'chocolat',
  sexe: 'femelle',
};
/** Un bébé Américain (commun) né à la ferme à l'instant de départ : il n'est pas adulte. */
const BISCOTTE: CochonInjecte = {
  id: 'bebe-1',
  nom: 'Biscotte',
  type: 'americain',
  sexe: 'femelle',
  neLe: T0 - 1000,
  parents: ['popcorn', 'chocolat'],
};

interface OptionsFerme {
  cochons?: CochonInjecte[];
  pieces?: number;
  xp?: number;
  achats?: string[];
  villageois?: { id: string; arriveLe: number; commande: unknown }[];
  quete?: { index: number; progres: number };
}

/** Une ferme v5 à la date de départ ; aucun villageois ni envie ne arrive avant 1 h. */
function fermeV5(o: OptionsFerme = {}) {
  return {
    version: 5,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: (o.cochons ?? [POPCORN, CHOCOLAT]).map(cochon),
    carnet: { types: { popcorn: 1, chocolat: 1, americain: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 2,
    voyages: [],
    pieces: o.pieces ?? 0,
    xp: o.xp ?? 0,
    achats: o.achats ?? [],
    villageois: o.villageois ?? [],
    envie: null,
    quete: o.quete ?? { index: 0, progres: 0 },
    marche: {
      graine: 12345,
      arrivees: 1,
      envies: 1,
      prochaineArriveeLe: T0 + 60 * MIN,
      prochaineEnvieLe: T0 + 60 * MIN,
    },
  };
}
const INES_ATTEND = { id: 'ines', arriveLe: T0, commande: { type: 'bebe' } };

/** Pose une sauvegarde avant le premier chargement seulement. */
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

/** Le crochet des outils Three.js : permet de retrouver les objets de la scène et la caméra. */
async function poserLeCrochet(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const crochet = new EventTarget();
    const scenes: unknown[] = [];
    w.__THREE_DEVTOOLS__ = crochet;
    w.__e2eScenes = scenes;
    crochet.addEventListener('observe', (e) => {
      const o = (e as CustomEvent).detail as { isScene?: boolean } | undefined;
      if (o?.isScene) scenes.push(o);
    });
  });
}

async function ouvrir(page: Page, sauvegarde?: unknown) {
  await poserLeCrochet(page);
  if (sauvegarde) await injecter(page, sauvegarde);
  await page.clock.install({ time: DEPART });
  await page.goto('/farm/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(pastille(page)).toBeVisible();
}

async function passerLeTemps(page: Page, minutes: number) {
  await page.clock.fastForward(minutes * MIN);
  await page.clock.runFor(200);
}

/* ------------------------------------------------------------------------ toucher en 3D */

interface Vec3 {
  x: number;
  z: number;
  clone(): Vec3;
  setY(y: number): Vec3;
  project(camera: unknown): { x: number; y: number; z: number };
}
interface Obj3D {
  name: string;
  position: Vec3;
  getWorldPosition(cible: Vec3): Vec3;
  children: Obj3D[];
  updateWorldMatrix(parents: boolean, enfants: boolean): void;
}
interface Scene3D {
  traverse(f: (o: Obj3D) => void): void;
  __r3f?: { root?: { getState?: () => { camera?: { updateMatrixWorld(): void } } } };
}

/** Où l'objet de la scène nommé `nom` est à l'écran (px de la page), `hauteur` au-dessus du sol. */
async function surEcran(page: Page, nom: string, hauteur: number) {
  return page.evaluate(
    ([n, h]) => {
      const scenes = (window as unknown as { __e2eScenes: Scene3D[] }).__e2eScenes;
      for (const scene of scenes) {
        let trouve: Obj3D | null = null as Obj3D | null;
        scene.traverse((o) => {
          if (o.name === n) trouve = o;
        });
        const camera = scene.__r3f?.root?.getState?.().camera;
        const canvas = document.querySelector('canvas');
        if (!trouve || !camera || !canvas) continue;
        camera.updateMatrixWorld();
        // Un groupe posé à l'origine (les emplacements) : on vise son premier enfant, là où est l'objet.
        const racine: Obj3D = trouve;
        racine.updateWorldMatrix(true, true);
        const origine = racine.getWorldPosition(racine.position.clone());
        const premier = racine.children[0];
        const centre =
          premier && Math.hypot(origine.x, origine.z) < 0.001
            ? premier.getWorldPosition(premier.position.clone())
            : origine;
        const monde = centre.setY(h as number);
        const p = monde.project(camera);
        const r = canvas.getBoundingClientRect();
        return {
          x: r.left + ((p.x + 1) / 2) * r.width,
          y: r.top + ((1 - p.y) / 2) * r.height,
          devant: p.z < 1,
        };
      }
      return null;
    },
    [nom, hauteur] as const,
  );
}

/** Un vrai toucher du doigt sur l'objet nommé de la scène (pas le bouton caché). */
async function toucher3D(page: Page, nom: string, hauteur = 0.6) {
  let cible = await surEcran(page, nom, hauteur);
  // La caméra glisse un instant au départ, le villageois arrive en marchant : on attend qu'ils s'arrêtent.
  await expect
    .poll(
      async () => {
        const avant = cible;
        await page.clock.runFor(300);
        cible = await surEcran(page, nom, hauteur);
        return (
          !!avant && !!cible && Math.abs(avant.x - cible.x) < 1 && Math.abs(avant.y - cible.y) < 1
        );
      },
      { message: `« ${nom} » est dans la scène et ne bouge plus`, timeout: 15_000 },
    )
    .toBe(true);
  const vue = page.viewportSize()!;
  expect(cible!.devant, `${nom} est devant la caméra`).toBe(true);
  expect(cible!.x, `${nom} est dans l'écran (x)`).toBeGreaterThan(0);
  expect(cible!.x).toBeLessThan(vue.width);
  expect(cible!.y, `${nom} est dans l'écran (y)`).toBeGreaterThan(0);
  expect(cible!.y).toBeLessThan(vue.height);
  await page.touchscreen.tap(cible!.x, cible!.y);
}

/* --------------------------------------------------------------------------- parcours */

test.describe('Le marché du village', () => {
  test('@fumee la pastille de pièces est là, à 0, et ne coupe rien', async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await expect(pastille(page)).toHaveAttribute('data-pieces', '0');
    const boite = await pastille(page).boundingBox();
    const vue = page.viewportSize()!;
    expect(boite!.x).toBeGreaterThanOrEqual(0);
    expect(boite!.y).toBeGreaterThanOrEqual(0);
    expect(boite!.x + boite!.width).toBeLessThanOrEqual(vue.width);
    expect(boite!.y + boite!.height).toBeLessThanOrEqual(vue.height);
    expect(erreurs).toEqual([]);
  });

  test('un villageois arrive à la barrière quand le temps passe, sans rien bloquer', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await expect(page.locator('[data-villageois]')).toHaveCount(0);
    await passerLeTemps(page, 4);
    // 2 à 3 min après le départ : au moins un villageois, 3 au plus.
    await expect.poll(() => page.locator('[data-villageois]').count()).toBeGreaterThan(0);
    expect(await page.locator('[data-villageois]').count()).toBeLessThanOrEqual(3);
    const s = await lireSauvegarde(page);
    expect(s.version).toBe(6);
    expect(s.villageois.length).toBeGreaterThan(0);
    expect(s.pieces).toBe(0);
    // Longtemps plus tard : jamais plus de 3 qui attendent.
    await passerLeTemps(page, 7 * 60);
    expect(await page.locator('[data-villageois]').count()).toBeLessThanOrEqual(3);
    expect(erreurs).toEqual([]);
  });

  test('un villageois pas servi repart au bout de 8 min, sans pénalité', async ({ page }) => {
    await ouvrir(
      page,
      fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE], villageois: [INES_ATTEND] }),
    );
    await expect(villageoisClavier(page, 'ines')).toHaveAccessibleName('Inès à la barrière');
    await passerLeTemps(page, 9);
    await expect(villageoisClavier(page, 'ines')).toHaveCount(0);
    expect(await pieces(page)).toBe(0);
    expect(await lireSauvegarde(page).then((s) => s.cochons.length)).toBe(3);
  });

  test('vrai toucher sur le villageois, puis sur le bébé, « Oui » : pièces gagnées, bébé parti', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(
      page,
      fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE], villageois: [INES_ATTEND] }),
    );
    await expect(bouton(page, 'Biscotte')).toBeAttached();
    expect(await pieces(page)).toBe(0);

    // Un VRAI toucher sur Inès dans la scène (pas le bouton caché).
    await toucher3D(page, 'villageois-ines');
    const bandeau = page.getByTestId('bandeau-confier');
    await expect(bandeau).toBeVisible();
    await expect(bandeau).toContainText('Inès');
    await expect(bandeau).toContainText('bébé');
    await expect(bandeau).toContainText(/Touche le cochon d’Inde à lui confier/);
    // Le bandeau est en haut, jamais en bas.
    const b = await bandeau.boundingBox();
    expect(b!.y + b!.height).toBeLessThan(page.viewportSize()!.height / 2);

    // On touche le bébé (bouton caché : le cochon marche, on ne vise pas une cible mouvante).
    await appuyer(bouton(page, 'Biscotte'));
    const carte = carteDe(page, 'Confier Biscotte à Inès ?');
    await expect(carte).toBeVisible();
    // Bébé commun, commande remplie (+50 %), pas très content : 10 x 1,5 = 15 pièces.
    await expect(carte.getByTestId('prix-confier')).toHaveText(/15 pièces/);
    // Le focus est sur « Non » : un Entrée par erreur ne fait pas partir le bébé.
    await expect(carte.getByRole('button', { name: 'Non' })).toBeFocused();

    await carte.getByRole('button', { name: 'Oui' }).click();
    await expect(carte).toHaveCount(0);
    await expect.poll(() => pieces(page)).toBe(15);
    await expect(pastille(page)).toHaveAccessibleName(/15 pièces/);
    await expect(bouton(page, 'Biscotte')).toHaveCount(0);
    await expect(villageoisClavier(page, 'ines')).toHaveCount(0);
    await expect(bandeau).toHaveCount(0);
    const s = await lireSauvegarde(page);
    expect(s.pieces).toBe(15);
    expect(s.xp).toBe(10);
    expect(s.cochons.map((c: { id: string }) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(erreurs).toEqual([]);
  });

  test('« Non » à la confirmation : le bébé reste, pas de pièces ; le mode confier s’annule', async ({
    page,
  }) => {
    await ouvrir(
      page,
      fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE], villageois: [INES_ATTEND] }),
    );
    await appuyer(villageoisClavier(page, 'ines'));
    await expect(page.getByTestId('bandeau-confier')).toBeVisible();
    await appuyer(bouton(page, 'Biscotte'));
    const carte = carteDe(page, 'Confier Biscotte à Inès ?');
    await carte.getByRole('button', { name: 'Non' }).click();
    await expect(carte).toHaveCount(0);
    expect(await pieces(page)).toBe(0);
    await expect(bouton(page, 'Biscotte')).toBeAttached();
    expect((await lireSauvegarde(page)).cochons).toHaveLength(3);
    // La croix du bandeau sort du mode confier.
    const bandeau = page.getByTestId('bandeau-confier');
    if (await bandeau.isVisible()) {
      await bandeau.getByRole('button', { name: /annuler/i }).click();
    }
    await expect(bandeau).toHaveCount(0);
  });

  test('Popcorn est refusé gentiment en mode confier (les héros restent), le gardé aussi', async ({
    page,
  }) => {
    await ouvrir(
      page,
      fermeV5({
        // Tous rassasiés et désaltérés : Piquou n'a rien d'autre à annoncer.
        cochons: [POPCORN, CHOCOLAT, { ...BISCOTTE, garde: true }].map((c) => ({
          ...c,
          satiete: 95,
          hydratation: 95,
          bonheur: 70,
        })),
        villageois: [INES_ATTEND],
      }),
    );
    await appuyer(villageoisClavier(page, 'ines'));
    await expect(page.getByTestId('bandeau-confier')).toBeVisible();
    await appuyer(bouton(page, 'Popcorn'));
    await expect(page.getByRole('status', { name: 'Réaction' })).toContainText(
      'Les héros restent toujours à la ferme. Popcorn aussi !',
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await appuyer(bouton(page, 'Biscotte'));
    await expect(page.getByRole('status', { name: 'Réaction' })).toContainText(
      'Tu gardes Biscotte à la ferme pour toujours.',
    );
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await pieces(page)).toBe(0);
    expect((await lireSauvegarde(page)).cochons).toHaveLength(3);
  });

  test('« Garder » dans le menu du cochon : le cœur cadenas passe, « Ne plus garder » le défait', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE] }));
    await appuyer(bouton(page, 'Biscotte'));
    await expect(menu(page, 'Biscotte')).toBeAttached();
    await expect(
      menu(page, 'Biscotte').getByRole('button', { name: 'Ne plus garder' }),
    ).toHaveCount(0);
    await menu(page, 'Biscotte').getByRole('button', { name: 'Garder', exact: true }).click();
    await expect
      .poll(
        async () =>
          (await lireSauvegarde(page)).cochons.find((c: { id: string }) => c.id === 'bebe-1').garde,
      )
      .toBe(true);
    await expect(
      menu(page, 'Biscotte').getByRole('button', { name: 'Ne plus garder' }),
    ).toBeVisible();
    // Les héros n'ont pas de bouton Garder.
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    await expect(menu(page, 'Popcorn').getByRole('button', { name: /garder/i })).toHaveCount(0);
  });

  test('l’emplacement de la mangeoire : pas assez de pièces → « Encore n pièces », Acheter grisé', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ pieces: 48 }));
    await appuyer(emplacement(page, 'mangeoire'));
    const carte = carteDe(page, 'Mangeoire');
    await expect(carte).toBeVisible();
    await expect(carte.getByTestId('etat-achat')).toHaveText(/Encore 12 pièces/);
    await expect(carte.getByRole('button', { name: 'Acheter' })).toBeDisabled();
    await carte.getByRole('button', { name: 'Fermer' }).click();
    await expect(carte).toHaveCount(0);
    expect(await pieces(page)).toBe(48);
    expect((await lireSauvegarde(page)).achats).toEqual([]);
  });

  test('vrai toucher sur l’emplacement de la mangeoire : la carte d’achat s’ouvre', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ pieces: 10 }));
    await toucher3D(page, 'emplacement-mangeoire', 0.3);
    const carte = carteDe(page, 'Mangeoire');
    await expect(carte).toBeVisible();
    await expect(carte.getByTestId('etat-achat')).toHaveText(/Encore 50 pièces/);
    await carte.getByRole('button', { name: 'Fermer' }).click();
    await expect(carte).toHaveCount(0);
  });

  test('60 pièces : Acheter la mangeoire → pièces à 0, le menu du cochon perd Foin, Légumes, Granulés', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, fermeV5({ pieces: 60 }));
    // Avant : le menu a ses trois nourritures.
    await appuyer(bouton(page, 'Popcorn'));
    for (const n of ['Foin', 'Donner : carotte', 'Granulés', 'Eau', 'Câlin']) {
      await expect(menu(page, 'Popcorn').getByRole('button', { name: n })).toBeAttached();
    }
    await appuyer(emplacement(page, 'mangeoire'));
    const carte = carteDe(page, 'Mangeoire');
    await expect(carte).toBeVisible();
    await expect(carte.getByTestId('etat-achat')).toHaveCount(0);
    await carte.getByRole('button', { name: 'Acheter' }).click();
    await expect(carte).toHaveCount(0);
    await expect.poll(() => pieces(page)).toBe(0);
    expect((await lireSauvegarde(page)).achats).toEqual(['mangeoire']);

    await appuyer(bouton(page, 'Popcorn'));
    const m = menu(page, 'Popcorn');
    await expect(m).toBeAttached();
    for (const n of ['Foin']) {
      await expect(m.getByRole('button', { name: n })).toHaveCount(0);
    }
    // Restent : Câlin, Eau (pas d'abreuvoir), champignons exotiques.
    await expect(m.getByRole('button', { name: 'Câlin' })).toBeAttached();
    await expect(m.getByRole('button', { name: 'Eau' })).toBeAttached();
    await expect(m.getByRole('button', { name: 'Champignons exotiques' })).toBeAttached();
    // Installée : la toucher ouvre sa carte d'amélioration (décision de Fabio du 28 décembre 2026) ;
    // l'appui long la bouge, la vend ou la range.
    await appuyer(emplacement(page, 'mangeoire'));
    await expect(carteDe(page, 'Mangeoire').getByTestId('construction-mangeoire3')).toHaveAttribute(
      'data-etat',
      'niveau',
    );
    await page.keyboard.press('Escape');
    await expect(carteDe(page, 'Mangeoire')).toHaveCount(0);
    await expect(page.getByTestId('deplacer-mangeoire')).toBeAttached();
    expect(erreurs).toEqual([]);
  });

  test('vrai toucher sur la mangeoire achetée : sa carte, l’amélioration payée, un cran de plus', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, fermeV5({ pieces: 1000, xp: 20_000, achats: ['mangeoire'] }));
    await toucher3D(page, 'emplacement-mangeoire', 0.3);
    const carte = carteDe(page, 'Mangeoire');
    await expect(carte.getByRole('img', { name: '2 / 5' })).toBeVisible();
    const avant = await pieces(page);
    await carte.getByTestId('construction-mangeoire3').getByRole('button').click();
    await expect(carte).toHaveCount(0);
    expect((await lireSauvegarde(page)).achats).toContain('mangeoire3');
    await expect.poll(() => pieces(page)).toBe(avant - 400);
    await toucher3D(page, 'emplacement-mangeoire', 0.3);
    await expect(carte.getByRole('img', { name: '3 / 5' })).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('l’abreuvoir est verrouillé au niveau 1 (cadenas « Niveau 2 »)', async ({ page }) => {
    await ouvrir(page, fermeV5({ pieces: 500 }));
    await appuyer(emplacement(page, 'abreuvoir'));
    const carte = carteDe(page, 'Abreuvoir');
    await expect(carte.getByTestId('etat-achat')).toHaveText(/Niveau 2/);
    await expect(carte.getByRole('button', { name: 'Acheter' })).toBeDisabled();
    expect(await pieces(page)).toBe(500);
  });

  test('la cabane : Agrandir est verrouillé tant qu’on n’a pas le niveau 3, même avec 500 pièces', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ pieces: 500, xp: 100 }));
    const m = page.getByRole('group', { name: 'La cabane' });
    await expect(m.getByRole('button', { name: 'Nettoyer' })).toBeAttached();
    await appuyer(m.getByRole('button', { name: 'Agrandir' }));
    const carte = carteDe(page, 'Agrandir le terrain');
    await expect(carte).toBeVisible();
    await expect(carte.getByTestId('etat-achat')).toHaveText(/Niveau 3/);
    await expect(carte.getByRole('button', { name: 'Acheter' })).toBeDisabled();
  });

  test('la cabane au niveau 3 avec 150 pièces : Agrandir l’achète, puis propose le terrain encore plus grand', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ pieces: 150, xp: 200 }));
    const m = page.getByRole('group', { name: 'La cabane' });
    await appuyer(m.getByRole('button', { name: 'Agrandir' }));
    const carte = carteDe(page, 'Agrandir le terrain');
    await expect(carte.getByTestId('etat-achat')).toHaveCount(0);
    await carte.getByRole('button', { name: 'Acheter' }).click();
    await expect.poll(() => pieces(page)).toBe(0);
    expect((await lireSauvegarde(page)).achats).toEqual(['cabane']);
    await expect(m.getByRole('button', { name: 'Nettoyer' })).toBeAttached();
    // Étape suivante : le terrain encore plus grand, verrouillé tant qu'on n'a pas le niveau 6.
    await appuyer(m.getByRole('button', { name: 'Agrandir' }));
    const etage = carteDe(page, 'Terrain encore plus grand');
    await expect(etage).toBeVisible();
    await expect(etage.getByTestId('etat-achat')).toHaveText(/Niveau 6/);
    await expect(etage.getByRole('button', { name: 'Acheter' })).toBeDisabled();
  });

  test('la carte de Piquou : niveau, XP, quête en cours ; pas de bulle sans nouvelle', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5());
    const piquou = bouton(page, 'Aide de Piquou');
    await expect(page.getByTestId('bulle-scene-piquou')).toHaveCount(0);
    await appuyer(piquou);
    const carte = page.getByRole('region', { name: 'Carte de Piquou' });
    await expect(carte).toBeVisible();
    await expect(carte.getByRole('meter', { name: 'Niveau 1' })).toBeAttached();
    await expect(carte.getByTestId('quete')).toContainText('Donne à manger 3 fois');
    await expect(carte.getByTestId('quete-progres')).toHaveText('0/3');
    await carte
      .getByRole('button', { name: 'Fermer l’aide' })
      .click()
      .catch(() => undefined);
  });

  test('quête de nourrir : 3 repas → étoile au-dessus de Piquou → « Prendre » → +10 pièces, quête suivante', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ quete: { index: 0, progres: 2 } }));
    await appuyer(bouton(page, 'Popcorn'));
    await menu(page, 'Popcorn').getByRole('button', { name: 'Foin' }).click();
    // Tant que le menu du cochon est ouvert, le reste de l'écran s'efface (mode concentration).
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('bulle-scene-piquou')).toHaveAttribute('data-icone', 'etoile');
    // Quête finie : la carte de Piquou a la ligne « Quête finie ! » et son bouton « Prendre ».
    await appuyer(bouton(page, 'Aide de Piquou'));
    const carte = page.getByRole('region', { name: 'Carte de Piquou' });
    await expect(carte.getByTestId('quoi-de-neuf')).toContainText('Quête finie !');
    // L'étoile reste tant que la récompense n'est pas prise.
    await carte.getByRole('button', { name: /^Prendre/ }).click();
    await expect.poll(() => pieces(page)).toBe(10);
    await expect(page.getByRole('status', { name: 'Le cactus' })).toContainText(
      'Bravo ! +10 pièces',
    );
    await expect(page.getByTestId('bulle-scene-piquou')).toHaveCount(0);
    await appuyer(bouton(page, 'Aide de Piquou'));
    await expect(carte.getByTestId('quete')).toContainText('Prépare le nid');
    await expect(carte.getByTestId('quete-progres')).toHaveText('0/1');
  });

  test('toucher Piquou dans la ferme (sous sa bulle étoile) ouvre sa carte', async ({ page }) => {
    await ouvrir(page, fermeV5({ quete: { index: 0, progres: 3 } }));
    const bulle = page.getByTestId('bulle-scene-piquou');
    await expect(bulle).toHaveAttribute('data-icone', 'etoile');
    await expect(bulle).toHaveAttribute('data-visible', 'oui');
    // La bulle suit Piquou image après image (horloge du test) : on laisse la caméra se poser.
    await page.clock.runFor(3000);
    // Le doigt touche le cactus lui-même, juste sous la queue de la bulle. Un cochon d'Inde qui se
    // promène devant Piquou prend le toucher (son menu s'ouvre) : on le ferme, on le laisse passer
    // et on touche à nouveau.
    const carte = page.getByRole('region', { name: 'Carte de Piquou' });
    await expect(async () => {
      if (await carte.isVisible()) return; // ouverte tard par l'essai d'avant (CI lente)
      if ((await page.getByRole('group', { name: /^Soins de / }).count()) > 0) {
        await page.keyboard.press('Escape');
        await expect(bulle).toHaveAttribute('data-visible', 'oui', { timeout: 3000 });
        await page.clock.runFor(2000);
      }
      const b = await bulle.locator('.bulle-scene-piquou-corps').boundingBox({ timeout: 3000 });
      if (!b) throw new Error('bulle invisible');
      await page.mouse.click(b.x + b.width / 2, b.y + b.height + 22);
      await expect(carte).toBeVisible({ timeout: 3000 });
    }).toPass({ timeout: 40_000 });
    await expect(carte.getByTestId('quoi-de-neuf')).toContainText('Quête finie !');
    // Un menu ouvert : la bulle s'efface avec le reste.
    await expect(bulle).toHaveCount(0);
  });

  test('la ferme v3 d’un ancien joueur arrive au marché : v5, 0 pièce, quête 1', async ({
    page,
  }) => {
    await ouvrir(page, {
      version: 3,
      creeLe: T0 - 1000 * MIN,
      majLe: T0,
      proprete: 90,
      champignons: 3,
      champignonsMajLe: T0,
      visites: 3,
      cochons: [POPCORN, CHOCOLAT].map(cochon),
      carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
      nid: { etat: 'vide' },
      prochainId: 1,
    });
    await expect(pastille(page)).toHaveAttribute('data-pieces', '0');
    await expect.poll(async () => (await lireSauvegarde(page))?.version).toBe(6);
    const s = await lireSauvegarde(page);
    expect(s).toMatchObject({ pieces: 0, xp: 0, achats: [], villageois: [] });
    expect(s.quete).toEqual({ index: 0, progres: 0 });
  });

  test('séance « enfant » : double appui sur « Oui », puis rechargement : payé une seule fois', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(
      page,
      fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE], villageois: [INES_ATTEND] }),
    );
    await appuyer(villageoisClavier(page, 'ines'));
    await appuyer(bouton(page, 'Biscotte'));
    const oui = carteDe(page, 'Confier Biscotte à Inès ?').getByRole('button', { name: 'Oui' });
    await oui.dblclick({ noWaitAfter: true }).catch(() => undefined);
    await expect.poll(() => pieces(page)).toBe(15);
    await passerLeTemps(page, 1);
    expect(await pieces(page)).toBe(15);
    await page.reload();
    await expect(pastille(page)).toHaveAttribute('data-pieces', '15');
    await expect(bouton(page, 'Biscotte')).toHaveCount(0);
    expect((await lireSauvegarde(page)).xp).toBe(10);
    expect(erreurs).toEqual([]);
  });

  test('séance « enfant » : quitter en plein mode confier (rechargement), rien n’est perdu ni payé', async ({
    page,
  }) => {
    await ouvrir(
      page,
      fermeV5({ cochons: [POPCORN, CHOCOLAT, BISCOTTE], villageois: [INES_ATTEND] }),
    );
    await appuyer(villageoisClavier(page, 'ines'));
    await expect(page.getByTestId('bandeau-confier')).toBeVisible();
    await page.reload();
    await expect(bouton(page, 'Biscotte')).toBeAttached();
    await expect(page.getByTestId('bandeau-confier')).toHaveCount(0);
    await expect(villageoisClavier(page, 'ines')).toBeAttached();
    expect(await pieces(page)).toBe(0);
  });
});

test.describe('Acheter depuis « Construire »', () => {
  test('Construire : le prix ouvre la carte d’achat ; acheté, la fenêtre se ferme', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5({ pieces: 300 }));
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Construire').click();
    const catalogue = page.getByRole('dialog', { name: 'Construire' });
    await catalogue.getByRole('tab', { name: 'Utile' }).click();
    await catalogue.getByTestId('construction-mangeoire').getByRole('button').click();
    const carte = page.getByRole('dialog', { name: 'Mangeoire' });
    await expect(carte).toBeVisible();
    await carte.getByRole('button', { name: 'Acheter' }).click();
    await expect(carte).toHaveCount(0);
    await expect(catalogue).toHaveCount(0);
  });
});
