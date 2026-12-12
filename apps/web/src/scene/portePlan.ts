/**
 * Porte magique (décision de Fabio, 12 décembre 2026) : une porte debout, seule, remplie d'un
 * tourbillon de lumière. On en sort par l'avant (on « arrive »), on y rentre par l'avant (on
 * « repart ») : derrière la porte, on est dans un autre monde et on ne se voit plus.
 *
 * Objet réutilisable : les villageois du marché (J3) passent par deux portes au bout du chemin
 * du village, et la même porte servira pour voyager vers les mondes (Neige, J7). Module pur
 * (pas de Three.js) : testé seul.
 *
 * C'est une brique 2 × 2 (skill style-foliii, « Éléments du monde ») : ancrée au centre de son
 * emprise, dessous à y = 0, assez haute pour un villageois. Ses deux côtés d'accès sont l'avant
 * et l'arrière.
 */

type Point = readonly [number, number];

/** Où se tient une porte : centre (x, z) et direction vers laquelle regarde son avant. */
export interface PosePorte {
  readonly x: number;
  readonly z: number;
  /** Angle de l'avant, même convention que les cochons d'Inde : atan2(dx, dz). */
  readonly angle: number;
}

/** Dimensions de la porte (unités de la scène, 1 = une case). */
export const PORTE = {
  /** Emprise : 2 × 2 cases. */
  cases: 2,
  /** Largeur hors tout (un peu moins que l'emprise : la brique ne déborde pas). */
  largeur: 1.94,
  /** Hauteur hors tout (le modèle est 1,33 fois plus haut que large) : un villageois (1,95) passe. */
  hauteur: 2.58,
  /** Distance devant la porte où l'on a fini d'en sortir. */
  devant: 0.7,
  /** Distance derrière la porte où commence et finit un passage (bien caché). */
  derriere: 1.1,
  /** Le « monde caché » derrière la porte : profondeur, demi-largeur et hauteur. */
  cache: { profondeur: 1.35, demiLargeur: 0.62, hauteur: 2.6 },
  /** Distance de la porte (de part et d'autre) où elle s'illumine pour quelqu'un qui passe. */
  eveil: 1.6,
} as const;

/** Direction (unitaire) de l'avant d'une porte. */
export function directionPorte(p: PosePorte): Point {
  return [Math.sin(p.angle), Math.cos(p.angle)];
}

/** Point à `d` unités devant la porte (d < 0 : derrière). */
export function pointDevant(p: PosePorte, d: number): Point {
  const [dx, dz] = directionPorte(p);
  return [p.x + dx * d, p.z + dz * d];
}

/** Distance signée d'un point au plan de la porte : > 0 devant, < 0 derrière. */
export function distancePlan(p: PosePorte, x: number, z: number): number {
  const [dx, dz] = directionPorte(p);
  return (x - p.x) * dx + (z - p.z) * dz;
}

/** Sortir d'une porte : de derrière elle (caché) jusqu'à un pas devant. */
export function sortieDe(p: PosePorte): Point[] {
  return [pointDevant(p, -PORTE.derriere), pointDevant(p, PORTE.devant)];
}

/** Rentrer dans une porte : d'un pas devant jusque derrière elle (caché). */
export function entreeDans(p: PosePorte): Point[] {
  return [pointDevant(p, PORTE.devant), pointDevant(p, -PORTE.derriere)];
}

/** Vrai si un point est assez près de la porte (de part et d'autre) pour qu'elle s'éveille. */
export function presDe(p: PosePorte, x: number, z: number): boolean {
  return Math.hypot(x - p.x, z - p.z) < PORTE.eveil;
}
