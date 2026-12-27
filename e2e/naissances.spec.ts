import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Parcours du nid douillet à préparer (contrat J2+) : toucher le nid → « Préparer le nid » →
 * mini-défi (réussi : nid doré ; raté : on rejoue, le nid reste plat ; « Passer » : rien ne change) → le duo trottine au nid et y fait
 * la sieste → naissance surprise → nid défait. Aussi : jamais de duo en famille, nid qui attend
 * (cabane pleine…), carnet (« Secrets du carnet »), migration des sauvegardes v1 et v2, séance
 * « enfant ». Le temps passe avec page.clock ; les fermes particulières sont injectées dans
 * localStorage (`foliii.ferme.v1`, ferme v3).
 *
 * Le nid se touche de trois façons : le bouton caché (clavier, lecteur d'écran), et un VRAI toucher
 * sur la scène 3D (`toucherNid3D` : on projette le nid à l'écran avec la caméra de la scène, puis
 * `touchscreen.tap`), seul moyen d'attraper un bug de zone d'appui ou de superposition.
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
const bilan = (page: Page) => page.getByRole('status', { name: 'Pendant ton absence' });
const completion = async (page: Page) =>
  Number(await page.getByRole('meter', { name: /% du carnet$/ }).getAttribute('aria-valuenow'));
/** Les boutons cachés des cochons d'Inde de la ferme. */
const jetons = (page: Page) =>
  page.getByRole('group', { name: 'Choisis un cochon d’Inde' }).locator('.jeton-bouton');
const nomsDesCochons = async (page: Page) =>
  (await jetons(page).locator('.jeton-nom').allTextContents()).map((n) => n.trim());

/** Le menu en cercle du nid : son nom dit l'état du nid. */
type EtatDuNid = 'Nid douillet tout plat' | 'Nid douillet préparé' | 'Nid douillet doré';
const menuNid = (page: Page, nom?: EtatDuNid) =>
  nom ? page.getByRole('group', { name: nom }) : page.locator('.menu-nid');
const nidClavier = (page: Page) =>
  page.getByRole('button', { name: 'Le nid douillet', exact: true });

/**
 * Trois astuces posées avant le chargement, sans toucher au code du jeu :
 * - la scène 3D annonce ses objets au « crochet » des outils Three.js (`__THREE_DEVTOOLS__`),
 *   ce qui permet de retrouver le nid et la caméra pour viser le nid avec un vrai toucher ;
 * - le tirage du mini-défi : pendant un clic, `Math.random` rend 0,5 (graine qui donne le tri des
 *   légumes, gagnable à coup sûr) ; hors d'un clic, le hasard reste le vrai ;
 * - tout ce que dit Piquou est noté (`__e2ePiquou`, voir `passerLeTempsJusquALAnnonce`).
 */
async function poserLesAstuces(page: Page) {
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
    const dit: string[] = [];
    w.__e2ePiquou = dit;
    new MutationObserver(() => {
      const texte = document.querySelector('[role="status"][aria-label="Le cactus"]')?.textContent;
      if (texte && texte !== dit.at(-1)) dit.push(texte);
    }).observe(document, { subtree: true, childList: true, characterData: true });
    const vrai = Math.random.bind(Math);
    let dansUnClic = false;
    window.addEventListener('click', () => (dansUnClic = true), true);
    window.addEventListener('click', () => (dansUnClic = false), false);
    Math.random = () => (dansUnClic ? 0.5 : vrai());
  });
}

async function ouvrir(page: Page) {
  await poserLesAstuces(page);
  await page.clock.install({ time: DEPART });
  await page.goto('/farm/');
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

/* ------------------------------------------------------------------------- toucher en 3D */

/** Ce que le test lit d'un objet Three.js (sans importer three dans les parcours). */
interface Vecteur3D {
  x: number;
  z: number;
  clone(): Vecteur3D;
  setY(y: number): Vecteur3D;
  project(camera: unknown): { x: number; y: number; z: number };
}
interface Objet3D {
  name: string;
  parent: Objet3D | null;
  position: Vecteur3D;
  userData: Record<string, unknown>;
}
interface Scene3D {
  children: unknown[];
  traverse(f: (o: Objet3D) => void): void;
  __r3f?: {
    root?: {
      getState?: () => {
        camera?: { updateMatrixWorld(): void };
        raycaster?: {
          setFromCamera(p: { x: number; y: number }, camera: unknown): void;
          intersectObjects(o: unknown[], recursive: boolean): { object: Objet3D }[];
        };
      };
    };
  };
}

/**
 * Où le nid est à l'écran (px de la page) et comment il se présente, lu dans la scène 3D.
 * `decalages` (x, z en mètres de la scène, autour du centre) : les points du panier à viser. Pendant
 * la sieste, les deux parents couchés au milieu prennent le toucher (c'est leur menu qui s'ouvre).
 */
async function nidSurEcran(page: Page, decalages: [number, number][] = [[0, 0]]) {
  return page.evaluate((candidats) => {
    const scenes = (window as unknown as { __e2eScenes: Scene3D[] }).__e2eScenes;
    for (const scene of scenes) {
      let nid: Objet3D | null = null as Objet3D | null;
      scene.traverse((o) => {
        if (o.name === 'nid') nid = o;
      });
      const etat = scene.__r3f?.root?.getState?.();
      const camera = etat?.camera;
      const canvas = document.querySelector('canvas');
      if (!nid || !camera || !canvas) continue;
      camera.updateMatrixWorld();
      const r = canvas.getBoundingClientRect();
      // Chaque point visé : le centre du panier (un peu au-dessus du sol), ou un point du bord.
      // On garde le premier où le rayon touche le nid lui-même : un parent qui trottine encore
      // vers le panier, ou couché dedans, prendrait le toucher à sa place.
      let choix: { x: number; y: number; z: number; libre: boolean } | null = null;
      for (const d of candidats) {
        const bas = nid.position.clone().setY(0.25);
        bas.x += d[0];
        bas.z += d[1];
        const point = bas.project(camera);
        let libre = false;
        if (etat?.raycaster) {
          etat.raycaster.setFromCamera({ x: point.x, y: point.y }, camera);
          const premier = etat.raycaster.intersectObjects(scene.children, true)[0]?.object ?? null;
          for (let o = premier; o; o = o.parent) if (o === nid) libre = true;
        }
        if (!choix || (libre && !choix.libre)) choix = { ...point, libre };
        if (libre) break;
      }
      if (!choix) continue;
      return {
        libre: choix.libre,
        x: r.left + ((choix.x + 1) / 2) * r.width,
        y: r.top + ((1 - choix.y) / 2) * r.height,
        apparence: nid.userData.apparence as string,
        devant: choix.z < 1,
      };
    }
    return null;
  }, decalages);
}

/**
 * Fait passer le temps et attend l'annonce que ce saut déclenche ; rend son texte. L'annonce reste
 * 4,5 s, et sur la CI les premières images avec les bébés durent parfois plus longtemps : Piquou
 * était déjà passé à la suite avant la première lecture. On lit donc tout ce qu'il a dit depuis le
 * saut (`__e2ePiquou`), pas seulement ce qu'il dit maintenant.
 */
async function passerLeTempsJusquALAnnonce(page: Page, minutes: number, motif: RegExp) {
  const dit = () =>
    page.evaluate(() => (window as unknown as { __e2ePiquou: string[] }).__e2ePiquou);
  const avant = (await dit()).length;
  let annonce = '';
  await passerLeTemps(page, minutes);
  await expect
    .poll(
      async () => {
        const suite = (await dit()).slice(avant);
        annonce = suite.find((texte) => motif.test(texte)) ?? '';
        if (annonce) return annonce;
        await page.clock.fastForward(1000);
        await page.clock.runFor(50);
        return suite.join(' | ');
      },
      { timeout: 60_000 },
    )
    .toMatch(motif);
  return annonce;
}

/**
 * Piquou parle une annonce après l'autre (4,5 s chacune) : on fait avancer l'horloge jusqu'à voir
 * la bonne. On saute le temps (`fastForward`, minuteries seulement) plutôt que de dessiner chaque
 * image (`runFor`) : en WebGL logiciel sur la CI, une seconde d'images prend plusieurs secondes,
 * et la file d'annonces n'avançait plus assez vite (main cassé, issue #68).
 */
async function attendreAnnonce(page: Page, motif: RegExp) {
  await expect
    .poll(
      async () => {
        const texte = await cactus(page).innerText();
        if (motif.test(texte)) return texte;
        await page.clock.fastForward(1000);
        await page.clock.runFor(50);
        return '';
      },
      { timeout: 60_000 },
    )
    .toMatch(motif);
}

/**
 * Pendant la sieste, attend que les deux parents soient couchés dans le panier (ils trottinent
 * jusqu'au nid image par image) : un parent encore en route devant le panier prendrait le toucher.
 */
async function attendreParentsAuNid(page: Page) {
  await expect
    .poll(
      async () => {
        const loin = await page.evaluate(() => {
          const scenes = (window as unknown as { __e2eScenes: Scene3D[] }).__e2eScenes;
          let nid: Objet3D | null = null as Objet3D | null;
          const parents: Objet3D[] = [];
          for (const scene of scenes)
            scene.traverse((o) => {
              if (o.name === 'nid') nid = o;
              if (o.name === 'cochon-popcorn' || o.name === 'cochon-chocolat') parents.push(o);
            });
          if (!nid || parents.length < 2) return Infinity;
          const n = nid as Objet3D;
          return Math.max(
            ...parents.map((c) =>
              Math.hypot(c.position.x - n.position.x, c.position.z - n.position.z),
            ),
          );
        });
        if (loin < 0.8) return true;
        await page.clock.runFor(500);
        return false;
      },
      { timeout: 60_000 },
    )
    .toBe(true);
}

/**
 * Attend l'état du nid dans la sauvegarde, en faisant avancer l'horloge : le duo trottine vers le
 * nid et la CI est lente, 5 s d'attente sans faire avancer le temps ne suffisent pas toujours.
 */
async function attendreEtatDuNid(page: Page, etat: string) {
  await expect
    .poll(
      async () => {
        await page.clock.runFor(500);
        return (await lireSauvegarde(page)).nid.etat;
      },
      { timeout: 20_000 },
    )
    .toBe(etat);
}

/**
 * Points du bord du panier (x, z autour du centre), côté caméra d'abord : hors des places des
 * parents. Puis le reste du tour : un cochon arrêté devant et la boîte aux lettres, à droite,
 * peuvent cacher tout le côté caméra.
 */
const BORD_DU_NID: [number, number][] = [
  [0.5, 0.5],
  [0.7, 0.2],
  [0.2, 0.7],
  [0.35, 0.6],
  [0.6, 0.35],
  [-0.1, 0.65],
  [0.65, -0.1],
  [-0.35, 0.6],
  [-0.5, 0.5],
  [-0.65, 0.2],
  [-0.5, -0.5],
  [0.5, -0.5],
];

/** Un vrai toucher du doigt sur le nid dans la scène (pas le bouton caché). */
async function toucherNid3D(page: Page, decalages: [number, number][] = [[0, 0], ...BORD_DU_NID]) {
  // Toujours viser un point où le rayon touche le nid lui-même : sur la grande île, le nid est
  // petit à l'écran et Chocolat ou Popcorn, tout près, prendraient le toucher à sa place.
  let cible = await nidSurEcran(page, decalages);
  // La caméra glisse un instant au départ, les parents trottinent vers le nid : on attend que
  // le nid ne bouge plus et que rien ne passe devant le point touché.
  await expect
    .poll(
      async () => {
        const avant = cible;
        cible = await nidSurEcran(page, decalages);
        return (
          !!avant &&
          !!cible &&
          cible.libre &&
          Math.abs(avant.x - cible.x) < 1 &&
          Math.abs(avant.y - cible.y) < 1
        );
      },
      // Les parents trottinent jusqu'au panier à la vitesse de l'image (lent en WebGL logiciel).
      { timeout: 20_000 },
    )
    .toBe(true);
  expect(cible?.devant, 'le nid est devant la caméra').toBe(true);
  const vue = page.viewportSize()!;
  expect(cible!.x, 'le nid est dans l’écran (x)').toBeGreaterThan(0);
  expect(cible!.x).toBeLessThan(vue.width);
  expect(cible!.y, 'le nid est dans l’écran (y)').toBeGreaterThan(0);
  expect(cible!.y).toBeLessThan(vue.height);
  await page.touchscreen.tap(cible!.x, cible!.y);
}

/* ------------------------------------------------------------------------------- mini-défi */

/** Le bac juste pour le légume sur le tapis : carotte à gauche, salade à droite, pourri au centre. */
const bacPour = (nom: string) =>
  nom.includes('pourri') ? 'centre' : nom.includes('carotte') ? 'gauche' : 'droite';

/** Lance la partie de tri (après la démo) : 12 légumes, l'horloge est figée donc le tapis ne bouge pas. */
async function lancerLeTri(page: Page) {
  await expect(defi(page)).toHaveAttribute('data-minidefi', 'tri');
  await bouton(page, 'Jouer').click();
  await expect(defi(page)).toHaveAttribute('data-phase', 'jeu');
  await expect(page.locator('.md-progression li')).toHaveCount(12);
}

/** Joue le tri des légumes sans une erreur (le tirage est forcé par `poserLesAstuces`). */
async function gagnerLeDefi(page: Page) {
  await lancerLeTri(page);
  await gagnerLeTriDejaLance(page);
}

/** Joue les 12 légumes sans erreur quand la partie est déjà lancée (aussi après « Rejouer »). */
async function gagnerLeTriDejaLance(page: Page) {
  for (let i = 0; i < 12; i++) {
    const nom = (await page.locator('.md-tapis').getAttribute('aria-label')) ?? '';
    // Le jeu ignore un 2e appui à moins de 130 ms (anti-rebond) : on laisse passer ce délai.
    await page.clock.runFor(150);
    await page.locator(`.md-bac.${bacPour(nom)}`).click();
    await expect(page.locator('.md-progression li.fait')).toHaveCount(i + 1);
    if (i < 11) await expect(page.locator('.md-tapis')).toHaveAttribute('aria-label', /Légume/);
  }
  await expect(defi(page)).toHaveAttribute('data-phase', 'reussi');
  // Le message de fin reste un instant à l'écran, puis le nid est préparé.
  await page.clock.runFor(2000);
  await expect(defi(page)).toHaveCount(0);
}

/** Tri avec une seule erreur (le premier légume dans le mauvais bac), puis tout le reste juste : raté. */
async function trierAvecUneErreur(page: Page) {
  await lancerLeTri(page);
  for (let i = 0; i < 12; i++) {
    const nom = (await page.locator('.md-tapis').getAttribute('aria-label')) ?? '';
    const juste = bacPour(nom);
    const cote = i === 0 ? (juste === 'centre' ? 'gauche' : 'centre') : juste;
    // Le jeu ignore un 2e appui à moins de 130 ms (anti-rebond) : on laisse passer ce délai.
    await page.clock.runFor(150);
    await page.locator(`.md-bac.${cote}`).click();
    if (i < 11) await expect(page.locator('.md-progression li.fait')).toHaveCount(i + 1);
    if (i < 11) await expect(page.locator('.md-tapis')).toHaveAttribute('aria-label', /Légume/);
  }
  // Raté : plus de sortie automatique, un seul gros « Rejouer » attend l'enfant.
  await expect(defi(page)).toHaveAttribute('data-phase', 'rate');
  await expect(page.locator('.md-fin.rate')).toBeVisible();
  await page.clock.runFor(5000);
  await expect(defi(page)).toBeVisible();
  await expect(bouton(page, 'Rejouer')).toBeVisible();
}

/** Après un raté : « Rejouer » relance le même défi sans démo (tri : 12 légumes, phase jeu). */
async function rejouer(page: Page) {
  await bouton(page, 'Rejouer').click();
  await expect(defi(page)).toHaveAttribute('data-phase', 'jeu');
  await expect(page.locator('.md-progression li')).toHaveCount(12);
  await expect(page.locator('.md-progression li.fait')).toHaveCount(0);
}

/** Ouvre le défi : toucher le nid (bouton caché), puis « Préparer le nid ». */
async function ouvrirLeDefi(page: Page) {
  await appuyer(nidClavier(page));
  await menuNid(page, 'Nid douillet tout plat')
    .getByRole('button', { name: 'Préparer le nid' })
    .click();
  await expect(defi(page)).toBeVisible();
}

/** Toucher le nid, « Préparer le nid », puis réussir le défi : nid doré (seule façon de le préparer). */
async function preparerLeNid(page: Page) {
  await ouvrirLeDefi(page);
  await gagnerLeDefi(page);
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
  dernierCalinLe?: number;
  pauseJusquA?: number;
  satiete?: number;
  hydratation?: number;
  bonheur?: number;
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
/** Un adulte venu d'ailleurs (sans parents à la ferme) : sans lien de famille avec les autres. */
const PISTACHE: CochonInjecte = {
  id: 'pistache-v',
  nom: 'Pistache',
  type: 'americain',
  sexe: 'male',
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

type NidInjecte =
  | { etat: 'vide' }
  | { etat: 'prepare'; bonusMiniDefi: boolean; graine: number }
  | {
      etat: 'occupe';
      parents: [string, string];
      debut: number;
      finPrevue: number;
      bonusMiniDefi: boolean;
      tresContents: boolean;
      graine: number;
    };

/** Une ferme v3 à la date de départ ; `nid` (plat par défaut) et le carnet peuvent être précisés. */
function fermeV3(
  cochons: CochonInjecte[],
  extra: { nid?: NidInjecte; types?: Record<string, number>; prochainId?: number } = {},
) {
  return {
    version: 3,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: cochons.map(cochonInjecte),
    carnet: { types: extra.types ?? { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: extra.nid ?? { etat: 'vide' },
    prochainId: extra.prochainId ?? 1,
  };
}

/** Une ancienne ferme v2 (nid absent = `null`), pour la migration. */
function fermeV2(
  cochons: CochonInjecte[],
  extra: { nid?: unknown; types?: Record<string, number>; prochainId?: number } = {},
) {
  return { ...fermeV3(cochons, extra), version: 2, nid: extra.nid ?? null };
}

/** Un nid préparé qu'un duo (Pistache et Chocolat, câlinés hier) peut occuper tout de suite. */
const NID_PRET: NidInjecte = { etat: 'prepare', bonusMiniDefi: false, graine: 4242 };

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

/** Mots qui ne doivent jamais apparaître à l'écran (contrat du nid). */
const MOTS_INTERDITS = /couple|sexe|partenaire|recette|💞/i;

/* --------------------------------------------------------------------------------- parcours */

test.describe('Le nid douillet à préparer', () => {
  test('un bébé naît après la sieste au nid et sa page se débloque dans le carnet', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
    // Pas de bouton « Bébés » : le menu d'un cochon a six soins.
    await choisir(page, 'Popcorn');
    await expect(bouton(page, 'Bébés')).toHaveCount(0);
    await expect(menu(page, 'Popcorn').locator(':scope > .bouton-rond')).toHaveCount(6);
    // Aucune naissance sans nid préparé : le temps passe, personne ne naît.
    await passerLeTemps(page, 30);
    expect(await nomsDesCochons(page)).toHaveLength(2);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });

    // Préparer le nid (mini-défi réussi : le nid est doré).
    await preparerLeNid(page);
    await expect(reaction(page)).toContainText('Nid doré');
    // Le duo vient faire la sieste : barre de progression sur le nid, sauvegarde « occupe ».
    await passerLeTemps(page, 0.2);
    await attendreEtatDuNid(page, 'occupe');
    const nid = (await lireSauvegarde(page)).nid;
    expect([...nid.parents].sort()).toEqual(['chocolat', 'popcorn']);
    expect(nid.finPrevue - nid.debut).toBe(3 * MIN);
    expect(nid.bonusMiniDefi).toBe(true);
    // Sieste : toucher le nid dit de chuchoter, avec le temps restant.
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Chut, sieste au nid/);
    await expect(cactus(page)).toContainText(/Bébés dans [123] min|moins d’une minute/);
    // Pendant la sieste, le nid n'a plus de menu (rien à défaire), et la fiche le dit.
    await expect(menuNid(page)).toHaveCount(0);
    await choisir(page, 'Popcorn');
    await expect(menu(page, 'Popcorn')).toContainText('Au nid douillet');

    // La naissance : Piquou annonce la surprise, les bébés sont dans la ferme.
    const annonce = await passerLeTempsJusquALAnnonce(page, 4, /Surprise dans le nid/);
    expect(annonce).toContain('🍼');
    const apres = await nomsDesCochons(page);
    expect(apres.length).toBeGreaterThan(2);
    expect(apres.length).toBeLessThanOrEqual(5);
    expect(apres.slice(0, 2)).toEqual(['Popcorn', 'Chocolat']);
    // Le nid est défait : il faut le repréparer pour une autre portée.
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    await passerLeTemps(page, 60);
    expect(await nomsDesCochons(page)).toHaveLength(apres.length);

    // Le carnet a une nouvelle page, annoncée par « Nouveau ! ». La fiche de Popcorn est encore
    // ouverte (mode concentration : coins effacés) : Échap la referme d'abord.
    await page.keyboard.press('Escape');
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await expect(carnet(page)).toBeVisible();
    expect(await completion(page)).toBeGreaterThan(0);
    const pagesObtenues = carnet(page).locator('[data-page]:not(.cachee)');
    expect(await pagesObtenues.count()).toBeGreaterThan(2);
    await expect(carnet(page).getByText('Nouveau !').first()).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('le menu du nid plat ne propose que « Préparer le nid », le vrai toucher le referme', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await expect(nidClavier(page)).toHaveAttribute('aria-expanded', 'true');
    const m = menuNid(page, 'Nid douillet tout plat');
    await expect(m).toBeVisible();
    await expect(m.getByRole('button', { name: 'Préparer le nid' })).toBeVisible();
    await expect(m.getByRole('button')).toHaveCount(1);
    await expect(cactus(page)).toContainText(/Nid tout plat/);
    // Les cibles du menu font au moins 48 px et restent dans l'écran.
    const vue = page.viewportSize()!;
    await expect
      .poll(async () => {
        const r = await m.getByRole('button', { name: 'Préparer le nid' }).boundingBox();
        return !!r && r.width >= 48 && r.height >= 48 && r.x >= 0 && r.x + r.width <= vue.width;
      })
      .toBe(true);
    // Rappuyer sur le nid referme son menu.
    await appuyer(nidClavier(page));
    await expect(menuNid(page)).toHaveCount(0);
    await expect(nidClavier(page)).toHaveAttribute('aria-expanded', 'false');
  });

  test('un VRAI toucher sur le nid dans la scène 3D ouvre son menu, un second le referme', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('plat');

    await toucherNid3D(page);
    const m = menuNid(page, 'Nid douillet tout plat');
    await expect(m).toBeVisible();
    await expect(m.getByRole('button', { name: 'Préparer le nid' })).toBeVisible();
    await expect(cactus(page)).toContainText(/Nid tout plat/);
    // Aucun cochon n'a été choisi par erreur, la cabane n'a pas été nettoyée.
    await expect(menus(page)).toHaveCount(0);
    // Le menu s'ouvre autour de l'endroit touché : le bouton est tout près du nid.
    const cible = (await nidSurEcran(page))!;
    const b = (await m.getByRole('button', { name: 'Préparer le nid' }).boundingBox())!;
    expect(Math.hypot(b.x + b.width / 2 - cible.x, b.y + b.height / 2 - cible.y)).toBeLessThan(200);

    // Second toucher : le menu se referme.
    await toucherNid3D(page);
    await expect(menuNid(page)).toHaveCount(0);

    // Le vrai toucher mène jusqu'au bout : préparer, puis sieste, puis toucher la sieste.
    await toucherNid3D(page);
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await expect(defi(page)).toBeVisible();
    await gagnerLeDefi(page);
    await passerLeTemps(page, 0.2);
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('occupe');
    await attendreParentsAuNid(page);
    // Les deux parents dorment au milieu du panier et prennent le toucher : on vise le bord
    // du panier côté caméra, loin de leurs places (le toucher d'un parent ouvre son menu).
    await toucherNid3D(page, BORD_DU_NID);
    await attendreAnnonce(page, /Chut, sieste au nid/);
    await expect(menuNid(page)).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('mini-défi réussi : nid doré, bonus gardé jusqu’à la naissance', async ({ page }) => {
    test.slow();
    await injecter(page, fermeV3([POPCORN, CHOCOLAT], { nid: { etat: 'vide' } }));
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await gagnerLeDefi(page);
    await expect(reaction(page)).toContainText('Nid doré');
    await passerLeTemps(page, 0.2);
    await attendreEtatDuNid(page, 'occupe');
    expect((await lireSauvegarde(page)).nid.bonusMiniDefi).toBe(true);
    // La naissance a bien lieu avec le nid doré.
    await passerLeTempsJusquALAnnonce(page, 4, /Surprise dans le nid/);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });

  test('une erreur au tri : « Rejouer », le nid reste plat ; puis réussite : nid doré et sieste', async ({
    page,
  }) => {
    test.slow();
    await injecter(page, fermeV3([POPCORN, CHOCOLAT], { nid: { etat: 'vide' } }));
    await ouvrir(page);
    await ouvrirLeDefi(page);
    await trierAvecUneErreur(page);
    // Raté : rien ne se passe côté ferme, le nid reste plat.
    await expect(reaction(page)).not.toContainText(/Nid (préparé|doré)/);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('plat');
    // Rejouer : même défi, sans démo ; un deuxième raté ne change rien non plus.
    await rejouer(page);
    await gagnerLeTriDejaLance(page);
    await expect(reaction(page)).toContainText('Nid doré');
    await passerLeTemps(page, 0.2);
    await attendreEtatDuNid(page, 'occupe');
    expect((await lireSauvegarde(page)).nid.bonusMiniDefi).toBe(true);
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('occupe');
  });

  test('« Passer » après un échec : le défi se ferme, le nid reste plat, Piquou dit de retenter', async ({
    page,
  }) => {
    test.slow();
    await injecter(page, fermeV3([POPCORN, CHOCOLAT], { nid: { etat: 'vide' } }));
    await ouvrir(page);
    await ouvrirLeDefi(page);
    await trierAvecUneErreur(page);
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    await attendreAnnonce(
      page,
      /Le nid attend que tu réussisses le défi\. Retente quand tu veux !/,
    );
    await passerLeTemps(page, 5);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('plat');
    await expect(menuNid(page)).toHaveCount(0);
    // Le nid se prépare de nouveau : le menu propose encore « Préparer le nid ».
    await appuyer(nidClavier(page));
    await expect(menuNid(page, 'Nid douillet tout plat')).toBeVisible();
  });

  test('« Passer » sans avoir joué : même chose, le nid reste plat', async ({ page }) => {
    await ouvrir(page);
    await ouvrirLeDefi(page);
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    // Piquou parle une annonce après l'autre : celle du toucher sur le nid passe d'abord.
    await attendreAnnonce(page, /Le nid attend que tu réussisses le défi/);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });

  test('un nid préparé qui attend (pas de duo) : Piquou dit pourquoi, on peut le défaire', async ({
    page,
  }) => {
    // Pas de duo possible (Popcorn pas content) : le nid, doré par la réussite, attend.
    await injecter(
      page,
      fermeV3([{ ...POPCORN, satiete: 30, hydratation: 30, bonheur: 30 }, CHOCOLAT], {
        nid: { etat: 'vide' },
      }),
    );
    await ouvrir(page);
    await preparerLeNid(page);
    await expect(reaction(page)).toContainText('Nid doré');
    expect((await lireSauvegarde(page)).nid).toMatchObject({
      etat: 'prepare',
      bonusMiniDefi: true,
    });
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('dore');

    // Toucher le nid : Piquou dit gentiment pourquoi personne ne vient, « Défaire le nid ».
    await appuyer(nidClavier(page));
    await attendreAnnonce(page, /prêt, mais personne ne vient[\s\S]*contents/);
    const m = menuNid(page, 'Nid douillet doré');
    await expect(m).toBeVisible();
    await expect(m.getByRole('button')).toHaveCount(1);
    await m.getByRole('button', { name: 'Défaire le nid' }).click();
    await expect(menuNid(page)).toHaveCount(0);
    await expect(reaction(page)).toContainText('Nid défait');
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('plat');
    // Défait gratuitement : le menu propose de nouveau « Préparer le nid ».
    await appuyer(nidClavier(page));
    await expect(menuNid(page, 'Nid douillet tout plat')).toBeVisible();
  });

  test('un nid doré qui attend se lit « doré » et se défait aussi', async ({ page }) => {
    await injecter(
      page,
      fermeV3([{ ...POPCORN, bonheur: 20, satiete: 20, hydratation: 20 }, CHOCOLAT], {
        nid: { etat: 'prepare', bonusMiniDefi: true, graine: 1 },
      }),
    );
    await ouvrir(page);
    await appuyer(nidClavier(page));
    const m = menuNid(page, 'Nid douillet doré');
    await expect(m).toBeVisible();
    await expect(cactus(page)).toContainText(/personne ne vient/);
    await m.getByRole('button', { name: 'Défaire le nid' }).click();
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });

  test('les câlinés en dernier font la sieste : le duo récent passe avant les plus contents', async ({
    page,
  }) => {
    // Popcorn et Chocolat sont les plus contents, mais Pistache et Chocolat ont eu un câlin il y a 2 min.
    await injecter(
      page,
      fermeV3(
        [
          POPCORN,
          { ...CHOCOLAT, dernierCalinLe: T0 - 2 * MIN },
          { ...PISTACHE, dernierCalinLe: T0 - 1 * MIN },
        ],
        { nid: NID_PRET, types: { popcorn: 1, chocolat: 1, americain: 1 } },
      ),
    );
    await ouvrir(page);
    await attendreEtatDuNid(page, 'occupe');
    const nid = (await lireSauvegarde(page)).nid;
    expect([...nid.parents].sort()).toEqual(['chocolat', 'pistache-v']);
    // Le duo s'est installé à l'ouverture, après une courte absence : Piquou l'annonce, ou, comme
    // pour toute absence marquée d'une nouvelle (J2+), la carte « Pendant ton absence » la
    // raconte à sa place (useFerme.ts : le bilan remplace les annonces du chargement). Dans les deux cas, sans mot interdit.
    await expect
      .poll(async () => {
        const carte = (await bilan(page).count()) > 0 ? await bilan(page).innerText() : '';
        return `${carte}\n${await cactus(page).innerText()}`;
      })
      .toMatch(/(Pistache et Chocolat|Chocolat et Pistache) (au nid|font la sieste au nid) 💤/);
    await expect(page.locator('body')).not.toContainText(MOTS_INTERDITS);
    await expect.poll(async () => (await nidSurEcran(page))?.apparence).toBe('occupe');
  });

  test('jamais de duo en famille : parents et enfants, frères et sœurs restent hors du nid', async ({
    page,
  }) => {
    // Deux mâles parents (Popcorn et Chocolat, ici mâle) et leurs bébés adultes (femelles Nougat et
    // Brioche, mâle Praline) : parent × enfant et frère × sœur sont tous interdits.
    await injecter(
      page,
      fermeV3(
        [
          POPCORN,
          { ...CHOCOLAT, sexe: 'male' as const },
          bebe(1, 'Nougat'),
          bebe(2, 'Praline'),
          bebe(3, 'Brioche'),
        ],
        {
          nid: NID_PRET,
          prochainId: 4,
          types: { popcorn: 1, chocolat: 1, abyssin: 2, americain: 1 },
        },
      ),
    );
    await ouvrir(page);
    await passerLeTemps(page, 60);
    expect((await lireSauvegarde(page)).nid.etat).toBe('prepare');
    expect(await nomsDesCochons(page)).toHaveLength(5);
    // Le nid attend et l'explique sans parler de famille ni de sexe.
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Pas de copains possibles/);
    await expect(page.locator('body')).not.toContainText(MOTS_INTERDITS);
    await expect(page.locator('body')).not.toContainText(/famille|frère|sœur|parent/i);
  });

  test('un nouveau copain sans lien de famille permet la sieste, jamais avec un parent ou un enfant', async ({
    page,
  }) => {
    await injecter(
      page,
      fermeV3([POPCORN, CHOCOLAT, bebe(1, 'Nougat'), PISTACHE], {
        nid: NID_PRET,
        prochainId: 2,
        types: { popcorn: 1, chocolat: 1, abyssin: 1, americain: 1 },
      }),
    );
    await ouvrir(page);
    await attendreEtatDuNid(page, 'occupe');
    const parents = [...(await lireSauvegarde(page)).nid.parents].sort();
    // Seules paires sans lien : Nougat (femelle, enfant de Popcorn et Chocolat) × Pistache (mâle),
    // ou Chocolat × Pistache. Jamais Popcorn × Chocolat avec leur enfant, jamais Popcorn × Nougat.
    expect(['bebe-1,pistache-v', 'chocolat,pistache-v']).toContain(parents.join(','));
  });

  test('nid préparé sans copains : il attend sans se gâter, huit heures après comme tout de suite', async ({
    page,
  }) => {
    await injecter(page, fermeV3([POPCORN, { ...CHOCOLAT, sexe: 'male' }], { nid: NID_PRET }));
    await ouvrir(page);
    await passerLeTemps(page, 8 * 60);
    expect((await lireSauvegarde(page)).nid).toMatchObject({ etat: 'prepare', graine: 4242 });
    expect(await nomsDesCochons(page)).toHaveLength(2);
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Pas de copains possibles/);
  });

  test('cabane pleine : le nid préparé attend, personne ne naît, même après huit heures', async ({
    page,
  }) => {
    const noms = ['Nougat', 'Praline', 'Brioche', 'Biscotte', 'Pistache', 'Noisette'];
    const cochons = [POPCORN, CHOCOLAT, ...noms.map((nom, i) => bebe(i + 1, nom))];
    await injecter(page, fermeV3(cochons, { nid: NID_PRET, prochainId: 7 }));
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toHaveLength(8);
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/cabane est pleine/);
    await expect(menuNid(page, 'Nid douillet doré')).toBeVisible();
    await passerLeTemps(page, 8 * 60);
    expect(await nomsDesCochons(page)).toHaveLength(8);
    expect((await lireSauvegarde(page)).nid.etat).toBe('prepare');
  });

  test('huit heures d’absence avec un nid préparé : au plus une portée, jamais plus de huit cochons', async ({
    page,
  }) => {
    test.slow();
    await injecter(
      page,
      fermeV3(
        [POPCORN, CHOCOLAT, PISTACHE, bebe(1, 'Nougat'), bebe(2, 'Praline'), bebe(3, 'Brioche')],
        { nid: NID_PRET, prochainId: 4 },
      ),
    );
    await ouvrir(page);
    await passerLeTemps(page, 8 * 60);
    await attendreEtatDuNid(page, 'vide');
    const noms = await nomsDesCochons(page);
    expect(noms.length).toBeGreaterThan(6);
    expect(noms.length).toBeLessThanOrEqual(8);
    // Une seule portée : au plus quatre bébés (trois et un de plus avec le nid doré), puis plat.
    expect(noms.length - 6).toBeLessThanOrEqual(4);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });

  test('retour après des heures avec une sieste en cours : la naissance a eu lieu, le nid est plat', async ({
    page,
  }) => {
    await ouvrir(page);
    await preparerLeNid(page);
    await passerLeTemps(page, 0.2);
    await attendreEtatDuNid(page, 'occupe');
    // « Quitte en plein milieu » : on recharge pendant la sieste, le nid est toujours là.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    expect((await lireSauvegarde(page)).nid.etat).toBe('occupe');
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Bébés dans [123] min|moins d’une minute/);
    // Il revient plus tard (veille de 3 h) : les bébés sont nés, ont grandi (adultes), le nid est plat.
    await passerLeTemps(page, 180);
    await expect.poll(async () => (await nomsDesCochons(page)).length).toBeGreaterThan(2);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    const nouveaux = (await nomsDesCochons(page)).slice(2);
    await choisir(page, nouveaux[0]!);
    // Adulte (20 min) : la fiche n'affiche plus « Bébé ».
    await expect(menu(page, nouveaux[0]!).locator('.carte-etat')).toHaveCount(0);
    // « Surprise dans le nid ! » passe en premier dans la file de Piquou : on laisse défiler.
    await appuyer(nidClavier(page));
    await attendreAnnonce(page, /tout plat/);
  });

  test('le bébé est petit, nommé « Bébé » sur sa fiche, avec six soins seulement', async ({
    page,
  }) => {
    // Une sieste dont la fin prévue est passée : la naissance a lieu dès l'ouverture.
    await injecter(
      page,
      fermeV3([POPCORN, CHOCOLAT], {
        nid: {
          etat: 'occupe',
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
    // Nés avant l'ouverture : c'est la carte « Pendant ton absence » qui l'annonce.
    await expect(bilan(page)).toContainText(/Nouveau bébé|bébés :/);
    const nouveaux = (await nomsDesCochons(page)).slice(2);
    await choisir(page, nouveaux[0]!);
    const m = menu(page, nouveaux[0]!);
    await expect(m.locator('.carte-etat')).toHaveText('Bébé');
    await expect(bouton(page, 'Bébés')).toHaveCount(0);
    await expect(m.locator(':scope > .bouton-rond')).toHaveCount(6);
    // Né à la ferme : il peut recevoir un nom (le crayon), pas de Pérou tant que la place ne manque.
    await expect(bouton(page, 'Donner un nom')).toBeVisible();
    await expect(bouton(page, 'Vacances au Pérou')).toHaveCount(0);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });

  test('un mini-défi lancé et laissé en route : démonstration, partie, message de fin « raté », Rejouer, nid plat', async ({
    page,
  }) => {
    // Temps réel (les défis durent 8 ou 15 s) : une horloge truquée rejouerait des centaines d'images.
    // Le pas de temps d'un défi est plafonné par image : sur un WebGL logiciel (CI), il dure plus longtemps.
    test.setTimeout(120_000);
    await page.goto('/farm/');
    await expect(bouton(page, 'Chocolat')).toBeAttached();
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await expect(defi(page)).toHaveAttribute('data-phase', 'demo');
    await expect(page.getByRole('img', { name: 'Regarde, c’est comme ça !' })).toBeVisible();
    await bouton(page, 'Jouer').click();
    await expect(defi(page)).toHaveAttribute('data-phase', 'jeu');
    // Rien n'est touché : le temps finit la partie, jamais de blocage.
    await expect(defi(page)).toHaveAttribute('data-phase', 'rate', { timeout: 90_000 });
    // Rien n'a été trié : raté. Plus de sortie automatique, un gros « Rejouer » attend l'enfant.
    await expect(page.locator('.md-fin.rate')).toBeVisible();
    await expect(bouton(page, 'Rejouer')).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(defi(page)).toBeVisible();
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    // « Rejouer » relance la partie sans démo ; « Passer » sort sans rien préparer.
    await bouton(page, 'Rejouer').click();
    await expect(defi(page)).toHaveAttribute('data-phase', 'jeu');
    await bouton(page, 'Passer').click();
    await expect(defi(page)).toHaveCount(0);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });
});

test.describe('Textes du nid', () => {
  test('aucun mot interdit à l’écran, du nid plat à la naissance, ni dans le carnet', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    const sain = async () => {
      await expect(page.locator('body')).not.toContainText(MOTS_INTERDITS);
      const cachés = await page
        .locator('[aria-label]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''));
      expect(cachés.filter((t) => MOTS_INTERDITS.test(t))).toEqual([]);
    };
    await sain();
    await appuyer(nidClavier(page));
    await sain();
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await gagnerLeDefi(page);
    await sain();
    await appuyer(nidClavier(page));
    // Le duo doit être installé au nid avant d'avancer l'horloge : sur la CI lente, le tic qui
    // l'installe peut arriver après, et la naissance tombe alors hors de l'attente de l'annonce.
    // On lit l'état sauvegardé (Piquou peut encore être en train d'annoncer autre chose).
    await attendreEtatDuNid(page, 'occupe');
    await sain();
    await passerLeTempsJusquALAnnonce(page, 4, /Surprise dans le nid/);
    await sain();
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await sain();
    await carnet(page).getByRole('tab', { name: 'Secrets' }).click();
    await sain();
  });
});

test.describe('Refus gentils', () => {
  test('une ferme sans Chocolat est refusée : ferme neuve avec le duo, sans plantage', async ({
    page,
  }) => {
    await injecter(
      page,
      fermeV3([POPCORN, { ...CHOCOLAT, id: 'bouclette', nom: 'Bouclette', sexe: 'male' }]),
    );
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
  });

  test('un cochon pas content : le nid préparé attend et Piquou dit pourquoi', async ({ page }) => {
    await injecter(page, {
      ...fermeV3([POPCORN, CHOCOLAT], { nid: NID_PRET }),
      cochons: [
        { ...cochonInjecte(POPCORN), satiete: 40, hydratation: 40, bonheur: 40 },
        cochonInjecte(CHOCOLAT),
      ],
    });
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/contents/);
    // Un bon repas et des câlins : le duo vient (le nid n'a pas bougé pendant l'attente).
    await choisir(page, 'Popcorn');
    for (const soin of ['Donner : carotte', 'Eau', 'Câlin']) await bouton(page, soin).click();
    await passerLeTemps(page, 0.2);
    await expect.poll(async () => (await lireSauvegarde(page)).nid.etat).not.toBe('vide');
  });

  test('en repos après une portée : le nid préparé attend la fin du repos', async ({ page }) => {
    await injecter(
      page,
      fermeV3(
        [
          { ...POPCORN, pauseJusquA: T0 + 12 * MIN },
          { ...CHOCOLAT, pauseJusquA: T0 + 12 * MIN },
        ],
        { nid: NID_PRET },
      ),
    );
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Sieste ! 😴|récupère/);
    expect((await lireSauvegarde(page)).nid.etat).toBe('prepare');
    // Le repos fini, le duo s'installe tout seul.
    await passerLeTemps(page, 13);
    await attendreEtatDuNid(page, 'occupe');
  });
});

test.describe('Le nom d’un bébé', () => {
  const ferme = () =>
    fermeV3([POPCORN, CHOCOLAT, bebe(1, 'Nougat')], {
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
    fermeV3([POPCORN, CHOCOLAT, ...NOMS.map((nom, i) => bebe(i + 1, nom))], {
      types: { popcorn: 1, chocolat: 1, americain: 3, abyssin: 3 },
      prochainId: 7,
    });

  test('pas de Pérou tant que la cabane a de la place', async ({ page }) => {
    await injecter(page, fermeV3([POPCORN, CHOCOLAT, bebe(1, 'Nougat')]));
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
    await expect(dialogue.getByRole('button', { name: 'Rester' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(dialogue).toHaveCount(0);
    expect(await nomsDesCochons(page)).toHaveLength(8);

    // Cette fois, il part.
    await choisir(page, 'Brioche');
    await bouton(page, 'Vacances au Pérou').click();
    await dialogue.getByRole('button', { name: 'Partir' }).click();
    await expect(dialogue).toHaveCount(0);
    await expect(reaction(page)).toContainText(/Pérou/);
    await expect(menus(page)).toHaveCount(0);
    expect(await nomsDesCochons(page)).toHaveLength(7);
    expect(await nomsDesCochons(page)).not.toContain('Brioche');
    // Une place est libre : le nid peut se préparer (mini-défi puis nid préparé).
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await expect(defi(page)).toBeVisible();
    await gagnerLeDefi(page);
    expect((await lireSauvegarde(page)).nid.etat).not.toBe('vide');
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
      fermeV3([POPCORN, CHOCOLAT, ...NOMS.map((nom, i) => bebe(i + 1, nom))], {
        prochainId: 7,
        nid: {
          etat: 'occupe',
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

  test('la carte postale arrive 1 h après, avec un champignon, et se range au carnet', async ({
    page,
  }) => {
    await injecter(page, pleine());
    await ouvrir(page);
    await choisir(page, 'Brioche');
    await bouton(page, 'Vacances au Pérou').click();
    await page
      .getByRole('dialog', { name: 'Vacances au Pérou' })
      .getByRole('button', { name: 'Partir' })
      .click();
    await expect(reaction(page)).toContainText('Carte postale dans 1 h');
    const avant = (await lireSauvegarde(page)).champignons;

    // En route : le carnet le dit, avec les minutes qui restent.
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await carnet(page).getByRole('tab', { name: 'Cartes' }).click();
    await expect(carnet(page)).toContainText('Brioche : carte dans 60 min');
    await expect(carnet(page)).toContainText('0/8 cartes');
    await bouton(page, 'Fermer le carnet').click();

    await passerLeTempsJusquALAnnonce(page, 61, /Carte postale de Brioche/);
    expect((await lireSauvegarde(page)).champignons).toBe(avant + 1);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await carnet(page).getByRole('tab', { name: 'Cartes' }).click();
    await expect(carnet(page)).toContainText('1/8 cartes');
    await expect(carnet(page).getByLabel('Machu Picchu, de Brioche')).toBeVisible();
  });
});

test.describe('J2+ : retour à la ferme, cadenas des mondes, sons', () => {
  test('la carte « Pendant ton absence » raconte la naissance et se ferme d’un toucher', async ({
    page,
  }) => {
    await injecter(page, {
      ...fermeV3([POPCORN, CHOCOLAT], {
        nid: {
          etat: 'occupe',
          parents: ['popcorn', 'chocolat'],
          debut: T0 - 3 * 60 * MIN,
          finPrevue: T0 - 3 * 60 * MIN + 3 * MIN,
          bonusMiniDefi: false,
          tresContents: false,
          graine: 12345,
        },
      }),
      majLe: T0 - 3 * 60 * MIN,
    });
    await ouvrir(page);
    await expect(bilan(page)).toBeVisible();
    await expect(bilan(page)).toContainText('3 h sans toi');
    await expect(bilan(page)).toContainText(/Nouveau bébé|bébés :/);
    // Tout en haut, sous les coins, comme les autres messages.
    const boite = (await bilan(page).boundingBox())!;
    expect(boite.y).toBeLessThan(page.viewportSize()!.height / 2);
    await bouton(page, 'OK').click();
    await expect(bilan(page)).toHaveCount(0);
    // Un rechargement juste après : rien de nouveau, pas de carte.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(bilan(page)).toHaveCount(0);
  });

  test('rien de neuf pendant l’absence : pas de carte, Piquou dit bonjour', async ({ page }) => {
    await injecter(page, { ...fermeV3([POPCORN, CHOCOLAT]), majLe: T0 - 5 * 60 * MIN });
    await ouvrir(page);
    await expect(cactus(page)).toContainText('Re-bonjour');
    await expect(bilan(page)).toHaveCount(0);
  });

  test('carnet ouvert : mode concentration, les quatre coins s’effacent puis reviennent', async ({
    page,
  }) => {
    const COINS = ['Recentrer', 'Courrier', 'Menu', 'Plus d’actions'];
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await expect(carnet(page)).toBeVisible();
    await expect(page.locator('main.ecran')).toHaveClass(/concentration/);
    for (const nom of COINS) await expect(bouton(page, nom), nom).toBeHidden();
    await bouton(page, 'Fermer le carnet').click();
    await expect(carnet(page)).toHaveCount(0);
    for (const nom of COINS) await expect(bouton(page, nom), nom).toBeVisible();
  });

  test('carnet : les pages des mondes ont un cadenas avec le niveau de leur portail', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    // Chaque monde ouvert dit le niveau de son portail.
    for (const cadenas of [
      'Monde Neige, niveau 10',
      'Monde Volcan, niveau 12',
      'Monde Jungle, niveau 14',
      'Monde Espace, niveau 16',
    ]) {
      await expect(carnet(page).getByText(cadenas, { exact: true }), cadenas).toBeVisible();
    }
    await carnet(page)
      .getByRole('button', { name: /Monde Neige, niveau 10/ })
      .first()
      .click();
    await expect(carnet(page).locator('.detail-bientot')).toHaveText('Monde Neige, niveau 10');
  });

  test('section « Sons » : volumes par défaut, choix gardés après un rechargement', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Menu').click();
    const reglages = () => page.getByRole('dialog', { name: 'Menu', exact: true });
    const effets = reglages().getByRole('slider', { name: 'Son' });
    await expect(effets).toHaveValue('30');
    await expect(reglages().getByRole('slider', { name: 'Musique' })).toHaveValue('10');
    const morceau = () => reglages().getByRole('combobox', { name: 'Morceau' });
    const musique = () => reglages().getByRole('switch', { name: 'Musique' });
    await expect(morceau()).toHaveValue('fatCat');
    await effets.fill('0');
    await expect(reglages().getByRole('switch', { name: 'Son' })).not.toBeChecked();
    await morceau().selectOption({ label: 'Fun Fair' });
    await musique().click();
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await bouton(page, 'Menu').click();
    await expect(reglages().getByRole('slider', { name: 'Son' })).toHaveValue('0');
    await expect(morceau()).toHaveValue('funFair');
    await expect(musique()).not.toBeChecked();
    // Rallumer remet la force d'avant.
    await musique().click();
    await expect(reglages().getByRole('slider', { name: 'Musique' })).toHaveValue('10');
  });

  test('ancien choix « Aucune » : musique coupée, et rallumer remet son volume', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'foliii.reglages.v1',
        JSON.stringify({ musique: null, volumeMusique: 0.6 }),
      ),
    );
    await ouvrir(page);
    await bouton(page, 'Menu').click();
    const reglages = page.getByRole('dialog', { name: 'Menu', exact: true });
    const musique = reglages.getByRole('switch', { name: 'Musique' });
    await expect(musique).not.toBeChecked();
    await musique.click();
    await expect(reglages.getByRole('slider', { name: 'Musique' })).toHaveValue('60');
  });

  test('nourrir joue le « crunch » sans aucune erreur', async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    const sons: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/sons/')) sons.push(new URL(r.url()).pathname);
    });
    await injecter(page, fermeV3([{ ...POPCORN, satiete: 40 }, CHOCOLAT]));
    await ouvrir(page);
    await choisir(page, 'Popcorn');
    await bouton(page, 'Foin').click();
    await expect.poll(() => sons).toContain('/sons/crunch.mp3');
    expect(erreurs).toEqual([]);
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

    // La ferme est réécrite en v5, avec le carnet de départ et un nid plat.
    await expect.poll(async () => (await lireSauvegarde(page))?.version).toBe(6);
    const s = await lireSauvegarde(page);
    expect(s.cochons.map((c: { id: string }) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(s.carnet.types).toMatchObject({ popcorn: 1, chocolat: 1 });
    expect(s.nid).toEqual({ etat: 'vide' });
    // Les anciens noms ne reviennent jamais, même après un rechargement.
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(bouton(page, 'Mimou')).toHaveCount(0);
  });

  test('une ferme migrée peut préparer son nid tout de suite', async ({ page }) => {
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
    await preparerLeNid(page);
    await expect.poll(async () => (await lireSauvegarde(page)).nid.etat).not.toBe('vide');
  });
});

test.describe('Migration de la sauvegarde v2 vers v3', () => {
  test('une ferme v2 sans nid (null) devient v5 avec un nid plat, sans rien perdre', async ({
    page,
  }) => {
    await injecter(
      page,
      fermeV2([POPCORN, CHOCOLAT, bebe(1, 'Nougat', { nomDonne: true })], {
        types: { popcorn: 1, chocolat: 1, abyssin: 2 },
        prochainId: 2,
      }),
    );
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat', 'Nougat']);
    await expect.poll(async () => (await lireSauvegarde(page))?.version).toBe(6);
    const s = await lireSauvegarde(page);
    expect(s.nid).toEqual({ etat: 'vide' });
    expect(s.carnet.types).toMatchObject({ popcorn: 1, chocolat: 1, abyssin: 2 });
    expect(s.prochainId).toBe(2);
    await appuyer(nidClavier(page));
    await expect(menuNid(page, 'Nid douillet tout plat')).toBeVisible();
  });

  test('une ferme v2 avec une naissance en cours garde sa naissance (nid occupé)', async ({
    page,
  }) => {
    await injecter(
      page,
      fermeV2([POPCORN, CHOCOLAT], {
        nid: {
          parents: ['popcorn', 'chocolat'],
          debut: T0 - 1 * MIN,
          finPrevue: T0 + 2 * MIN,
          bonusMiniDefi: true,
          tresContents: false,
          graine: 99,
        },
      }),
    );
    await ouvrir(page);
    await expect.poll(async () => (await lireSauvegarde(page))?.version).toBe(6);
    expect((await lireSauvegarde(page)).nid).toMatchObject({
      etat: 'occupe',
      parents: ['popcorn', 'chocolat'],
      bonusMiniDefi: true,
    });
    await appuyer(nidClavier(page));
    await expect(cactus(page)).toContainText(/Chut, sieste au nid/);
    await passerLeTempsJusquALAnnonce(page, 4, /Surprise dans le nid/);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
  });
});

test.describe('Le carnet', () => {
  const ouvrirCarnet = async (page: Page) => {
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    await expect(carnet(page)).toBeVisible();
  };

  test('pages, pourcentage, détail d’une page, secrets du carnet, fermeture', async ({ page }) => {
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
    await expect(c.getByText('Légendaire · Héros')).toBeVisible();
    await expect(c.getByText('Obtenus : 1')).toBeVisible();
    await bouton(page, 'Retour').click();
    await expect(c.locator('[data-page="popcorn"]')).toBeVisible();

    // Détail d'une page cachée : pas de nom, un indice.
    await cachees.first().click();
    await expect(c.getByRole('heading', { name: '???' })).toBeVisible();
    await bouton(page, 'Retour').click();

    // Secrets du carnet : aucun découvert au départ, et plus de mot « Recettes » à l'écran.
    await expect(c.getByRole('tab', { name: 'Recettes' })).toHaveCount(0);
    await c.getByRole('tab', { name: 'Secrets' }).click();
    await expect(c.getByRole('tab', { name: 'Secrets' })).toHaveAttribute('aria-selected', 'true');
    await expect(c).not.toContainText(/recette/i);
    await expect(c.locator('.recette.cachee').first()).toBeVisible();
    await expect(c.locator('.recette:not(.cachee)')).toHaveCount(0);

    await bouton(page, 'Fermer le carnet').click();
    await expect(carnet(page)).toHaveCount(0);
  });

  test('une page obtenue montre son nom, la page d’un bébé se lit', async ({ page }) => {
    const f = fermeV3([POPCORN, CHOCOLAT, bebe(1, 'Nougat')], {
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

test.describe('Séance « enfant » du nid', () => {
  test('appuis très rapides sur le nid, « Préparer le nid » et Passer : un seul défi, un seul nid, aucune erreur', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    // Trois appuis de suite sur le nid, dans le même instant : le menu est ouvert ou fermé, jamais cassé.
    await nidClavier(page).evaluate((el: HTMLElement) => {
      el.click();
      el.click();
      el.click();
    });
    await expect(menuNid(page)).toHaveCount(1);
    // Deux appuis de suite sur « Préparer le nid » : un seul mini-défi.
    await menuNid(page)
      .getByRole('button', { name: 'Préparer le nid' })
      .evaluate((el: HTMLElement) => {
        el.click();
        el.click();
      });
    await expect(defi(page)).toHaveCount(1);
    // Deux appuis de suite sur Passer : le défi se ferme une fois, le nid reste plat.
    await bouton(page, 'Passer').evaluate((el: HTMLElement) => {
      el.click();
      el.click();
    });
    await expect(defi(page)).toHaveCount(0);
    await passerLeTemps(page, 0.2);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    // Puis on réussit le défi : un seul nid doré, qui se prépare une seule fois.
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await gagnerLeDefi(page);
    await passerLeTemps(page, 0.2);
    const nid = (await lireSauvegarde(page)).nid;
    expect(['prepare', 'occupe']).toContain(nid.etat);
    // On retape le nid et un cochon dans le désordre : rien ne se défait, rien ne se double.
    await nidClavier(page).dispatchEvent('click');
    await choisir(page, 'Chocolat');
    await nidClavier(page).dispatchEvent('click');
    expect((await lireSauvegarde(page)).nid.debut).toBe(nid.debut);
    expect(await nomsDesCochons(page)).toHaveLength(2);
    expect(erreurs).toEqual([]);
  });

  test('« Défaire le nid » et « Préparer le nid » enchaînés très vite : toujours un nid cohérent', async ({
    page,
  }) => {
    // 3 mini-défis complets à la suite : déjà 29 s sur main, plus que les 30 s par défaut.
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await injecter(
      page,
      fermeV3([{ ...POPCORN, satiete: 30, hydratation: 30, bonheur: 30 }, CHOCOLAT], {
        nid: NID_PRET,
      }),
    );
    await ouvrir(page);
    for (let i = 0; i < 3; i++) {
      await appuyer(nidClavier(page));
      await menuNid(page).getByRole('button', { name: 'Défaire le nid' }).click();
      await expect(reaction(page)).toContainText('Nid défait');
      await appuyer(nidClavier(page));
      await menuNid(page, 'Nid douillet tout plat')
        .getByRole('button', { name: 'Préparer le nid' })
        .click();
      await gagnerLeDefi(page);
    }
    expect((await lireSauvegarde(page)).nid.etat).toBe('prepare');
    expect(erreurs).toEqual([]);
  });

  test('quitter en plein mini-défi : le nid reste plat, rien n’est perdu', async ({ page }) => {
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await expect(defi(page)).toBeVisible();
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(defi(page)).toHaveCount(0);
    expect((await lireSauvegarde(page)).nid).toEqual({ etat: 'vide' });
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
  });

  test('pendant un mini-défi : Échap et appuis à côté ne sortent pas, le carnet est inatteignable', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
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
    await appuyer(nidClavier(page));
    await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .click();
    await expect(defi(page)).toBeVisible();
    const vue = page.viewportSize()!;
    await page.setViewportSize({ width: vue.height, height: vue.width });
    await expect(defi(page)).toBeVisible();
    const passer = await bouton(page, 'Passer').boundingBox();
    expect(passer).not.toBeNull();
    expect((passer?.x ?? -1) + (passer?.width ?? 0)).toBeLessThanOrEqual(vue.height);
    expect((passer?.y ?? -1) + (passer?.height ?? 0)).toBeLessThanOrEqual(vue.width);
    await bouton(page, 'Passer').click();
    // Menu du cochon après la rotation.
    await page.setViewportSize(vue);
    await page.clock.runFor(500);
    await choisir(page, 'Chocolat');
    for (const nom of ['Foin', 'Câlin', 'Eau']) {
      const r = await bouton(page, nom).boundingBox();
      expect(r?.x ?? -1).toBeGreaterThanOrEqual(0);
      expect((r?.x ?? 0) + (r?.width ?? 0)).toBeLessThanOrEqual(vue.width);
    }
  });

  test('le menu du nid reste dans l’écran, même touché au bord (vrai toucher)', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    await toucherNid3D(page);
    const b = await menuNid(page, 'Nid douillet tout plat')
      .getByRole('button', { name: 'Préparer le nid' })
      .boundingBox();
    const vue = page.viewportSize()!;
    expect(b).not.toBeNull();
    expect(b!.x).toBeGreaterThanOrEqual(0);
    expect(b!.y).toBeGreaterThanOrEqual(0);
    expect(b!.x + b!.width).toBeLessThanOrEqual(vue.width);
    expect(b!.y + b!.height).toBeLessThanOrEqual(vue.height);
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

  test('deux jeux ouverts : un nid préparé dans un onglet, l’autre le voit', async ({
    page,
    context,
  }) => {
    await ouvrir(page);
    await preparerLeNid(page);
    await passerLeTemps(page, 0.2);
    const autre = await context.newPage();
    await autre.clock.install({ time: DEPART });
    await autre.goto('/farm/');
    await expect(autre.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
    await appuyer(autre.getByRole('button', { name: 'Le nid douillet', exact: true }));
    await expect(autre.getByRole('status', { name: 'Le cactus' })).toContainText(
      /Chut, sieste au nid|Nid préparé|prêt/,
    );
    await autre.close();
  });

  test('la sauvegarde cassée ou sans le duo ne plante pas : ferme neuve et copie de secours', async ({
    page,
  }) => {
    await injecter(page, { ...fermeV3([POPCORN, CHOCOLAT]), cochons: 'cassé' });
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
    await expect(cactus(page)).toContainText(/Bonjour/);
  });

  test('un nid d’une sauvegarde abîmée (état inconnu) ne plante pas le jeu', async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await injecter(page, fermeV3([POPCORN, CHOCOLAT], { nid: { etat: 'inconnu' } as never }));
    await ouvrir(page);
    expect(await nomsDesCochons(page)).toEqual(['Popcorn', 'Chocolat']);
    await appuyer(nidClavier(page));
    expect(erreurs).toEqual([]);
  });
});
