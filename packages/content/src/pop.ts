/**
 * Popcorn Pop : les cadeaux du jour, tirés par le serveur. Les réglages des niveaux sont dans le
 * jeu (`apps/pop/src/regles/reglages.ts`). Un niveau rapporte environ 5 000 à 20 000 points.
 */
export interface LotPop {
  id: string;
  points: number;
  gouters: number;
  /** Chances sur 100. */
  chances: number;
  dore?: true;
}

/** Le loto du jour : gratuit, une fois par jour, et toujours un cadeau. */
export const LOTS_POP: readonly LotPop[] = [
  { id: 'points-1', points: 1000, gouters: 0, chances: 28 },
  { id: 'points-2', points: 2000, gouters: 0, chances: 26 },
  { id: 'points-4', points: 4000, gouters: 0, chances: 14 },
  { id: 'gouter', points: 500, gouters: 1, chances: 20 },
  { id: 'gouters', points: 500, gouters: 2, chances: 8 },
  { id: 'dore', points: 10_000, gouters: 1, chances: 4, dore: true },
];

/** Le bouquet : le cadeau de la guirlande finie. Manquer un jour ne fait rien perdre. */
export const BOUQUET_POP = { points: 5000, gouters: 3 } as const;

/** Le lot pour un nombre au hasard entre 0 inclus et 1 exclu. */
export function lotPop(hasard: number): LotPop {
  let reste = hasard * LOTS_POP.reduce((s, l) => s + l.chances, 0);
  for (const lot of LOTS_POP) {
    reste -= lot.chances;
    if (reste < 0) return lot;
  }
  return LOTS_POP[0]!;
}
