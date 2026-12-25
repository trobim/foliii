/**
 * Plan du marché du village (J3) : la barrière et son portillon, le chemin où attendent les
 * villageois, la place de la cabane (à tous ses niveaux) et le trajet d'un cochon d'Inde
 * confié. Module pur (pas de Three.js) : testé seul. La mangeoire et l'abreuvoir n'ont plus de
 * place fixe : ils suivent `ferme.disposition` (placementScene.ts).
 *
 * Repères (voir plan.ts) : la caméra regarde depuis (+x, +y, +z). Le portillon est sur la
 * clôture de devant (z = cloture.zMax), à la case du portillon de game-core (`portillonDe`) ; le
 * chemin du village longe les deux côtés de devant de l'île, sur la bande ajoutée : la route suit
 * le bord extérieur du rectangle de la ferme (extensions comprises). Tout dérive de la forme de la
 * ferme : `marcheDe(taille, bandes)`.
 */
import type { BandesScene } from './formeScene';
import { BANDE_VILLAGE, planDe, type PlanFerme } from './plan';
import { portailSur } from './horizonPlan';
import { entreeDans, sortieDe, type PosePorte } from './portePlan';

type Point = readonly [number, number];

/** Bordure d'herbe laissée entre le chemin pavé et le bord de l'île. */
export const BORD_HERBE = 0.5;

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
  /** Le portillon : la section `cloture.porte` de la clôture de devant. */
  portillon: { x0: number; x1: number; z: number; hauteur: number };
  /** Milieu du portillon (x). */
  milieuPortillon: number;
  /**
   * Chemin du village (décision de Fabio, 12 décembre 2026) : sur la bande ajoutée à l'île, un
   * chemin pavé va du coin gauche de l'île (porte d'arrivée) au coin droit (porte de départ) en
   * passant par le coin de devant. Les villageois attendent devant le portillon, côté clôture,
   * et marchent au milieu de la bande (l'allée).
   */
  cheminVillage: { devant: Zone; cote: Zone; arriere: Zone; gauche: Zone };
  /** Allée où marchent les villageois devant la ferme : le milieu de la bande (z). */
  allee: number;
  /** Allée sur le côté droit (à l'écran) de la ferme : le milieu de la bande (x). */
  alleeCote: number;
  /**
   * Les deux portes magiques (briques 2 × 2 au bout du chemin, voir portePlan.ts) : on arrive par
   * celle du coin gauche (son avant regarde vers +x, le long du chemin), on repart par celle du
   * coin droit (son avant regarde vers +z, vers le coin de devant).
   */
  porteArrivee: PosePorte;
  porteDepart: PosePorte;
  /** Places des villageois qui attendent (voir PLACES_VILLAGEOIS_DEPART), puis une de secours. */
  placesVillageois: readonly Point[];
}

/**
 * Places des villageois qui attendent sur la ferme de départ, dans l'ordre d'arrivée (3 au plus,
 * MARCHE.maxQuiAttendent), puis une place de secours. Quand la ferme grandit, elles reculent
 * avec la clôture de devant (bord avant du rectangle de la ferme) et restent autour du portillon.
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
  const { ile, cloture, rect } = f;
  const pas = (cloture.xMax - cloture.xMin) / cloture.colonnes;
  const portillon = {
    /** Poteau des gonds (gauche à l'écran). */
    x0: cloture.xMin + cloture.porte * pas,
    x1: cloture.xMin + (cloture.porte + 1) * pas,
    z: cloture.zMax,
    /** Hauteur des deux grands poteaux et de l'arche. */
    hauteur: 1.05,
  };
  // La route des villageois fait tout le tour de la ferme (choix de Fabio, 19 décembre 2026).
  const { interieur: dedans, route } = ile;
  const cheminVillage = {
    devant: { xMin: route.xMin, xMax: route.xMax, zMin: dedans.zMax, zMax: route.zMax },
    cote: { xMin: dedans.xMax, xMax: route.xMax, zMin: route.zMin, zMax: route.zMax },
    arriere: { xMin: route.xMin, xMax: route.xMax, zMin: route.zMin, zMax: dedans.zMin },
    gauche: { xMin: route.xMin, xMax: dedans.xMin, zMin: route.zMin, zMax: route.zMax },
  };
  const allee = dedans.zMax + BANDE_VILLAGE / 2;
  const alleeCote = dedans.xMax + BANDE_VILLAGE / 2;
  // Monde en cercle (Fabio, 25 décembre 2026) : UN seul portail en pierre pour les villageois,
  // au milieu du côté gauche, au bord du pré. Ils en sortent et y rentrent.
  const porteArrivee: PosePorte = portailSur(ile, 'gauche');
  const porteDepart: PosePorte = porteArrivee;
  // Les places suivent la clôture de devant (z) ; elles restent autour du portillon (x).
  const recul = rect.zMax - TAILLE_DEPART_DEMI;
  const decaleX = f.forme.portillon.i - PORTILLON_DEPART_I;

  return {
    ferme: f,
    portillon,
    milieuPortillon: (portillon.x0 + portillon.x1) / 2,
    cheminVillage,
    allee,
    alleeCote,
    porteArrivee,
    porteDepart,
    placesVillageois: PLACES_VILLAGEOIS_DEPART.map(([x, z]) => [x + decaleX, z + recul] as const),
  };
}

/** Bord de devant de la ferme de départ (z), et colonne de son portillon (DECOR_PAR_TAILLE). */
const TAILLE_DEPART_DEMI = 4;
const PORTILLON_DEPART_I = 4;

const MARCHES = new Map<PlanFerme, PlanMarche>();

/** Le marché du village d'une ferme de côté `taille` avec ces bandes, calculé une seule fois. */
export function marcheDe(taille?: number, bandes?: BandesScene): PlanMarche {
  const f = planDe(taille, bandes);
  let m = MARCHES.get(f);
  if (!m) {
    m = construireMarche(f);
    MARCHES.set(f, m);
  }
  return m;
}

/** Écart minimal à l'écran (unités, le long de la droite de la caméra) entre deux places. */
export const ECART_ECRAN_VILLAGEOIS = 1.35;

/** Position d'un point le long de la droite de l'écran (caméra qui regarde selon (-1, -1)). */
export function versLaDroite(p: Point): number {
  return (p[0] - p[1]) / Math.SQRT2;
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
 * Du devant du portail des villageois à l'allée : tout droit jusqu'à la route du côté gauche, puis
 * le long de cette route jusqu'à l'allée de devant.
 */
function versAllee(m: PlanMarche): Point[] {
  const x = m.ferme.ile.route.xMin + BANDE_VILLAGE / 2;
  return [
    [x, m.porteArrivee.z],
    [x, m.allee],
  ];
}

/**
 * Arrivée d'un villageois : il sort du portail (de derrière lui, caché), rejoint la route, suit
 * l'allée, puis rejoint sa place.
 */
export function trajetArrivee(place: Point, m: PlanMarche): Point[] {
  return [...sortieDe(m.porteArrivee), ...versAllee(m), [place[0], m.allee], place];
}

/**
 * Départ d'un villageois : de sa place à l'allée, puis le long de l'allée jusqu'au portail par
 * lequel il est arrivé, dans lequel il rentre (et disparaît derrière).
 */
export function trajetDepart(place: Point, m: PlanMarche): Point[] {
  return [place, [place[0], m.allee], ...versAllee(m).reverse(), ...entreeDans(m.porteDepart)];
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
