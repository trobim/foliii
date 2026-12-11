/**
 * Plan de la Prairie (8 × 8 unités, centrée sur l'origine, x et z de -4 à 4).
 * La caméra isométrique regarde depuis (+x, +y, +z) : le coin (4, 4) est devant,
 * le coin (-4, -4) au fond. Un seul endroit pour placer les choses.
 */

export const TAILLE = 8;

/** Tuiles de chemin (indices de colonne i et de rangée j, de 0 à 7 ; x = i - 3.5). */
export const CHEMIN: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [1, 7],
];

export const CABANE = { x: -2.5, z: -2.85 } as const;
export const CACTUS = { x: -3.15, z: 0.75 } as const;
export const FOIN = { x: 2.75, z: -2.75 } as const;
export const GAMELLE = { x: 1.55, z: -2.35 } as const;
export const BIBERON = { x: 0.35, z: -3.72 } as const;

/** Clôture basse : distance au centre et porte (ouverture) sur le devant, au bout du chemin. */
export const CLOTURE = { bord: 3.85, poteaux: 9, porteDevant: 1 } as const;

/** Zone où les cochons d'Inde se promènent (rectangle sans obstacle). */
export const ENCLOS = { xMin: -1.5, xMax: 3.1, zMin: -1.25, zMax: 3.1 } as const;

/** Distance minimale entre deux cochons d'Inde (centre à centre). */
export const ECART = 1.7;

/** Points de départ des cochons d'Inde, dans l'ordre de la liste. */
export const DEPARTS: ReadonlyArray<readonly [number, number]> = [
  [0.2, 1.4],
  [2.0, 0.0],
  [-0.8, -0.4],
  [2.4, 2.4],
];

/** Saleté fixe (crottes et brins de foin), toujours au même endroit. */
export const CROTTES: ReadonlyArray<readonly [number, number]> = [
  [-0.9, 0.6],
  [-0.7, 0.75],
  [1.2, 2.6],
  [2.7, 1.2],
  [2.85, 1.05],
  [0.6, -0.9],
];
export const BRINS: ReadonlyArray<readonly [number, number, number]> = [
  [-1.1, 2.2, 0.4],
  [0.2, 2.9, 2.1],
  [1.6, -0.6, 1.2],
  [2.9, 2.6, 0.9],
  [-0.2, -1.0, 2.6],
  [1.0, 1.3, 0.2],
];

/** Petites fleurs décoratives hors de l'enclos. */
export const FLEURS: ReadonlyArray<readonly [number, number]> = [
  [3.45, 1.7],
  [3.4, -0.6],
  [-0.9, 3.5],
  [1.4, 3.45],
  [-3.5, 2.6],
  [-1.6, -3.4],
  [3.3, 3.3],
  [-3.4, -1.3],
];

/** Petit hasard fixe (toujours le même) pour varier les tuiles sans Math.random. */
export function hasardFixe(i: number, j: number): number {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
