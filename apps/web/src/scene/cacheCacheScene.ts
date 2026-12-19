/**
 * Cache-cache avec Chocolat (direction A, « dans ta ferme ») vu par la scène. Module pur (pas de
 * Three.js) : testé seul. Les cachettes et la bonne viennent de game-core
 * (`cachettesCacheCache(ferme, graine)`), l'état de la partie du mini-jeu (`useCacheCache`,
 * apps/web/src/minigames/cacheCache.ts). Ici : où sont les cachettes dans la scène, leurs zones
 * de toucher, la course de Chocolat pendant la démo (traces de pattes comprises), les secousses,
 * la petite apparition « pouf » des bottes de paille, et les sauts de la fin.
 */
import type { CachetteCacheCache, PartieCacheCache } from '@foliii/game-core';
import { REGLAGES, estConstruction } from './constructionsScene';
import { itineraire, type Point } from './jeuxScene';
import { centreCase } from './placementScene';
import { NIVEAUX_CABANE, RETRAIT_CLOTURE } from './cabaneScene';

export type { Point };

/**
 * Ce dont la scène a besoin de l'état de la partie : `EtatCacheCache` du mini-jeu convient tel
 * quel (même forme, la scène ne dépend pas du dossier minigames).
 */
export interface EtatCacheCacheScene {
  readonly phase: 'demo' | 'recherche' | 'trouvee' | 'ratee';
  readonly bonne: number;
  readonly tempsMs: number;
  readonly fouillees: readonly number[];
  readonly secousses: ReadonlyArray<{ readonly index: number; readonly force: ForceSecousse }>;
  /** `jusqua` (ms, horloge de la partie) : chaque nouvel indice refait éclore la bulle. */
  readonly couic: { readonly index: number; readonly jusqua?: number } | null;
  readonly vide: { readonly index: number; readonly jusqua?: number } | null;
  readonly bout: boolean;
  readonly demo: { readonly parcours: readonly number[]; readonly progression: number };
  /** Première partie : cachette montrée par le doigt (gant blanc), ou null. */
  readonly doigt?: number | null | undefined;
}

export type ForceSecousse = 'legere' | 'forte';

/**
 * La botte de paille temporaire (VISUEL_BOTTE_CACHE_CACHE) : une brique de 1 case, ronde et
 * dodue, un peu plus basse qu'un cochon d'Inde n'est long (dessous à y = 0, rien ne déborde).
 */
export const BOTTE = { largeur: 0.84, hauteur: 0.78, rayon: 0.3 } as const;

/** Marge de la zone de toucher autour de l'emprise d'une cachette (doigts d'enfant). */
export const MARGE_ZONE = 0.12;
/** La zone de toucher monte un peu au-dessus de la cachette (bulle comprise). */
export const DESSUS_ZONE = 0.45;
/** Hauteur des cachettes qui ne sont pas des constructions (cabane : selon son niveau). */
const HAUTEUR_DEFAUT = 1;

/** Une cachette placée dans la scène. */
export interface CachetteEnScene {
  index: number;
  sorte: CachetteCacheCache['sorte'];
  id: CachetteCacheCache['id'];
  /** Centre de l'emprise (x, z) et demi-côtés. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Hauteur du haut de la cachette (bulles, confettis, zone de toucher). */
  hauteur: number;
  /**
   * Centre de la case d'accès par où Chocolat entre (et ressort) : parmi les cases d'accès, la
   * plus à l'intérieur de l'enclos (loin de la clôture), voir `choisirEntree`.
   */
  entree: Point;
  /**
   * Où Chocolat se pose en sortant (jaillit, sortie en rigolant, retour du vrai Chocolat) : la
   * case d'accès, ramenée assez loin de la clôture pour que tout son corps reste dans l'enclos.
   */
  sortie: Point;
  /** Point du bord de l'emprise face à l'entrée : l'ouverture. */
  ouverture: Point;
  /** Zone de toucher : centre au sol, côtés et hauteur. */
  zone: { x: number; z: number; largeur: number; profondeur: number; hauteur: number };
}

const borne = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Rectangle au sol (la ligne de la clôture : `planDe(...).cloture`). */
export interface Limites {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** La clôture d'une ferme de côté `taille` sans bandes (même retrait que `plan.ts`). */
export function limitesParDefaut(taille: number): Limites {
  const d = taille / 2 - RETRAIT_CLOTURE;
  return { xMin: -d, xMax: d, zMin: -d, zMax: d };
}

/**
 * Distance gardée entre le centre de Chocolat qui sort et la clôture : à ECHELLE_COCHON, son
 * corps (≈ 1,1 de long, tourné vers la caméra en biais) ne touche jamais la barrière.
 */
export const MARGE_SORTIE = 0.7;

/** Distance du point (x, z) au bord le plus proche des limites (négative : dehors). */
export function auBord([x, z]: Point, l: Limites): number {
  return Math.min(x - l.xMin, l.xMax - x, z - l.zMin, l.zMax - z);
}

/**
 * La case d'accès par où Chocolat entre et ressort : la première de la liste (l'ouverture de
 * l'objet), sauf si elle longe la clôture et qu'une autre est plus à l'intérieur.
 */
export function choisirEntree(acces: readonly Point[], l: Limites): Point | null {
  let meilleure: Point | null = null;
  let note = -Infinity;
  for (const p of acces) {
    // Au-delà de 1,5 du bord, toutes se valent : la première de la liste garde la main.
    const n = Math.min(auBord(p, l), 1.5);
    if (n > note + 1e-9) {
      note = n;
      meilleure = p;
    }
  }
  return meilleure;
}

/** Le point de sortie de Chocolat : `p` ramené à MARGE_SORTIE de la clôture au moins. */
export function pointDeSortie(p: Point, l: Limites, marge = MARGE_SORTIE): Point {
  const mx = Math.min(marge, (l.xMax - l.xMin) / 2);
  const mz = Math.min(marge, (l.zMax - l.zMin) / 2);
  return [borne(p[0], l.xMin + mx, l.xMax - mx), borne(p[1], l.zMin + mz, l.zMax - mz)];
}

/** Hauteur d'une cachette dans la scène. */
export function hauteurCachette(c: CachetteCacheCache, hauteurCabane: number): number {
  if (c.sorte === 'botte') return BOTTE.hauteur;
  if (c.id === 'cabane') return hauteurCabane;
  if (estConstruction(c.id)) return REGLAGES[c.id].hauteurMax;
  return HAUTEUR_DEFAUT;
}

/**
 * Les cachettes de la partie placées dans une ferme de côté `taille`, dans l'ordre de
 * `partie.cachettes` (l'index est celui du mini-jeu). `hauteurCabane` : hauteur du modèle de la
 * cabane affichée (`cabaneLocale(niveau).hauteur`). `limites` : la ligne de la clôture
 * (`planDe(...).cloture`, bandes comprises) ; Chocolat sort toujours dedans.
 */
export function cachettesEnScene(
  partie: PartieCacheCache,
  taille: number,
  hauteurCabane: number = NIVEAUX_CABANE[0]!.hauteur,
  limites: Limites = limitesParDefaut(taille),
): CachetteEnScene[] {
  return partie.cachettes.map((c, index) => {
    const coins = c.cases.map((k) => centreCase(k, taille));
    const xs = coins.map(([x]) => x);
    const zs = coins.map(([, z]) => z);
    const x0 = Math.min(...xs) - 0.5;
    const x1 = Math.max(...xs) + 0.5;
    const z0 = Math.min(...zs) - 0.5;
    const z1 = Math.max(...zs) + 0.5;
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;
    const dx = (x1 - x0) / 2;
    const dz = (z1 - z0) / 2;
    // Entrée : la case d'accès la plus à l'intérieur ; sinon juste devant (+z, vers la caméra).
    const entree: Point = choisirEntree(
      c.acces.map((k) => centreCase(k, taille)),
      limites,
    ) ?? [x, z1 + 0.5];
    const sortie = pointDeSortie(entree, limites);
    const ouverture: Point = [borne(entree[0], x0, x1), borne(entree[1], z0, z1)];
    const hauteur = hauteurCachette(c, hauteurCabane);
    return {
      index,
      sorte: c.sorte,
      id: c.id,
      x,
      z,
      dx,
      dz,
      hauteur,
      entree,
      sortie,
      ouverture,
      zone: {
        x,
        z,
        largeur: 2 * (dx + MARGE_ZONE),
        profondeur: 2 * (dz + MARGE_ZONE),
        hauteur: hauteur + DESSUS_ZONE,
      },
    };
  });
}

/** Les cases des bottes (clés « i,j ») : obstacles pour les cochons d'Inde pendant la partie. */
export function casesBottes(partie: PartieCacheCache): string[] {
  return partie.cachettes.filter((c) => c.sorte === 'botte').map((c) => `${c.case.i},${c.case.j}`);
}

/** Où le vrai Chocolat réapparaît après la partie : devant la bonne cachette, dans l'enclos. */
export function retourChocolat(
  partie: PartieCacheCache,
  taille: number,
  limites: Limites = limitesParDefaut(taille),
): Point | null {
  const bonne = cachettesEnScene(partie, taille, undefined, limites)[partie.bonne];
  return bonne ? bonne.sortie : null;
}

// --- La course de Chocolat pendant la démo ----------------------------------------------------

/** Part de la démo où Chocolat court (le reste : les leurres et la bonne tremblent). */
export const FIN_COURSE = 0.68;
/** Elle se faufile jusqu'à cette fraction de l'ouverture vers le centre de la cachette. */
const ENFONCE = 0.35;

/** Le tracé de la course : points, longueurs cumulées, et où commence l'entrée dans la bonne. */
export interface TraceCourse {
  points: Point[];
  /** Distance parcourue à chaque point (0 au départ). */
  cumul: number[];
  longueur: number;
  /** Distance où elle passe l'entrée de la bonne cachette (elle se faufile ensuite). */
  debutFaufile: number;
}

function cumuler(points: Point[]): number[] {
  const cumul = [0];
  for (let k = 1; k < points.length; k++) {
    const [ax, az] = points[k - 1]!;
    const [bx, bz] = points[k]!;
    cumul.push(cumul[k - 1]! + Math.hypot(bx - ax, bz - az));
  }
  return cumul;
}

/**
 * La course de Chocolat : de `depart` (là où elle était dans la ferme) jusqu'à l'entrée de
 * chaque cachette de `parcours` (un détour, puis la bonne, la dernière), en contournant les
 * objets (`obstacles` : clés « i,j », bottes comprises) ; puis elle entre dans la bonne.
 */
export function traceCourse(
  depart: Point,
  cachettes: readonly CachetteEnScene[],
  parcours: readonly number[],
  obstacles: ReadonlySet<string>,
  taille: number,
): TraceCourse {
  const points: Point[] = [depart];
  let ici = depart;
  const etapes = parcours.map((i) => cachettes[i]).filter((c) => c !== undefined);
  for (const c of etapes) {
    const chemin = itineraire(obstacles, ici, c.entree, taille) ?? [c.entree];
    for (const p of chemin) {
      const [ax, az] = points[points.length - 1]!;
      if (Math.hypot(p[0] - ax, p[1] - az) > 1e-6) points.push(p);
    }
    ici = c.entree;
  }
  const bonne = etapes[etapes.length - 1];
  const avant = cumuler(points);
  const debutFaufile = avant[avant.length - 1]!;
  if (bonne) {
    const [ox, oz] = bonne.ouverture;
    points.push(bonne.ouverture);
    points.push([ox + (bonne.x - ox) * ENFONCE, oz + (bonne.z - oz) * ENFONCE]);
  }
  const cumul = cumuler(points);
  return { points, cumul, longueur: cumul[cumul.length - 1]!, debutFaufile };
}

/** Point du tracé à la distance `s` (bornée), et direction (angle Three.js autour de y). */
export function pointA(trace: TraceCourse, s: number): { x: number; z: number; angle: number } {
  const { points, cumul } = trace;
  if (points.length === 1) return { x: points[0]![0], z: points[0]![1], angle: 0 };
  const d = borne(s, 0, trace.longueur);
  let k = 1;
  while (k < points.length - 1 && cumul[k]! < d) k++;
  const [ax, az] = points[k - 1]!;
  const [bx, bz] = points[k]!;
  const l = cumul[k]! - cumul[k - 1]!;
  const u = l > 0 ? (d - cumul[k - 1]!) / l : 1;
  return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, angle: Math.atan2(bx - ax, bz - az) };
}

/**
 * Chocolat pendant la démo (`progression` de 0 à 1) : où elle est, sa direction, sa taille (1,
 * puis elle rapetisse en se faufilant dans la bonne, 0 : cachée) et la distance parcourue.
 */
export function poseCourse(
  trace: TraceCourse,
  progression: number,
): { x: number; z: number; angle: number; echelle: number; s: number } {
  const u = borne(progression / FIN_COURSE, 0, 1);
  // Départ et arrivée en douceur, vive au milieu.
  const v = 0.5 - 0.5 * Math.cos(Math.PI * u);
  const s = v * trace.longueur;
  const p = pointA(trace, s);
  const reste = trace.longueur - trace.debutFaufile;
  const echelle =
    u >= 1 ? 0 : s <= trace.debutFaufile || reste <= 0 ? 1 : 1 - (s - trace.debutFaufile) / reste;
  return { ...p, echelle: borne(echelle, 0, 1), s };
}

/** Une trace de patte : position, direction, et distance du tracé où elle est posée. */
export interface Empreinte {
  x: number;
  z: number;
  angle: number;
  s: number;
}

/** Écart entre deux traces de pattes, et décalage gauche/droite. */
export const PAS_EMPREINTES = 0.34;
const COTE_EMPREINTES = 0.13;
/** Plus de traces de pattes que ça : on n'en garde pas (une ferme agrandie, une longue course). */
export const MAX_EMPREINTES = 64;

/** Les traces de pattes le long de la course, jusqu'à l'entrée de la bonne cachette. */
export function empreintes(trace: TraceCourse): Empreinte[] {
  const liste: Empreinte[] = [];
  for (
    let s = PAS_EMPREINTES / 2, n = 0;
    s < trace.debutFaufile && n < MAX_EMPREINTES;
    s += PAS_EMPREINTES, n++
  ) {
    const p = pointA(trace, s);
    const cote = n % 2 === 0 ? 1 : -1;
    // Perpendiculaire à la marche (vers la droite de Chocolat pour +1).
    const px = -Math.cos(p.angle) * cote * COTE_EMPREINTES;
    const pz = Math.sin(p.angle) * cote * COTE_EMPREINTES;
    liste.push({ x: p.x + px, z: p.z + pz, angle: p.angle, s });
  }
  return liste;
}

/** Les traces de pattes restent DUREE_EMPREINTE secondes après le passage, puis s'effacent. */
export const DUREE_EMPREINTE = 2.2;

/**
 * Opacité d'une trace de patte (0 à 1) : invisible avant le passage de Chocolat, puis elle
 * s'efface en douceur `DUREE_EMPREINTE` s plus tard. `age` : secondes depuis le passage.
 */
export function opaciteEmpreinte(age: number): number {
  if (!(age >= 0)) return 0;
  if (age >= DUREE_EMPREINTE) return 0;
  const reste = DUREE_EMPREINTE - age;
  return reste > 0.6 ? 1 : reste / 0.6;
}

// --- Secousses, bottes, fin -------------------------------------------------------------------

/**
 * Une cachette qui tremble à `t` secondes : petit roulis (rotation z et x, radians, autour de
 * la base) et écrasement (échelle en y, un peu moins de 1). Forte (carotte) : deux fois plus.
 */
export function secousse(
  force: ForceSecousse | null,
  t: number,
): { rz: number; rx: number; ecrase: number } {
  if (force === null) return { rz: 0, rx: 0, ecrase: 1 };
  const amp = force === 'forte' ? 0.11 : 0.045;
  const w = force === 'forte' ? 28 : 19;
  const a = Math.sin(t * w);
  return { rz: amp * a, rx: amp * 0.55 * Math.sin(t * w * 1.3 + 1), ecrase: 1 - amp * Math.abs(a) };
}

/** Ressort doux de 0 à 1 (un petit rebond), en `duree` secondes. */
export function ressort(t: number, duree = 0.55): number {
  if (t <= 0) return 0;
  if (t >= duree) return 1;
  const u = t / duree;
  return 1 - Math.exp(-6 * u) * Math.cos(9 * u);
}

/** Décalage entre les apparitions (et disparitions) de deux bottes : un petit chapelet de « pouf ». */
export const DECALAGE_BOTTES = 0.08;
/** Après la fin de la partie, les bottes restent ce temps (Chocolat jaillit), puis font « pouf ». */
export const RANGEMENT_BOTTES = 2.4;
export const DUREE_POUF = 0.4;

/**
 * Taille d'une botte (rang `k` parmi les bottes) selon la phase et le temps passé dans cette
 * phase (s) : elle apparaît avec un ressort au début de la démo, reste pendant la recherche, puis
 * gonfle un peu et disparaît (« pouf ») après la fin. 0 : invisible.
 */
export function echelleBotte(
  phase: EtatCacheCacheScene['phase'],
  depuis: number,
  k: number,
): number {
  if (phase === 'recherche') return 1;
  if (phase === 'demo') return ressort(depuis - k * DECALAGE_BOTTES);
  const v = (depuis - RANGEMENT_BOTTES - k * DECALAGE_BOTTES) / DUREE_POUF;
  if (v <= 0) return 1;
  if (v >= 1) return 0;
  if (v < 0.3) return 1 + 0.14 * (v / 0.3);
  const w = 1 - (v - 0.3) / 0.7;
  return 1.14 * w * w;
}

/** Moment (s depuis le début de sa phase) où chaque botte fait « pouf » (apparition ou rangement). */
export function momentPouf(phase: EtatCacheCacheScene['phase'], k: number): number | null {
  if (phase === 'demo') return k * DECALAGE_BOTTES;
  if (phase === 'trouvee' || phase === 'ratee') {
    return RANGEMENT_BOTTES + k * DECALAGE_BOTTES + DUREE_POUF * 0.3;
  }
  return null;
}

/** Durée du jaillissement de Chocolat hors de la bonne cachette (trouvée). */
export const DUREE_JAILLIT = 0.85;

/**
 * Chocolat jaillit de la cachette `c` (trouvée), `t` s après la fin : elle sort par le haut, fait
 * un grand bond et retombe devant, sur son point de sortie dans l'enclos (jamais par-dessus la
 * clôture). Hauteur `y` au-dessus du sol, taille (de 0,6 à 1).
 */
export function poseJaillit(
  c: CachetteEnScene,
  t: number,
): { x: number; y: number; z: number; echelle: number; fini: boolean } {
  const u = borne(t / DUREE_JAILLIT, 0, 1);
  const [ex, ez] = c.sortie;
  const y0 = c.hauteur * 0.45;
  const bond = c.hauteur * 0.5 + 0.7;
  return {
    x: c.x + (ex - c.x) * u,
    z: c.z + (ez - c.z) * u,
    y: y0 * (1 - u) + 4 * bond * u * (1 - u),
    echelle: 0.6 + 0.4 * Math.min(1, u * 2.5),
    fini: u >= 1,
  };
}

/** Durée de la sortie de Chocolat (ratée) : elle sort toute seule, tranquillement. */
export const DUREE_SORTIE = 0.9;

/**
 * Chocolat sort toute seule de la cachette `c` (temps écoulé), `t` s après la fin : de
 * l'ouverture à son point de sortie dans l'enclos en grandissant, puis elle rigole (se dandine
 * et sautille).
 */
export function poseSortie(
  c: CachetteEnScene,
  t: number,
): { x: number; z: number; echelle: number; rire: number } {
  const u = borne(t / DUREE_SORTIE, 0, 1);
  const [ox, oz] = c.ouverture;
  const [ex, ez] = c.sortie;
  return {
    x: ox + (ex - ox) * u,
    z: oz + (ez - oz) * u,
    echelle: 0.45 + 0.55 * u,
    rire: u >= 1 ? 1 : 0,
  };
}

/**
 * Le petit bout de Chocolat qui dépasse pendant une carotte : posé à l'ouverture de la bonne
 * cachette, un peu dehors, le derrière vers l'entrée (elle regarde le centre de la cachette).
 */
export function poseBout(c: CachetteEnScene): { x: number; z: number; angle: number } {
  const [ox, oz] = c.ouverture;
  const [ex, ez] = c.entree;
  const l = Math.hypot(ex - ox, ez - oz) || 1;
  const dehors = 0.12;
  return {
    x: ox + ((ex - ox) / l) * dehors,
    z: oz + ((ez - oz) / l) * dehors,
    angle: Math.atan2(c.x - ox, c.z - oz),
  };
}

// --- Brins de paille (confettis) --------------------------------------------------------------

/** Hasard fixe dans [0, 1[ (pas de Math.random : même gerbe à chaque fois). */
export function hache(n: number, k: number): number {
  const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Durée de vie d'un brin de paille. */
export const VIE_BRIN = 1.15;
const GRAVITE = 7;

/**
 * Le brin n° `n` d'une gerbe de force `force` (1 : jaillissement, 0,5 : « pouf » d'une botte),
 * `age` s après : position relative au point de départ, rotation, visible. Jamais de NaN.
 */
export function brin(
  n: number,
  age: number,
  force: number,
): { x: number; y: number; z: number; rx: number; rz: number; visible: boolean } {
  if (!(age >= 0) || age >= VIE_BRIN) return { x: 0, y: 0, z: 0, rx: 0, rz: 0, visible: false };
  const a = hache(n, 1) * Math.PI * 2;
  const vh = (0.6 + hache(n, 2) * 1.1) * force;
  const vy = (2.2 + hache(n, 3) * 1.8) * force;
  const y = vy * age - 0.5 * GRAVITE * age * age;
  return {
    x: Math.cos(a) * vh * age,
    y: Math.max(y, -0.5),
    z: Math.sin(a) * vh * age,
    rx: age * (5 + hache(n, 4) * 7),
    rz: a + age * 3,
    visible: y > -0.4,
  };
}

// --- Cadrage de la caméra pendant la partie --------------------------------------------------

/** Hauteur de la clôture (à montrer en entier) dans le cadrage de la partie. */
const HAUT_CLOTURE_CADRAGE = 0.6;

/**
 * Place gardée en haut de l'écran (px CSS) pour le bandeau de l'interface (ui/CacheCache.tsx) :
 * le bandeau « Où est Chocolat ? » pendant la partie, la carte de fin (plus haute) après.
 */
export const RESERVE_HAUT_JEU = 100;
export const RESERVE_HAUT_FIN = 240;
export const RESERVE_BAS = 20;
/**
 * Sur téléphone (écran en hauteur), la partie se joue d'un peu plus haut : 34° depuis la
 * verticale au lieu de 50°, la ferme remplit mieux l'écran et la cabane cache moins les bottes.
 */
export const POLAIRE_JEU_PORTRAIT = (34 * Math.PI) / 180;

/**
 * Les points que la caméra montre en entier pendant la partie : les coins de la clôture (au sol
 * et en haut des poteaux) et le haut de chaque cachette (cabane comprise, son toit aussi).
 */
export function pointsCadrage(
  cachettes: readonly CachetteEnScene[],
  l: Limites,
): Array<[number, number, number]> {
  const points: Array<[number, number, number]> = [];
  for (const x of [l.xMin, l.xMax]) {
    for (const z of [l.zMin, l.zMax]) {
      points.push([x, 0, z], [x, HAUT_CLOTURE_CADRAGE, z]);
    }
  }
  for (const c of cachettes) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) points.push([c.x + sx * c.dx, c.hauteur, c.z + sz * c.dz]);
    }
  }
  return points;
}

/** Pendant la démo, la caméra montre au moins cette part de l'enclos (en largeur et profondeur). */
export const PART_ENCLOS_DEMO = 0.85;

/**
 * Points que la caméra montre pendant la course de la démo, plus près que pendant la partie : un
 * rectangle au sol autour de `depart` (là d'où part Chocolat, s'il est connu) et des cachettes
 * de la course (détour, puis la bonne), d'au moins
 * `part` de l'enclos dans chaque sens (Chocolat part d'ailleurs dans l'enclos, et il faut pouvoir
 * situer la cachette dans la ferme), gardé dans la clôture.
 */
export function pointsCadrageDemo(
  cachettes: readonly CachetteEnScene[],
  parcours: readonly number[],
  l: Limites,
  depart: Point | null = null,
  part = PART_ENCLOS_DEMO,
): Array<[number, number, number]> {
  const dans = parcours
    .map((i) => cachettes[i])
    .filter((c) => c !== undefined)
    .map((c) => ({ x: c.x, z: c.z, dx: c.dx, dz: c.dz, hauteur: c.hauteur }));
  if (depart) dans.push({ x: depart[0], z: depart[1], dx: 0.5, dz: 0.5, hauteur: 0.5 });
  if (dans.length === 0) return [];
  const intervalle = (a0: number, a1: number, b0: number, b1: number) => {
    const min = (b1 - b0) * part;
    let lo = a0;
    let hi = a1;
    if (hi - lo < min) {
      const m = (lo + hi) / 2;
      lo = m - min / 2;
      hi = m + min / 2;
    }
    // Gardé dans la clôture (décalé, pas rétréci).
    if (lo < b0) [lo, hi] = [b0, hi + (b0 - lo)];
    if (hi > b1) [lo, hi] = [lo - (hi - b1), b1];
    return [Math.max(lo, b0), Math.min(hi, b1)] as const;
  };
  const [x0, x1] = intervalle(
    Math.min(...dans.map((c) => c.x - c.dx)),
    Math.max(...dans.map((c) => c.x + c.dx)),
    l.xMin,
    l.xMax,
  );
  const [z0, z1] = intervalle(
    Math.min(...dans.map((c) => c.z - c.dz)),
    Math.max(...dans.map((c) => c.z + c.dz)),
    l.zMin,
    l.zMax,
  );
  const haut = Math.max(...dans.map((c) => c.hauteur));
  const points: Array<[number, number, number]> = [];
  for (const x of [x0, x1]) for (const z of [z0, z1]) points.push([x, 0, z], [x, haut, z]);
  return points;
}

/** Réserve du haut de l'écran selon la phase (la carte de fin est plus haute que le bandeau). */
export function reserveHaut(phase: EtatCacheCacheScene['phase']): number {
  return phase === 'trouvee' || phase === 'ratee' ? RESERVE_HAUT_FIN : RESERVE_HAUT_JEU;
}
