/**
 * Plan du marché du village (J3) : la barrière et son portillon, le parvis où attendent les
 * villageois, les emplacements de la mangeoire et de l'abreuvoir, l'annexe de la cabane
 * agrandie, et le trajet d'un cochon d'Inde confié. Module pur (pas de Three.js) : testé seul.
 *
 * Repères (voir plan.ts) : la caméra regarde depuis (+x, +y, +z). Le portillon est sur la
 * clôture de devant (z = CLOTURE.bord), au milieu de l'écran ; le parvis du village dépasse un
 * peu de l'île juste devant, côté caméra.
 */
import { CABANE, CACTUS, CLOTURE, NID, TAILLE } from './plan';

type Point = readonly [number, number];

/** Pas entre deux poteaux de la clôture. */
const PAS_CLOTURE = (2 * CLOTURE.bord) / (CLOTURE.poteaux - 1);

/** Le portillon : entre les poteaux `porteDevant` et `porteDevant + 1` de la clôture de devant. */
export const PORTILLON = {
  /** Poteau des gonds (gauche à l'écran). */
  x0: -CLOTURE.bord + CLOTURE.porteDevant * PAS_CLOTURE,
  x1: -CLOTURE.bord + (CLOTURE.porteDevant + 1) * PAS_CLOTURE,
  z: CLOTURE.bord,
  /** Hauteur des deux grands poteaux et de l'arche. */
  hauteur: 1.05,
} as const;

/** Milieu du portillon (x). */
export const MILIEU_PORTILLON = (PORTILLON.x0 + PORTILLON.x1) / 2;

/**
 * Parvis du village : dalle de chemin arrondie collée à l'île, devant le portillon (x de, x à,
 * z de, z à). Les villageois y attendent et s'y promènent.
 */
export const PARVIS = {
  xMin: -0.75,
  xMax: TAILLE / 2 - 0.05,
  zMin: TAILLE / 2 - 0.15,
  zMax: 5.3,
} as const;

/** Allée (le long du bord du parvis, côté caméra) où marchent les villageois. */
export const ALLEE = 5.02;

/**
 * Places des villageois qui attendent, dans l'ordre d'arrivée (3 au plus, MARCHE.maxQuiAttendent),
 * puis une place de secours :
 * à droite du portillon, en léger escalier pour que les bulles ne cachent pas les visages. Le
 * portillon reste dégagé.
 */
export const PLACES_VILLAGEOIS: readonly Point[] = [
  [MILIEU_PORTILLON + 1.0, 4.72],
  [MILIEU_PORTILLON + 2.05, 4.48],
  [MILIEU_PORTILLON + 3.0, 4.3],
  // Place de secours, à gauche du portillon : un villageois arrive pendant qu'un autre attend
  // encore le cochon d'Inde qu'on vient de lui confier.
  [MILIEU_PORTILLON - 0.95, 4.62],
];

/** Bout du parvis par où les villageois arrivent et repartent (vers le village), à gauche. */
export const ENTREE_VILLAGE: Point = [PARVIS.xMin + 0.3, ALLEE];

/**
 * Emplacements des achats près de la cabane, dans la bande libre entre la cabane, le chemin et
 * le cactus (hors de l'enclos) : centre, demi-largeur (x), demi-profondeur (z).
 */
export const MANGEOIRE = { x: -3.32, z: -0.42, dx: 0.36, dz: 0.5 } as const;
export const ABREUVOIR = { x: -3.32, z: -1.3, dx: 0.3, dz: 0.26 } as const;

/** Petit panneau en bois de chaque emplacement : devant à droite du contour (vers la caméra). */
export function panneauDe(e: { x: number; z: number; dx: number; dz: number }): Point {
  return [e.x + e.dx + 0.12, e.z + e.dz * 0.4];
}

/**
 * Annexe de la cabane agrandie : petite aile ronde collée au côté droit de la cabane, entre
 * elle et le nid (centre, demi-largeur, demi-profondeur, hauteur des murs).
 */
export const ANNEXE = {
  x: CABANE.x + 1.2,
  z: CABANE.z - 0.45,
  dx: 0.3,
  dz: 0.46,
  hauteur: 0.72,
} as const;

/** Rectangle occupé par la cabane (comme dans ambiancePlan) : x de, x à, z de, z à. */
export const RECT_CABANE = [
  CABANE.x - 1.45,
  CABANE.x + 1.45,
  CABANE.z - 1.25,
  CABANE.z + 1.25,
] as const;

/** Obstacles ronds du décor que les achats ne doivent pas chevaucher (x, z, rayon). */
export const OBSTACLES: ReadonlyArray<readonly [number, number, number]> = [
  [CACTUS.x, CACTUS.z, 0.6],
  [NID.x, NID.z, NID.rayon],
];

/* ============================================================================
 * Trajets (marche des villageois, cochon d'Inde confié)
 * ========================================================================== */

/** Longueur d'une ligne brisée. */
export function longueur(points: readonly Point[]): number {
  let l = 0;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1]!;
    const b = points[k]!;
    l += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return l;
}

/**
 * Point à la distance `d` le long de la ligne brisée, et direction de marche (angle autour de y,
 * même convention que les cochons d'Inde : atan2(dx, dz)). Écrit dans `sortie` (sans allocation).
 * `d` est borné entre 0 et la longueur ; jamais de NaN, même pour une ligne d'un seul point.
 */
export function pointSur(
  points: readonly Point[],
  d: number,
  sortie: { x: number; z: number; angle: number },
): { x: number; z: number; angle: number } {
  const premier = points[0] ?? [0, 0];
  sortie.x = premier[0];
  sortie.z = premier[1];
  let reste = Number.isFinite(d) ? Math.max(0, d) : 0;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1]!;
    const b = points[k]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-9) continue;
    sortie.angle = Math.atan2(b[0] - a[0], b[1] - a[1]);
    if (reste <= l) {
      sortie.x = a[0] + ((b[0] - a[0]) * reste) / l;
      sortie.z = a[1] + ((b[1] - a[1]) * reste) / l;
      return sortie;
    }
    reste -= l;
    sortie.x = b[0];
    sortie.z = b[1];
  }
  return sortie;
}

/** Arrivée d'un villageois : du bout du parvis, le long de l'allée, jusqu'à sa place. */
export function trajetArrivee(place: Point): Point[] {
  return [ENTREE_VILLAGE, [place[0], ALLEE], place];
}

/** Départ d'un villageois : de sa place à l'allée, puis vers le village. */
export function trajetDepart(place: Point): Point[] {
  return [place, [place[0], ALLEE], ENTREE_VILLAGE];
}

/**
 * Trajet d'un cochon d'Inde confié : de là où il est jusqu'au portillon (côté ferme), il le
 * franchit, puis rejoint le villageois sur le parvis (à sa gauche).
 */
export function trajetCochonConfie(depart: Point, place: Point): Point[] {
  const x = MILIEU_PORTILLON;
  return [
    depart,
    [x, PORTILLON.z - 0.7],
    [x, PORTILLON.z + 0.45],
    [place[0] - 0.6, place[1] + 0.25],
  ];
}

/** Vitesses (unités par seconde) et durées (secondes) des animations du marché. */
export const MARCHE_ANIM = {
  /** Un villageois marche tranquillement. */
  pasVillageois: 1.1,
  /** Le cochon d'Inde confié trottine joyeusement. */
  trotCochon: 1.9,
  /** Apparition (petit ressort) et disparition en douceur au bout du parvis. */
  apparition: 0.5,
  disparition: 0.6,
} as const;

/**
 * Durée conseillée (ms) pendant laquelle l'interface garde un départ dans `departs` : le plus
 * long trajet du cochon d'Inde confié, puis le départ avec le villageois, plus une marge. La
 * scène joue de toute façon chaque départ jusqu'au bout, une seule fois.
 */
export const DUREE_DEPART_MS = 12_000;
