import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test';

/**
 * Placement libre des objets de la ferme (contrat J3, docs/game-design.md 9.1) : appui long (450 ms)
 * puis glisser sur la grille 8 x 8, Tourner / OK, refus « les cochons ne pourraient plus y accéder »,
 * jetons clavier, ancienne sauvegarde v5.
 *
 * Les gestes sont de VRAIS touchers du doigt : Chrome DevTools Protocol `Input.dispatchTouchEvent`
 * (touchStart sur l'objet projeté à l'écran avec la caméra de la scène, attente de l'appui long,
 * touchMove espacés vers le centre de la case visée, touchEnd). Pas d'horloge truquée : l'appui long
 * du jeu est un vrai `setTimeout`.
 */

const CLE = 'foliii.ferme.v1';
const APPUI_LONG_MS = 650; // le jeu attend 450 ms
const MIN = 60_000;

const lireSauvegarde = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);
const disposition = async (page: Page) => (await lireSauvegarde(page))?.disposition;
const mode = (page: Page) => page.locator('main.ecran');
const barre = (page: Page) => page.getByTestId('barre-placement');
const carteDe = (page: Page, nom: string | RegExp) => page.getByRole('dialog', { name: nom });
const reaction = (page: Page) => page.locator('.reaction');

/** Une ferme v5 (sans disposition) : migrée en v6 au chargement. */
function fermeV5(achats: string[] = []) {
  const T0 = Date.now();
  const cochon = (id: string, nom: string, type: string, sexe: 'male' | 'femelle') => ({
    id,
    nom,
    type,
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
    cochons: [
      cochon('popcorn', 'Popcorn', 'popcorn', 'male'),
      cochon('chocolat', 'Chocolat', 'chocolat', 'femelle'),
    ],
    carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 2,
    voyages: [],
    pieces: 0,
    xp: 0,
    achats,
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

/** Le crochet des outils Three.js : permet de retrouver la scène, ses objets et la caméra. */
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
  await page.goto('/farm/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByTestId('pastille-pieces')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
}

/* ---------------------------------------------------------------------- scène 3D */

interface V3 {
  x: number;
  y: number;
  z: number;
  clone(): V3;
  set(x: number, y: number, z: number): V3;
  project(camera: unknown): V3;
}
interface O3 {
  name: string;
  position: V3;
  getWorldPosition(cible: V3): V3;
  updateWorldMatrix(parents: boolean, enfants: boolean): void;
}
interface S3 {
  position: V3;
  traverse(f: (o: O3) => void): void;
  __r3f?: {
    root?: { getState?: () => { camera?: { position: V3; updateMatrixWorld(): void } } };
  };
}

/** Un point du monde (x, y, z), ou le centre d'un objet nommé, vu à l'écran (px de la page). */
type Cible = { nom: string; hauteur: number } | { x: number; y: number; z: number };
async function surEcran(page: Page, cible: Cible) {
  return page.evaluate((c) => {
    const scenes = (window as unknown as { __e2eScenes: S3[] }).__e2eScenes;
    const canvas = document.querySelector('canvas');
    for (const scene of scenes) {
      const camera = scene.__r3f?.root?.getState?.().camera;
      if (!camera || !canvas) continue;
      camera.updateMatrixWorld();
      let monde: V3;
      if ('nom' in c) {
        let trouve: O3 | null = null as O3 | null;
        scene.traverse((o) => {
          if (o.name === c.nom) trouve = o;
        });
        if (!trouve) continue;
        const racine: O3 = trouve;
        racine.updateWorldMatrix(true, true);
        const p = racine.getWorldPosition(racine.position.clone());
        monde = p.set(p.x, c.hauteur, p.z);
      } else {
        monde = scene.position.clone().set(c.x, c.y, c.z);
      }
      const p = monde.project(camera);
      const r = canvas.getBoundingClientRect();
      return {
        x: r.left + ((p.x + 1) / 2) * r.width,
        y: r.top + ((1 - p.y) / 2) * r.height,
      };
    }
    return null;
  }, cible);
}

/** Position dans le monde (x, z) de l'objet de la scène nommé `nom`. */
async function positionMonde(page: Page, nom: string) {
  return page.evaluate((n) => {
    const scenes = (window as unknown as { __e2eScenes: S3[] }).__e2eScenes;
    for (const scene of scenes) {
      let trouve: O3 | null = null as O3 | null;
      scene.traverse((o) => {
        if (o.name === n) trouve = o;
      });
      if (!trouve) continue;
      const racine: O3 = trouve;
      racine.updateWorldMatrix(true, true);
      const p = racine.getWorldPosition(racine.position.clone());
      return { x: p.x, z: p.z };
    }
    return null;
  }, nom);
}

const positionCamera = (page: Page) =>
  page.evaluate(() => {
    const scenes = (window as unknown as { __e2eScenes: S3[] }).__e2eScenes;
    for (const s of scenes) {
      const c = s.__r3f?.root?.getState?.().camera;
      if (c) return { x: c.position.x, y: c.position.y, z: c.position.z };
    }
    return null;
  });

/** Centre de la case (i, j) du sol, à l'écran. */
const caseEcran = (page: Page, i: number, j: number) =>
  surEcran(page, { x: i - 3.5, y: 0, z: j - 3.5 });

/** Attend que la cible ne bouge plus à l'écran (la caméra glisse un instant au départ). */
async function attendreStable(page: Page, cible: Cible) {
  let avant = await surEcran(page, cible);
  await expect
    .poll(
      async () => {
        await page.waitForTimeout(250);
        const apres = await surEcran(page, cible);
        const stable =
          !!avant && !!apres && Math.abs(avant.x - apres.x) < 1 && Math.abs(avant.y - apres.y) < 1;
        avant = apres;
        return stable;
      },
      { message: 'la scène est arrêtée', timeout: 15_000 },
    )
    .toBe(true);
}

interface Point {
  x: number;
  y: number;
}

/**
 * Appui long (650 ms) sur `depart`, puis ~15 touchMove espacés de 30 ms vers `arrivee`, puis
 * touchEnd. `attente` = 0 : un glissé tout de suite (pas d'appui long, la caméra doit tourner).
 */
async function glisser(
  page: Page,
  cdp: CDPSession,
  depart: Point,
  arrivee: Point,
  attente = APPUI_LONG_MS,
) {
  const toucher = (type: string, p?: Point) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [],
    });
  await toucher('touchStart', depart);
  if (attente) await page.waitForTimeout(attente);
  const pas = 15;
  for (let k = 1; k <= pas; k++) {
    await toucher('touchMove', {
      x: depart.x + ((arrivee.x - depart.x) * k) / pas,
      y: depart.y + ((arrivee.y - depart.y) * k) / pas,
    });
    await page.waitForTimeout(30);
  }
  await toucher('touchEnd');
}

/** Glisse l'objet `objet` (groupe 3D `objet-<id>`) vers le centre de la case (i, j). */
async function deplacerAuDoigt(page: Page, cdp: CDPSession, objet: string, i: number, j: number) {
  const cible = { nom: `objet-${objet}`, hauteur: 0.15 };
  await attendreStable(page, cible);
  const depart = await surEcran(page, cible);
  const arrivee = await caseEcran(page, i, j);
  expect(depart, `l'objet ${objet} est dans la scène`).not.toBeNull();
  expect(arrivee).not.toBeNull();
  const vue = page.viewportSize()!;
  for (const p of [depart!, arrivee!]) {
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(vue.width);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(vue.height);
  }
  await glisser(page, cdp, depart!, arrivee!);
}

async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}

/* ---------------------------------------------------------------------- parcours */

test.describe('Placement libre des objets', () => {
  test('geste tactile : la gamelle glissée en (6,5) est posée, sauvegardée, et reste après rechargement', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    const cdp = await page.context().newCDPSession(page);
    await expect.poll(async () => (await disposition(page))?.gamelle).toMatchObject({ i: 5, j: 2 });
    await attendreStable(page, { nom: 'objet-gamelle', hauteur: 0.15 });
    const camAvant = await positionCamera(page);

    await deplacerAuDoigt(page, cdp, 'gamelle', 6, 5);

    // Posée : la barre Tourner / OK est là, à la case visée, valide.
    await expect(barre(page)).toBeVisible();
    await expect(barre(page)).toHaveAttribute('data-objet', 'gamelle');
    await expect(barre(page)).toHaveAttribute('data-i', '6');
    await expect(barre(page)).toHaveAttribute('data-j', '5');
    await expect(barre(page)).toHaveAttribute('data-valide', 'true');
    await expect(page.getByTestId('placement-tourner')).toBeVisible();
    await expect(page.getByTestId('placement-ok')).toBeVisible();
    await expect
      .poll(async () => (await disposition(page)).gamelle)
      .toEqual({
        i: 6,
        j: 5,
        rotation: 0,
      });
    // La caméra n'a pas bougé pendant le glissé (OrbitControls coupés).
    const camApres = await positionCamera(page);
    expect(
      Math.hypot(camApres!.x - camAvant!.x, camApres!.y - camAvant!.y, camApres!.z - camAvant!.z),
    ).toBeLessThan(0.01);
    // Le modèle 3D est bien sur la case (6,5) : centre x = 2,5, z = 1,5.
    await expect
      .poll(async () => (await positionMonde(page, 'objet-gamelle'))?.x ?? 99)
      .toBeCloseTo(2.5, 0);
    expect((await positionMonde(page, 'objet-gamelle'))!.z).toBeCloseTo(1.5, 0);

    await page.getByTestId('placement-ok').click();
    await expect(barre(page)).toHaveCount(0);
    await expect(mode(page)).not.toHaveAttribute('data-deplacement', /.+/);

    await page.reload();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
    expect((await disposition(page)).gamelle).toEqual({ i: 6, j: 5, rotation: 0 });
    await attendreStable(page, { nom: 'objet-gamelle', hauteur: 0.15 });
    expect((await positionMonde(page, 'objet-gamelle'))!.x).toBeCloseTo(2.5, 0);
    expect((await positionMonde(page, 'objet-gamelle'))!.z).toBeCloseTo(1.5, 0);
    expect((await lireSauvegarde(page)).version).toBe(6);
    expect(erreurs).toEqual([]);
  });

  test('pendant le glissé : data-deplacement suit l’objet, la case et sa validité', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    const cdp = await page.context().newCDPSession(page);
    const cible = { nom: 'objet-gamelle', hauteur: 0.15 };
    await attendreStable(page, cible);
    const depart = (await surEcran(page, cible))!;
    const arrivee = (await caseEcran(page, 6, 5))!;
    const toucher = (type: string, p?: Point) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [],
      });
    await toucher('touchStart', depart);
    await page.waitForTimeout(APPUI_LONG_MS);
    await expect(mode(page)).toHaveAttribute('data-deplacement', /^gamelle /);
    await toucher('touchMove', arrivee);
    await expect(mode(page)).toHaveAttribute('data-deplacement', 'gamelle 6,5 0 valide');
    // Sur la cabane (case 1,1) : refusé, en rouge, pas encore lâché.
    const cabane = (await caseEcran(page, 1, 1))!;
    await toucher('touchMove', cabane);
    await expect(mode(page)).toHaveAttribute('data-deplacement', /^gamelle 1,1 0 refuse$/);
    await toucher('touchEnd');
    // Lâchée sur la cabane : elle revient en (5,2), rien n'est sauvegardé ailleurs.
    expect((await disposition(page)).gamelle).toMatchObject({ i: 5, j: 2 });
    await expect(mode(page)).not.toHaveAttribute('data-deplacement', /.+/);
  });

  test('Tourner : la rotation passe à 1 et elle est sauvegardée', async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await appuyer(page.getByTestId('deplacer-gamelle'));
    await expect(barre(page)).toHaveAttribute('data-rotation', '0');
    await page.getByTestId('placement-tourner').click();
    await expect(barre(page)).toHaveAttribute('data-rotation', '1');
    await expect(mode(page)).toHaveAttribute('data-deplacement', 'gamelle 5,2 1 valide');
    await expect
      .poll(async () => (await disposition(page)).gamelle)
      .toEqual({
        i: 5,
        j: 2,
        rotation: 1,
      });
    await page.getByTestId('placement-ok').click();
    await expect(barre(page)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
    expect((await disposition(page)).gamelle.rotation).toBe(1);
    expect(erreurs).toEqual([]);
  });

  test('refus : le foin lâché sur (5,1), devant le bol du biberon, revient en (6,2) avec le message « bloque »', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    const cdp = await page.context().newCDPSession(page);
    await expect.poll(async () => (await disposition(page))?.foin).toMatchObject({ i: 6, j: 2 });
    await deplacerAuDoigt(page, cdp, 'foin', 5, 1);
    await expect(reaction(page)).toContainText('Les cochons ne pourraient plus y accéder !');
    // Le message est en haut de l'écran.
    const b = await reaction(page).boundingBox();
    expect(b!.y + b!.height).toBeLessThan(page.viewportSize()!.height / 2);
    // Le foin est revenu en (6,2) : sauvegarde, 3D, et aucune barre de placement.
    expect((await disposition(page)).foin).toEqual({ i: 6, j: 2, rotation: 0 });
    await expect(mode(page)).not.toHaveAttribute('data-deplacement', /.+/);
    await expect(barre(page)).toHaveCount(0);
    await expect
      .poll(async () => (await positionMonde(page, 'objet-foin'))?.x ?? 99, { timeout: 5000 })
      .toBeCloseTo(2.5, 0);
    expect((await positionMonde(page, 'objet-foin'))!.z).toBeCloseTo(-1.5, 0);
  });

  test('un toucher court sur le biberon ouvre toujours la carte d’achat de l’abreuvoir', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    const cible = { nom: 'objet-biberon', hauteur: 0.3 };
    await attendreStable(page, cible);
    const p = (await surEcran(page, cible))!;
    await page.touchscreen.tap(p.x, p.y);
    const carte = carteDe(page, 'Abreuvoir');
    await expect(carte).toBeVisible();
    // Un toucher court ne soulève rien.
    await expect(mode(page)).not.toHaveAttribute('data-deplacement', /.+/);
    await expect(barre(page)).toHaveCount(0);
    await carte.getByRole('button', { name: 'Plus tard' }).click();
    await expect(carte).toHaveCount(0);
    expect((await disposition(page)).biberon).toEqual({ i: 5, j: 0, rotation: 0 });
    expect(erreurs).toEqual([]);
  });

  test('le nid, Piquou et la boîte se déplacent aussi (clavier) et restent après rechargement', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await expect
      .poll(async () => (await disposition(page))?.nid)
      .toEqual({ i: 4, j: 3, rotation: 0 });
    // Le nid descend d'une case, la boîte remonte d'une case ; Piquou descend aussi (en haut, la
    // case est prise par le petit pot offert).
    for (const [objet, touche] of [
      ['nid', 'ArrowDown'],
      ['piquou', 'ArrowDown'],
      ['boite', 'ArrowUp'],
    ] as const) {
      await appuyer(page.getByTestId(`deplacer-${objet}`));
      await expect(barre(page)).toHaveAttribute('data-objet', objet);
      await page.keyboard.press(touche);
      await expect(barre(page)).toHaveAttribute('data-valide', 'true');
      await page.getByTestId('placement-ok').click();
      await expect(barre(page)).toHaveCount(0);
    }
    const attendu = {
      nid: { i: 4, j: 4, rotation: 0 },
      piquou: { i: 2, j: 7, rotation: 0 },
      boite: { i: 7, j: 4, rotation: 0 },
    };
    await expect.poll(async () => (await disposition(page)) ?? {}).toMatchObject(attendu);
    await page.reload();
    await expect.poll(async () => (await disposition(page)) ?? {}).toMatchObject(attendu);
    expect(erreurs).toEqual([]);
  });

  test('la cabane se déplace au doigt (porte et chemin suivent), puis tourne au clavier', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    const cdp = await page.context().newCDPSession(page);
    await expect
      .poll(async () => (await disposition(page))?.cabane)
      .toEqual({ i: 0, j: 0, rotation: 0 });

    // Cabane de base 2 × 2 (maison en modules) : tenue par sa case de coin, posée en (2, 1).
    await deplacerAuDoigt(page, cdp, 'cabane', 2, 1);
    await expect(barre(page)).toHaveAttribute('data-objet', 'cabane');
    await expect(barre(page)).toHaveAttribute('data-i', '2');
    await expect(barre(page)).toHaveAttribute('data-j', '1');
    await expect(barre(page)).toHaveAttribute('data-valide', 'true');
    await page.getByTestId('placement-ok').click();
    await expect(barre(page)).toHaveCount(0);
    await expect
      .poll(async () => (await disposition(page)).cabane)
      .toEqual({ i: 2, j: 1, rotation: 0 });

    // Au clavier : Tourner donne une rotation acceptée (la porte garde un accès au portillon).
    await appuyer(page.getByTestId('deplacer-cabane'));
    await expect(barre(page)).toHaveAttribute('data-objet', 'cabane');
    await page.getByTestId('placement-tourner').click();
    await expect(barre(page)).not.toHaveAttribute('data-rotation', '0');
    await expect(barre(page)).toHaveAttribute('data-valide', 'true');
    await page.getByTestId('placement-ok').click();
    await expect.poll(async () => (await disposition(page)).cabane.rotation).not.toBe(0);
    await page.reload();
    await expect.poll(async () => (await disposition(page))?.cabane?.rotation).not.toBe(0);
    expect(erreurs).toEqual([]);
  });

  test('@fumee clavier : jeton « Déplacer le biberon », flèche, Échap remet la pose d’avant', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await expect
      .poll(async () => (await disposition(page))?.biberon)
      .toEqual({
        i: 5,
        j: 0,
        rotation: 0,
      });
    await appuyer(page.getByTestId('deplacer-biberon'));
    await expect(barre(page)).toHaveAttribute('data-objet', 'biberon');
    await expect(barre(page)).toHaveAttribute('data-i', '5');
    await page.keyboard.press('ArrowRight');
    await expect(barre(page)).toHaveAttribute('data-i', '6');
    await expect(barre(page)).toHaveAttribute('data-j', '0');
    await expect.poll(async () => (await disposition(page)).biberon.i).toBe(6);
    await page.keyboard.press('Escape');
    await expect(barre(page)).toHaveCount(0);
    await expect
      .poll(async () => (await disposition(page)).biberon)
      .toEqual({
        i: 5,
        j: 0,
        rotation: 0,
      });
    expect(erreurs).toEqual([]);
  });

  test('ancienne sauvegarde v5 (sans disposition) : objets aux cases de départ, v6 ensuite', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    const v5 = fermeV5();
    expect('disposition' in v5).toBe(false);
    await ouvrir(page, v5);
    // Le jeu s'ouvre, les objets sont aux cases de départ (barre du clavier = lecture de la pose).
    for (const [objet, i, j] of [
      ['foin', 6, 2],
      ['gamelle', 5, 2],
      ['biberon', 5, 0],
    ] as const) {
      await appuyer(page.getByTestId(`deplacer-${objet}`));
      await expect(barre(page)).toHaveAttribute('data-objet', objet);
      await expect(barre(page)).toHaveAttribute('data-i', String(i));
      await expect(barre(page)).toHaveAttribute('data-j', String(j));
      await expect(barre(page)).toHaveAttribute('data-rotation', '0');
      await page.keyboard.press('Escape');
      await expect(barre(page)).toHaveCount(0);
    }
    // Une action (un quart de tour) force une sauvegarde : version 6 avec disposition complète.
    await appuyer(page.getByTestId('deplacer-foin'));
    await page.getByTestId('placement-tourner').click();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await lireSauvegarde(page)).version).toBe(6);
    // Les constructions J6 pas encore achetées ont aussi leur case de départ (non vérifiée ici).
    expect(await disposition(page)).toMatchObject({
      foin: { i: 6, j: 2, rotation: 0 },
      gamelle: { i: 5, j: 2, rotation: 0 },
      biberon: { i: 5, j: 0, rotation: 0 },
      // Les objets pas encore achetés ont déjà leur case (celle qu'ils prendront à l'achat).
      mangeoire: { i: 5, j: 2, rotation: 0 },
      abreuvoir: { i: 5, j: 0, rotation: 0 },
      // Toujours présents : le nid, Piquou et la boîte aux lettres, à leur place de départ.
      nid: { i: 4, j: 3, rotation: 0 },
      piquou: { i: 2, j: 6, rotation: 0 },
      boite: { i: 7, j: 5, rotation: 0 },
      // La cabane aussi (étape B), collée au coin du fond à gauche, porte vers la caméra.
      cabane: { i: 0, j: 0, rotation: 0 },
    });
    expect(erreurs).toEqual([]);
  });

  test('ancienne sauvegarde v5 avec la mangeoire achetée : elle prend la place du foin et de la gamelle', async ({
    page,
  }) => {
    await ouvrir(page, fermeV5(['mangeoire']));
    await expect(page.getByTestId('deplacer-foin')).toHaveCount(0);
    await expect(page.getByTestId('deplacer-gamelle')).toHaveCount(0);
    // La mangeoire se vend ou se range : son jeton ouvre d'abord ses boutons, puis Bouger.
    await appuyer(page.getByTestId('deplacer-mangeoire'));
    await page.getByTestId('anneau-objet').getByRole('button', { name: 'Bouger' }).click();
    await expect(barre(page)).toHaveAttribute('data-i', '5');
    await expect(barre(page)).toHaveAttribute('data-j', '2');
  });

  test('ferme agrandie (cabane à étage, 12 × 12) : la gamelle glissée sur l’anneau en (7,−2) est posée et sauvegardée', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, fermeV5(['cabane', 'cabaneEtage']));
    const cdp = await page.context().newCDPSession(page);
    await expect.poll(async () => (await disposition(page))?.gamelle).toMatchObject({ i: 5, j: 2 });

    // Case de l'anneau ajouté (j négatif) : hors de la grille 8 × 8 de départ.
    await deplacerAuDoigt(page, cdp, 'gamelle', 7, -2);

    await expect(reaction(page)).not.toContainText('Pas de place ici !');
    await expect(barre(page)).toHaveAttribute('data-objet', 'gamelle');
    await expect(barre(page)).toHaveAttribute('data-i', '7');
    await expect(barre(page)).toHaveAttribute('data-j', '-2');
    await expect(barre(page)).toHaveAttribute('data-valide', 'true');
    await expect
      .poll(async () => (await disposition(page)).gamelle)
      .toEqual({ i: 7, j: -2, rotation: 0 });
    // Le modèle 3D est sur la case (7,−2) : centre x = 3,5, z = −5,5.
    await expect
      .poll(async () => (await positionMonde(page, 'objet-gamelle'))?.x ?? 99)
      .toBeCloseTo(3.5, 0);
    expect((await positionMonde(page, 'objet-gamelle'))!.z).toBeCloseTo(-5.5, 0);

    // Au clavier, la flèche du haut reste dans la ferme 12 : (7,−2) est le bord, rien ne bouge.
    await page.keyboard.press('ArrowUp');
    await expect(barre(page)).toHaveAttribute('data-j', '-2');
    await page.getByTestId('placement-ok').click();
    await expect(barre(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
    expect((await disposition(page)).gamelle).toEqual({ i: 7, j: -2, rotation: 0 });
    expect(erreurs).toEqual([]);
  });
});

/* ------------------------------------------------- appui long : Bouger, Vendre, Ranger, réserve */

/**
 * Décision de Fabio du 19 décembre 2026 (rendu OBJ-A-anneau) : un toucher court sur un jouet ou une
 * plante n'ouvre plus de menu ; l'appui long le soulève et montre ses boutons au-dessus de lui.
 * `CAPTURES` (dossier) : les captures de la fiche de relais y sont écrites.
 */
test.describe('Appui long : Bouger, Vendre, Ranger et réserve', () => {
  const anneau = (page: Page) => page.getByTestId('anneau-objet');
  const boutonAnneau = (page: Page, nom: string | RegExp) =>
    anneau(page).getByRole('button', { name: nom });
  const pieces = async (page: Page) => (await lireSauvegarde(page))?.pieces as number;
  const capture = async (page: Page, nom: string) => {
    const dossier = process.env.CAPTURES;
    if (!dossier) return;
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dossier}/${test.info().project.name}-${nom}.png` });
  };
  /** Ferme v5 de niveau 5 avec le tunnel et les jouets achetés (posés à leur case de départ). */
  const ferme = () => ({ ...fermeV5(['tunnel', 'jouets']), xp: 420, pieces: 40 });

  /**
   * Appui long (650 ms) sans bouger sur l'objet, puis le doigt se lève. Une petite plante (dessinée
   * en lot, sans groupe à elle au repos) se prend par sa case.
   */
  async function appuiLong(page: Page, cdp: CDPSession, objet: string) {
    const plante = /^(fleur|buisson|champignons)/.test(objet);
    const d = plante ? (await disposition(page))[objet] : null;
    const cible = d
      ? { x: d.i - 3.5, y: 0, z: d.j - 3.5 }
      : { nom: `objet-${objet}`, hauteur: 0.15 };
    await attendreStable(page, cible);
    const p = (await surEcran(page, cible))!;
    const toucher = (type: string, q?: Point) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: q ? [{ x: q.x, y: q.y, id: 1 }] : [],
      });
    await toucher('touchStart', p);
    await page.waitForTimeout(APPUI_LONG_MS);
    await toucher('touchEnd');
  }

  test('tunnel : toucher court sans menu ; appui long → 3 boutons ; Vendre (Sûr ?) → « Vendu ! +30 »', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme());
    const cdp = await page.context().newCDPSession(page);
    const cible = { nom: 'objet-tunnel', hauteur: 0.15 };
    await attendreStable(page, cible);

    // Toucher court : aucun menu, aucune carte.
    const p = (await surEcran(page, cible))!;
    await page.touchscreen.tap(p.x, p.y);
    await page.waitForTimeout(400);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(anneau(page)).toHaveCount(0);

    // Appui long, doigt levé sur place : l'objet reste soulevé, ses 3 boutons au-dessus.
    await appuiLong(page, cdp, 'tunnel');
    await expect(anneau(page)).toBeVisible();
    await expect(anneau(page)).toHaveAttribute('data-objet', 'tunnel');
    await expect(anneau(page).getByRole('button')).toHaveCount(3);
    await expect(boutonAnneau(page, 'Bouger')).toBeVisible();
    await expect(boutonAnneau(page, '+30 Vendre')).toBeVisible();
    await expect(boutonAnneau(page, 'Ranger')).toBeVisible();
    await expect(mode(page)).toHaveClass(/concentration/);
    // Boutons entiers dans l'écran, au-dessus du tunnel.
    const vue = page.viewportSize()!;
    for (const b of await anneau(page).getByRole('button').all()) {
      const r = (await b.boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(vue.width);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.width).toBeGreaterThanOrEqual(48);
    }
    const haut = (await surEcran(page, { nom: 'objet-tunnel', hauteur: 0.5 }))!;
    const boite = (await anneau(page).boundingBox())!;
    expect(boite.y + boite.height).toBeLessThanOrEqual(haut.y + 4);
    await capture(page, 'anneau-tunnel');

    // Vendre : un premier toucher demande « Sûr ? », le second vend.
    await boutonAnneau(page, '+30 Vendre').click();
    await expect(boutonAnneau(page, '+30 Sûr ?')).toBeVisible();
    expect(await pieces(page)).toBe(40);
    await boutonAnneau(page, '+30 Sûr ?').click();
    await expect(anneau(page)).toHaveCount(0);
    await expect(reaction(page)).toHaveText('Vendu ! +30');
    await expect.poll(() => pieces(page)).toBe(70);
    expect((await lireSauvegarde(page)).achats).not.toContain('tunnel');
    await capture(page, 'vendu');
    expect(erreurs).toEqual([]);
  });

  test('appui long puis glisser sans lever : le tunnel bouge directement, comme avant', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page, ferme());
    const cdp = await page.context().newCDPSession(page);
    const avant = (await disposition(page)).tunnel;
    const i = avant.i >= 4 ? avant.i - 2 : avant.i + 2;
    await deplacerAuDoigt(page, cdp, 'tunnel', i, avant.j);
    await expect(anneau(page)).toHaveCount(0);
    await expect(barre(page)).toHaveAttribute('data-objet', 'tunnel');
    await expect.poll(async () => (await disposition(page)).tunnel.i).toBe(i);
  });

  test('Échap ou toucher ailleurs : l’objet se repose, les boutons partent', async ({ page }) => {
    test.slow();
    await ouvrir(page, ferme());
    const cdp = await page.context().newCDPSession(page);
    await appuiLong(page, cdp, 'jouets');
    await expect(anneau(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(anneau(page)).toHaveCount(0);
    await appuiLong(page, cdp, 'jouets');
    await expect(anneau(page)).toBeVisible();
    const vue = page.viewportSize()!;
    await page.touchscreen.tap(vue.width / 2, vue.height - 120);
    await expect(anneau(page)).toHaveCount(0);
    await expect(mode(page)).not.toHaveClass(/concentration/);
    expect((await lireSauvegarde(page)).achats).toEqual(['tunnel', 'jouets']);
  });

  test('plante : Bouger et Ranger seulement ; Ranger puis réserve à 2 objets, Sortir les repose', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme());
    const cdp = await page.context().newCDPSession(page);

    // Une petite plante : pas de « Vendre ».
    await appuiLong(page, cdp, 'fleur1');
    await expect(anneau(page)).toHaveAttribute('data-objet', 'fleur1');
    await expect(anneau(page).getByRole('button')).toHaveCount(2);
    await expect(boutonAnneau(page, 'Bouger')).toBeVisible();
    await expect(boutonAnneau(page, 'Ranger')).toBeVisible();
    await capture(page, 'anneau-plante');
    await boutonAnneau(page, 'Ranger').click();
    await expect(reaction(page)).toHaveText('Rangé dans la réserve.');
    await expect.poll(async () => (await lireSauvegarde(page)).reserve).toEqual(['fleur1']);

    // Le tunnel aussi (au clavier : son jeton ouvre ses boutons, focus sur le premier).
    await appuyer(page.getByTestId('deplacer-tunnel'));
    await expect(boutonAnneau(page, 'Bouger')).toBeFocused();
    await boutonAnneau(page, 'Ranger').click();
    await expect
      .poll(async () => (await lireSauvegarde(page)).reserve)
      .toEqual(['fleur1', 'tunnel']);

    // « + » → Construire : la réserve, en haut, avec ses 2 objets.
    await page.getByRole('button', { name: 'Plus d’actions' }).click();
    await page.getByRole('button', { name: 'Construire', exact: true }).click();
    const reserve = page.getByTestId('reserve');
    await expect(reserve).toBeVisible();
    await expect(reserve.getByRole('listitem')).toHaveCount(2);
    await capture(page, 'reserve');

    // Sortir le tunnel : retour dans la ferme, à ajuster comme après un achat.
    await page.getByTestId('sortir-tunnel').click();
    await expect(page.getByRole('dialog', { name: 'Construire' })).toHaveCount(0);
    await expect(barre(page)).toHaveAttribute('data-objet', 'tunnel');
    await expect.poll(async () => (await lireSauvegarde(page)).reserve).toEqual(['fleur1']);
    // Le doigt reprend le tunnel : le fantôme suit, case verte ou rouge (capture en plein glissé).
    const cible = { nom: 'objet-tunnel', hauteur: 0.15 };
    await attendreStable(page, cible);
    const depart = (await surEcran(page, cible))!;
    const d = (await disposition(page)).tunnel;
    const arrivee = (await caseEcran(page, d.i >= 4 ? d.i - 2 : d.i + 2, d.j))!;
    const toucher = (type: string, q?: Point) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: q ? [{ x: q.x, y: q.y, id: 1 }] : [],
      });
    await toucher('touchStart', depart);
    for (let k = 1; k <= 10; k++) {
      await toucher('touchMove', {
        x: depart.x + ((arrivee.x - depart.x) * k) / 10,
        y: depart.y + ((arrivee.y - depart.y) * k) / 10,
      });
      await page.waitForTimeout(30);
    }
    await capture(page, 'sortie-fantome');
    await toucher('touchEnd');
    await page.getByTestId('placement-ok').click();
    await expect(barre(page)).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('anneau ouvert : aucune violation axe grave', async ({ page }) => {
    test.slow();
    await ouvrir(page, ferme());
    const cdp = await page.context().newCDPSession(page);
    await appuiLong(page, cdp, 'tunnel');
    await expect(anneau(page)).toBeVisible();
    const { default: AxeBuilder } = await import('@axe-core/playwright');
    const graves = (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(graves).toEqual([]);
  });
});
