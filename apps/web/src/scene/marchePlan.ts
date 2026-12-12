/**
 * Plan du marché du village (J3) : la barrière et son portillon, le chemin où attendent les
 * villageois, les emplacements de la mangeoire et de l'abreuvoir, la place de la cabane (à tous
 * ses niveaux) et le trajet d'un cochon d'Inde confié. Module pur (pas de Three.js) : testé seul.
 *
 * Repères (voir plan.ts) : la caméra regarde depuis (+x, +y, +z). Le portillon est sur la
 * clôture de devant (z = CLOTURE.bord), au milieu de l'écran ; le chemin du village longe les
 * deux côtés de devant de l'île, sur la bande ajoutée (ILE).
 */
import { rectCabanes } from './cabaneScene';
import { BANDE_VILLAGE, CACTUS, CLOTURE, ILE, NID, TAILLE, hasardFixe } from './plan';
import { PORTE, entreeDans, sortieDe, type PosePorte } from './portePlan';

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

/** Bordure d'herbe laissée entre le chemin pavé et le bord de l'île. */
export const BORD_HERBE = 0.5;

/**
 * Chemin du village (décision de Fabio, 12 décembre 2026) : sur la bande ajoutée à l'île (voir
 * ILE dans plan.ts), un chemin pavé va du coin gauche de l'île (porte d'arrivée) au coin droit
 * (porte de départ) en passant par le coin de devant. Les villageois attendent devant le
 * portillon, côté clôture, et marchent au milieu de la bande (l'allée).
 */
export const CHEMIN_VILLAGE = {
  /** Pavés de devant : toute la largeur de l'île, une bordure d'herbe côté vide. */
  devant: {
    xMin: ILE.xMin,
    xMax: ILE.xMax - BORD_HERBE,
    zMin: TAILLE / 2,
    zMax: ILE.zMax - BORD_HERBE,
  },
  /** Pavés de droite (à l'écran) : toute la profondeur de l'île. */
  cote: {
    xMin: TAILLE / 2,
    xMax: ILE.xMax - BORD_HERBE,
    zMin: ILE.zMin,
    zMax: ILE.zMax - BORD_HERBE,
  },
} as const;

/** Allée où marchent les villageois : le milieu de la bande (z devant, x sur le côté). */
export const ALLEE = TAILLE / 2 + BANDE_VILLAGE / 2;

/**
 * Les deux portes magiques (briques 2 × 2 au bout du chemin, voir portePlan.ts) : on arrive par
 * celle du coin gauche (son avant regarde vers +x, le long du chemin), on repart par celle du coin
 * droit (son avant regarde vers +z, vers le coin de devant).
 */
export const PORTE_ARRIVEE: PosePorte = {
  x: ILE.xMin + BANDE_VILLAGE / 2,
  z: ALLEE,
  angle: Math.PI / 2,
};
export const PORTE_DEPART: PosePorte = { x: ALLEE, z: ILE.zMin + BANDE_VILLAGE / 2, angle: 0 };

/** Un pavé du chemin du village : centre, largeur, profondeur, rotation, teinte (0 à 2). */
export interface Pave {
  x: number;
  z: number;
  l: number;
  p: number;
  a: number;
  k: number;
}

/** Pas de la grille des pavés : 4 pavés par case, toujours alignés sur la grille de l'île. */
const PAS_PAVE = 0.5;

/** Vrai si (x, z) est sous une des deux portes (leur socle porte déjà son propre sol). */
function sousUnePorte(x: number, z: number): boolean {
  return [PORTE_ARRIVEE, PORTE_DEPART].some(
    (p) => Math.abs(x - p.x) < PORTE.cases / 2 && Math.abs(z - p.z) < PORTE.cases / 2,
  );
}

/** Pavés du chemin du village : centre, taille et petite rotation (toujours les mêmes). */
export const PAVES: ReadonlyArray<Pave> = (() => {
  const res: Pave[] = [];
  const vus = new Set<string>();
  for (const zone of [CHEMIN_VILLAGE.devant, CHEMIN_VILLAGE.cote]) {
    for (let x = zone.xMin + PAS_PAVE / 2; x < zone.xMax; x += PAS_PAVE) {
      for (let z = zone.zMin + PAS_PAVE / 2; z < zone.zMax; z += PAS_PAVE) {
        const cle = `${x.toFixed(2)}|${z.toFixed(2)}`;
        if (vus.has(cle) || sousUnePorte(x, z)) continue;
        vus.add(cle);
        const h = hasardFixe(x * 3.1 + 7, z * 2.3 + 11);
        res.push({
          x: x + (h - 0.5) * 0.05,
          z: z + (hasardFixe(z * 1.7, x * 4.1) - 0.5) * 0.05,
          l: 0.4 + h * 0.05,
          p: 0.4 + (1 - h) * 0.05,
          a: (h - 0.5) * 0.25,
          k: Math.floor(h * 97) % 3,
        });
      }
    }
  }
  return res;
})();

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

/**
 * Emplacements des achats, sur la bande libre à gauche du chemin (hors de l'enclos) : centre,
 * demi-largeur (x), demi-profondeur (z). La mangeoire entre la cabane et le cactus, l'abreuvoir
 * juste devant le cactus : les grandes cabanes (niveaux 2 à 4) avancent jusqu'à z ≈ -1,3 et
 * recouvraient l'ancienne place de l'abreuvoir (z = -1,3) et sa zone d'appui.
 */
export const MANGEOIRE = { x: -3.32, z: -0.42, dx: 0.36, dz: 0.5 } as const;
export const ABREUVOIR = { x: -3.32, z: 1.63, dx: 0.3, dz: 0.26 } as const;

/** Petit panneau en bois de chaque emplacement : devant à droite du contour (vers la caméra). */
export function panneauDe(e: { x: number; z: number; dx: number; dz: number }): Point {
  return [e.x + e.dx + 0.2, e.z + e.dz * 0.4];
}

/**
 * Zone d'appui au sol d'un emplacement : le contour et son panneau, un peu plus larges (doigts
 * d'enfant). Centre (x, z), largeur (x) et profondeur (z).
 */
export function zoneEmplacement(e: { x: number; z: number; dx: number; dz: number }): {
  x: number;
  z: number;
  largeur: number;
  profondeur: number;
} {
  const [px] = panneauDe(e);
  const largeur = Math.max(e.x + e.dx, px + 0.38) - (e.x - e.dx) + 0.2;
  return { x: e.x - e.dx - 0.1 + largeur / 2, z: e.z, largeur, profondeur: e.dz * 2 + 0.3 };
}

/**
 * Rectangle occupé par la cabane, à tous ses niveaux et zone d'appui comprise (x de, x à, z de,
 * z à) : les emplacements restent en dehors.
 */
export const RECT_CABANE = rectCabanes();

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

/**
 * Arrivée d'un villageois : il sort de la porte du coin gauche (de derrière elle, caché), suit
 * l'allée, puis rejoint sa place.
 */
export function trajetArrivee(place: Point): Point[] {
  return [...sortieDe(PORTE_ARRIVEE), [place[0], ALLEE], place];
}

/**
 * Départ d'un villageois : de sa place à l'allée, le long du chemin jusqu'au coin de devant, puis
 * sur le côté jusqu'à la porte du coin droit, dans laquelle il rentre (et disparaît derrière).
 */
export function trajetDepart(place: Point): Point[] {
  return [place, [place[0], ALLEE], [ALLEE, ALLEE], ...entreeDans(PORTE_DEPART)];
}

/**
 * Trajet d'un cochon d'Inde confié : de là où il est jusqu'au portillon (côté ferme), il le
 * franchit, puis rejoint le villageois sur le chemin (à sa gauche).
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
} as const;

/**
 * Durée conseillée (ms) pendant laquelle l'interface garde un départ dans `departs` : le plus
 * long trajet du cochon d'Inde confié, puis le départ avec le villageois, plus une marge. La
 * scène joue de toute façon chaque départ jusqu'au bout, une seule fois.
 */
export const DUREE_DEPART_MS = 24_000;
