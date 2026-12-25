/**
 * Plan des mondes d'après la Neige (Volcan, puis Jungle et Espace) : la même clairière de 10 × 10
 * cases que le Mont Givre, avec des briques différentes. Module pur (pas de Three.js).
 *
 * Repères (comme montGivrePlan.ts) : la case (i, j) est centrée en x = i − 3,5, z = j − 3,5 ; à
 * l'écran, coin du haut = (0, 0), gauche = (0, 9), droite = (9, 0), devant = (9, 9).
 */
import {
  ILE_GIVRE as ILE,
  caseDe,
  casesBrique,
  centreBrique,
  centreCase,
  type BriqueGivre as Brique,
} from '../montGivrePlan';

export { ILE as ILE_MONDE, centreBrique, centreCase, type Brique };

export type Point = readonly [number, number];

/** Un petit élément d'une case (arbre, rocher). */
export interface Element {
  i: number;
  j: number;
  taille: number;
  tour: number;
}

export interface DefinitionPlan {
  /** L'étendue du milieu (mare de lave…) : on se promène autour, pas dessus. */
  mare: Brique;
  /** Le repaire du héros, son entrée vers +z. */
  repaire: Brique;
  arbres: readonly Element[];
  rochers: readonly Element[];
  /** Places de départ des sauvages (une par sauvage). */
  places: readonly Point[];
}

export interface PlanMonde extends DefinitionPlan {
  /** Où se tient le héros, juste devant son repaire. */
  devant: Point;
  libre: (x: number, z: number) => boolean;
  /** Une promenade : un point libre joignable en ligne droite (`ici` si rien ne convient). */
  prochaineCible: (ici: Point, hasard: () => number) => Point;
}

/** Marge entre un cochon d'Inde (son centre) et le bord ou le décor. */
const MARGE = 0.6;

export function creerPlan(d: DefinitionPlan): PlanMonde {
  const { repaire } = d;
  const seuil: Brique = { ...repaire, j: repaire.j + repaire.profondeur, profondeur: 1 };
  const prises = new Set([
    ...[...d.arbres, ...d.rochers].map((e) => `${e.i},${e.j}`),
    ...casesBrique(d.mare),
    ...casesBrique(repaire),
    ...casesBrique(seuil),
  ]);
  const libre = (x: number, z: number): boolean => {
    if (x < ILE.xMin + MARGE || x > ILE.xMax - MARGE) return false;
    if (z < ILE.zMin + MARGE || z > ILE.zMax - MARGE) return false;
    const { i, j } = caseDe(x, z);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        if (!prises.has(`${i + di},${j + dj}`)) continue;
        const x0 = ILE.xMin + i + di;
        const z0 = ILE.zMin + j + dj;
        const dx = Math.max(x0 - x, 0, x - (x0 + 1));
        const dz = Math.max(z0 - z, 0, z - (z0 + 1));
        if (Math.hypot(dx, dz) < MARGE) return false;
      }
    }
    return true;
  };
  const segmentLibre = (a: Point, b: Point): boolean => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      if (!libre(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
    }
    return true;
  };
  const [rx, rz] = centreBrique(repaire);
  return {
    ...d,
    devant: [rx, rz + repaire.profondeur / 2 + 0.75],
    libre,
    prochaineCible: (ici, hasard) => {
      for (let k = 0; k < 24; k++) {
        // Des petites balades, pas de grandes traversées ; de plus en plus courtes si ça coince.
        const loin = 0.6 + hasard() * (3.4 - k * 0.12);
        const cap = hasard() * Math.PI * 2;
        const x = ici[0] + Math.cos(cap) * loin;
        const z = ici[1] + Math.sin(cap) * loin;
        if (libre(x, z) && segmentLibre(ici, [x, z])) return [x, z];
      }
      return ici;
    },
  };
}

/** Le Val Liane (rendu JUNGLE-0) : le grand arbre au fond, la cascade et sa mare devant lui. */
export const PLAN_JUNGLE = creerPlan({
  mare: { i: 3, j: 4, largeur: 5, profondeur: 3, angle: 0 },
  repaire: { i: 1, j: 1, largeur: 2, profondeur: 2, angle: 0 },
  arbres: [
    { i: 0, j: 5, taille: 1, tour: 0.3 },
    { i: 9, j: 0, taille: 1.1, tour: 2.1 },
    { i: 7, j: 0, taille: 0.85, tour: 4 },
    { i: 0, j: 9, taille: 1.05, tour: 1.2 },
  ],
  rochers: [
    // La cascade tient sur deux cases, au bord de la mare.
    { i: 5, j: 3, taille: 1, tour: 0 },
    { i: 6, j: 3, taille: 1, tour: 0 },
    { i: 9, j: 5, taille: 0.8, tour: 2.4 },
    { i: 6, j: 9, taille: 0.7, tour: 4.2 },
  ],
  places: [
    [-2.4, 2.4],
    [5.3, 3.4],
    [1.4, 4.2],
    [2.4, -2.4],
  ],
});

/** La Baie des Comètes (rendu ESPACE-0) : le cratère d'étoiles au milieu, la fusée derrière. */
export const PLAN_ESPACE = creerPlan({
  mare: { i: 3, j: 4, largeur: 4, profondeur: 3, angle: 0 },
  repaire: { i: 1, j: 1, largeur: 2, profondeur: 2, angle: 0 },
  arbres: [
    { i: 0, j: 4, taille: 1, tour: 0.3 },
    { i: 9, j: 0, taille: 1.1, tour: 2.1 },
    { i: 6, j: 0, taille: 0.8, tour: 4 },
    { i: 0, j: 9, taille: 1.05, tour: 1.2 },
  ],
  rochers: [
    { i: 8, j: 3, taille: 0.8, tour: 0.6 },
    { i: 9, j: 6, taille: 0.7, tour: 2.4 },
    { i: 7, j: 9, taille: 0.75, tour: 4.2 },
    { i: 1, j: 7, taille: 0.6, tour: 1.4 },
  ],
  places: [
    [-1.6, 4.6],
    [4.9, 3.6],
    [1.2, 4.6],
    [2.4, -1.6],
  ],
});

/** Le Mont Braise (rendu VOLCAN-0) : mare de lave au milieu, petit cratère de Mimou devant. */
export const PLAN_VOLCAN = creerPlan({
  mare: { i: 3, j: 2, largeur: 5, profondeur: 3, angle: 0 },
  repaire: { i: 2, j: 6, largeur: 2, profondeur: 2, angle: 0 },
  arbres: [
    { i: 0, j: 0, taille: 1.15, tour: 0.3 },
    { i: 1, j: 1, taille: 0.8, tour: 2.1 },
    { i: 0, j: 3, taille: 0.95, tour: 4 },
    { i: 9, j: 0, taille: 0.9, tour: 1.2 },
    { i: 0, j: 9, taille: 0.85, tour: 5 },
  ],
  rochers: [
    { i: 8, j: 1, taille: 0.8, tour: 0.8 },
    { i: 9, j: 5, taille: 1, tour: 2.4 },
    { i: 7, j: 9, taille: 0.75, tour: 4.2 },
    { i: 0, j: 6, taille: 0.7, tour: 1.7 },
  ],
  places: [
    [1.4, -2.9],
    [4.9, 3.4],
    [-2.4, 0.9],
    [2.4, 2.6],
  ],
});
