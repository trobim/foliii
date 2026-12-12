/**
 * Plan du marché du village (J3) : la barrière et son portillon, le chemin où attendent les
 * villageois, les emplacements de la mangeoire et de l'abreuvoir, la place de la cabane (à tous
 * ses niveaux) et le trajet d'un cochon d'Inde confié. Module pur (pas de Three.js) : testé seul.
 *
 * Repères (voir plan.ts) : la caméra regarde depuis (+x, +y, +z). Le portillon est sur la
 * clôture de devant (z = cloture.bord), au milieu ; le chemin du village longe les deux côtés de
 * devant de l'île, sur la bande ajoutée. Tout dérive de la taille de la ferme : `marcheDe(taille)`.
 */
import { BANDE_VILLAGE, hasardFixe, planDe, type PlanFerme } from './plan';
import { PORTE, entreeDans, sortieDe, type PosePorte } from './portePlan';

type Point = readonly [number, number];

/** Bordure d'herbe laissée entre le chemin pavé et le bord de l'île. */
export const BORD_HERBE = 0.5;

/** Un pavé du chemin du village : centre, largeur, profondeur, rotation, teinte (0 à 2). */
export interface Pave {
  x: number;
  z: number;
  l: number;
  p: number;
  a: number;
  k: number;
}

/** Un emplacement d'achat : centre, demi-largeur (x), demi-profondeur (z). */
export interface Emplacement {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

/** Un rectangle du chemin pavé (x de, x à, z de, z à). */
interface Zone {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Le marché du village sur une ferme de côté `taille` (voir `marcheDe`). */
export interface PlanMarche {
  ferme: PlanFerme;
  /** Le portillon : entre les poteaux `porteDevant` et `porteDevant + 1` de la clôture de devant. */
  portillon: { x0: number; x1: number; z: number; hauteur: number };
  /** Milieu du portillon (x). */
  milieuPortillon: number;
  /**
   * Chemin du village (décision de Fabio, 12 décembre 2026) : sur la bande ajoutée à l'île, un
   * chemin pavé va du coin gauche de l'île (porte d'arrivée) au coin droit (porte de départ) en
   * passant par le coin de devant. Les villageois attendent devant le portillon, côté clôture,
   * et marchent au milieu de la bande (l'allée).
   */
  cheminVillage: { devant: Zone; cote: Zone };
  /** Allée où marchent les villageois : le milieu de la bande (z devant, x sur le côté). */
  allee: number;
  /**
   * Les deux portes magiques (briques 2 × 2 au bout du chemin, voir portePlan.ts) : on arrive par
   * celle du coin gauche (son avant regarde vers +x, le long du chemin), on repart par celle du
   * coin droit (son avant regarde vers +z, vers le coin de devant).
   */
  porteArrivee: PosePorte;
  porteDepart: PosePorte;
  /** Pavés du chemin du village : centre, taille et petite rotation (toujours les mêmes). */
  paves: ReadonlyArray<Pave>;
  /** Places des villageois qui attendent (voir PLACES_VILLAGEOIS_DEPART), puis une de secours. */
  placesVillageois: readonly Point[];
  /**
   * Emplacements des achats, sur la bande libre à gauche du chemin (hors de l'enclos), le long
   * de la clôture de gauche : la mangeoire entre la cabane et le cactus, l'abreuvoir juste
   * devant le cactus. La cabane (coin du fond) ne les recouvre à aucun niveau.
   */
  mangeoire: Emplacement;
  abreuvoir: Emplacement;
  /** Obstacles ronds du décor que les achats ne doivent pas chevaucher (x, z, rayon). */
  obstacles: ReadonlyArray<readonly [number, number, number]>;
}

/** Pas de la grille des pavés : 4 pavés par case, toujours alignés sur la grille de l'île. */
const PAS_PAVE = 0.5;

/**
 * Places des villageois qui attendent sur la ferme de départ, dans l'ordre d'arrivée (3 au plus,
 * MARCHE.maxQuiAttendent), puis une place de secours. Quand la ferme grandit, elles reculent
 * avec la clôture de devant (z + d) et restent autour du portillon (x inchangé).
 *
 * La caméra regarde selon (-1, -1) : à l'écran, la droite est la direction (+x, -z) et la
 * profondeur (+x, +z). Le long de la clôture (x seul), deux villageois glissent donc autant en
 * profondeur qu'à droite, et la tête du plus proche cachait le suivant. Les trois places sont
 * écartées d'au moins ECART_ECRAN_VILLAGEOIS le long de la droite de l'écran (1,2 unité pour le
 * plus large, le chapeau de Mamie Rose, plus une marge ; zones d'appui de 1,24 sans chevauchement) : au milieu, tout à droite, et à gauche du portillon (pas plus loin : le bord gauche de l'écran est
 * proche sur téléphone). Le portillon reste dégagé.
 */
const PLACES_VILLAGEOIS_DEPART: readonly Point[] = [
  [1.75, 4.37],
  [3.6, 4.28],
  [-0.15, 4.4],
  // Place de secours, devant : un villageois arrive pendant qu'un autre attend encore le cochon
  // d'Inde qu'on vient de lui confier (rare et bref).
  [2.7, 5.0],
];

function construireMarche(f: PlanFerme): PlanMarche {
  const { ile, cloture, taille, decalage: d } = f;
  const demi = taille / 2;
  const pasCloture = (2 * cloture.bord) / (cloture.poteaux - 1);
  const portillon = {
    /** Poteau des gonds (gauche à l'écran). */
    x0: -cloture.bord + cloture.porteDevant * pasCloture,
    x1: -cloture.bord + (cloture.porteDevant + 1) * pasCloture,
    z: cloture.bord,
    /** Hauteur des deux grands poteaux et de l'arche. */
    hauteur: 1.05,
  };
  const cheminVillage = {
    /** Pavés de devant : toute la largeur de l'île, une bordure d'herbe côté vide. */
    devant: {
      xMin: ile.xMin,
      xMax: ile.xMax - BORD_HERBE,
      zMin: demi,
      zMax: ile.zMax - BORD_HERBE,
    },
    /** Pavés de droite (à l'écran) : toute la profondeur de l'île. */
    cote: { xMin: demi, xMax: ile.xMax - BORD_HERBE, zMin: ile.zMin, zMax: ile.zMax - BORD_HERBE },
  };
  const allee = demi + BANDE_VILLAGE / 2;
  const porteArrivee: PosePorte = { x: ile.xMin + BANDE_VILLAGE / 2, z: allee, angle: Math.PI / 2 };
  const porteDepart: PosePorte = { x: allee, z: ile.zMin + BANDE_VILLAGE / 2, angle: 0 };

  /** Vrai si (x, z) est sous une des deux portes (leur socle porte déjà son propre sol). */
  const sousUnePorte = (x: number, z: number) =>
    [porteArrivee, porteDepart].some(
      (p) => Math.abs(x - p.x) < PORTE.cases / 2 && Math.abs(z - p.z) < PORTE.cases / 2,
    );
  const paves: Pave[] = [];
  const vus = new Set<string>();
  for (const zone of [cheminVillage.devant, cheminVillage.cote]) {
    for (let x = zone.xMin + PAS_PAVE / 2; x < zone.xMax; x += PAS_PAVE) {
      for (let z = zone.zMin + PAS_PAVE / 2; z < zone.zMax; z += PAS_PAVE) {
        const cle = `${x.toFixed(2)}|${z.toFixed(2)}`;
        if (vus.has(cle) || sousUnePorte(x, z)) continue;
        vus.add(cle);
        const h = hasardFixe(x * 3.1 + 7, z * 2.3 + 11);
        paves.push({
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

  return {
    ferme: f,
    portillon,
    milieuPortillon: (portillon.x0 + portillon.x1) / 2,
    cheminVillage,
    allee,
    porteArrivee,
    porteDepart,
    paves,
    placesVillageois: PLACES_VILLAGEOIS_DEPART.map(([x, z]) => [x, z + d] as const),
    // Autour du cactus (qui avance avec le devant de la cabane quand elle grandit).
    mangeoire: { x: -demi + 0.68, z: f.cactus.z - 1.17, dx: 0.36, dz: 0.5 },
    abreuvoir: { x: -demi + 0.68, z: f.cactus.z + 0.88, dx: 0.3, dz: 0.26 },
    obstacles: [
      [f.cactus.x, f.cactus.z, 0.6],
      [f.nid.x, f.nid.z, f.nid.rayon],
    ],
  };
}

const MARCHES = new Map<number, PlanMarche>();

/** Le marché du village d'une ferme de côté `taille`, calculé une seule fois. */
export function marcheDe(taille?: number): PlanMarche {
  const f = planDe(taille);
  let m = MARCHES.get(f.taille);
  if (!m) {
    m = construireMarche(f);
    MARCHES.set(f.taille, m);
  }
  return m;
}

/** Écart minimal à l'écran (unités, le long de la droite de la caméra) entre deux places. */
export const ECART_ECRAN_VILLAGEOIS = 1.35;

/** Position d'un point le long de la droite de l'écran (caméra qui regarde selon (-1, -1)). */
export function versLaDroite(p: Point): number {
  return (p[0] - p[1]) / Math.SQRT2;
}

/** Petit panneau en bois de chaque emplacement : devant à droite du contour (vers la caméra). */
export function panneauDe(e: Emplacement): Point {
  return [e.x + e.dx + 0.2, e.z + e.dz * 0.4];
}

/**
 * Zone d'appui au sol d'un emplacement : le contour et son panneau, un peu plus larges (doigts
 * d'enfant). Centre (x, z), largeur (x) et profondeur (z).
 */
export function zoneEmplacement(e: Emplacement): {
  x: number;
  z: number;
  largeur: number;
  profondeur: number;
} {
  const [px] = panneauDe(e);
  const largeur = Math.max(e.x + e.dx, px + 0.38) - (e.x - e.dx) + 0.2;
  return { x: e.x - e.dx - 0.1 + largeur / 2, z: e.z, largeur, profondeur: e.dz * 2 + 0.3 };
}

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
export function trajetArrivee(place: Point, m: PlanMarche): Point[] {
  return [...sortieDe(m.porteArrivee), [place[0], m.allee], place];
}

/**
 * Départ d'un villageois : de sa place à l'allée, le long du chemin jusqu'au coin de devant, puis
 * sur le côté jusqu'à la porte du coin droit, dans laquelle il rentre (et disparaît derrière).
 */
export function trajetDepart(place: Point, m: PlanMarche): Point[] {
  return [place, [place[0], m.allee], [m.allee, m.allee], ...entreeDans(m.porteDepart)];
}

/**
 * Trajet d'un cochon d'Inde confié : de là où il est jusqu'au portillon (côté ferme), il le
 * franchit, puis rejoint le villageois sur le chemin (à sa gauche).
 */
export function trajetCochonConfie(depart: Point, place: Point, m: PlanMarche): Point[] {
  const x = m.milieuPortillon;
  return [
    depart,
    [x, m.portillon.z - 0.7],
    [x, m.portillon.z + 0.45],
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
