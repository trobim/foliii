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
 * z de, z à). Les villageois y attendent et s'y promènent. Il file assez loin des deux côtés du
 * portillon pour que trois villageois tiennent côte à côte sans se cacher, vus de la caméra.
 */
export const PARVIS = {
  xMin: -0.95,
  xMax: TAILLE / 2 - 0.05,
  zMin: TAILLE / 2 - 0.15,
  zMax: 5.45,
} as const;

/** Allée (le long du bord du parvis, côté caméra) où marchent les villageois. */
export const ALLEE = 5.12;

/**
 * Places des villageois qui attendent, dans l'ordre d'arrivée (3 au plus, MARCHE.maxQuiAttendent),
 * puis une place de secours.
 *
 * La caméra regarde selon (-1, -1) : à l'écran, la droite est la direction (+x, -z) et la
 * profondeur (+x, +z). Le long de la clôture (x seul), deux villageois glissent donc autant en
 * profondeur qu'à droite, et la tête du plus proche cachait le suivant. Les trois places sont
 * écartées d'au moins ECART_ECRAN_VILLAGEOIS le long de la droite de l'écran (1,2 unité pour le
 * plus large, le chapeau de Mamie Rose, plus une marge ; zones d'appui de 1,24 sans chevauchement) : au milieu, tout à droite (contre
 * la clôture, au coin), et à gauche du portillon (pas plus loin : le bord gauche de l'écran est
 * proche sur téléphone). Le portillon reste dégagé.
 */
export const PLACES_VILLAGEOIS: readonly Point[] = [
  [1.75, 4.37],
  [3.6, 4.28],
  [-0.15, 4.4],
  // Place de secours, devant : un villageois arrive pendant qu'un autre attend encore le cochon
  // d'Inde qu'on vient de lui confier (rare et bref).
  [2.7, 5.0],
];

/** Écart minimal à l'écran (unités, le long de la droite de la caméra) entre deux places. */
export const ECART_ECRAN_VILLAGEOIS = 1.35;

/** Position d'un point le long de la droite de l'écran (caméra qui regarde selon (-1, -1)). */
export function versLaDroite(p: Point): number {
  return (p[0] - p[1]) / Math.SQRT2;
}

/** Bout du parvis par où les villageois arrivent et repartent (vers le village), à gauche. */
export const ENTREE_VILLAGE: Point = [PARVIS.xMin + 0.3, ALLEE];

/** Emplacement d'un achat : centre, demi-largeur (x), demi-profondeur (z), place du panneau. */
export interface EmplacementPlan {
  readonly x: number;
  readonly z: number;
  readonly dx: number;
  readonly dz: number;
  /** Décalage du petit panneau en bois par rapport au centre (x, z). */
  readonly panneau: Point;
}

/**
 * Coin repas, au fond à droite de l'enclos, entre le nid et la clôture de droite (là où la
 * caméra de départ le voit bien, au milieu de la moitié droite de l'écran). Avant l'achat, la
 * botte de foin et la gamelle (FOIN, GAMELLE) sont posées sur l'emplacement de la mangeoire et
 * le petit biberon (BIBERON) sur celui de l'abreuvoir ; une fois achetés, la grande mangeoire et
 * le gros abreuvoir les remplacent.
 *
 * La mangeoire est une grande auge, longue d'une fois et demie un cochon d'Inde adulte (long
 * côté selon x), juste derrière l'enclos ; le gros abreuvoir, haut, est derrière elle, contre la
 * clôture du fond : vu de la caméra, il dépasse au-dessus de l'auge, aucun ne cache l'autre.
 */
export const MANGEOIRE: EmplacementPlan = {
  x: 2.15,
  z: -1.97,
  dx: 0.95,
  dz: 0.7,
  // À droite de l'auge, contre la clôture de droite.
  panneau: [1.15, 0.25],
};
export const ABREUVOIR: EmplacementPlan = {
  x: 1.5,
  z: -3.2,
  dx: 0.5,
  dz: 0.5,
  // À droite, contre la clôture du fond (à gauche, il toucherait le nid).
  panneau: [0.85, -0.1],
};

/** Petit panneau en bois d'un emplacement (x, z). */
export function panneauDe(e: EmplacementPlan): Point {
  return [e.x + e.panneau[0], e.z + e.panneau[1]];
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
