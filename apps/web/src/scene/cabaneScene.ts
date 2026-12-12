/**
 * La cabane qui grandit (section 9.1 du game design) vue par la scène : un modèle Meshy par
 * niveau (1 à 4), son emprise au sol, sa hauteur et sa zone d'appui. Module pur (pas de
 * Three.js) : Prairie, DecorModeles et les tests le lisent.
 *
 * Même « échelle de planche » d'un niveau à l'autre : les niveaux 2 à 4 sont posés sur un
 * plancher en bois, mis à la même largeur ; la cabane grandit en hauteur et en détails.
 * Emprise visée : 3 × 3 cases. Sur la grille 8 × 8 actuelle, la mangeoire (devant) et le nid
 * (à droite) bornent la cabane : le plancher fait 2,8 cases de large, le manoir aussi (4 × 4
 * quand la grille grandira, voir la PR qui ajoute les anneaux de cases). L'abreuvoir est posé
 * devant le cactus (voir marchePlan.ts) : aucun niveau ne le recouvre.
 */
import { CABANE } from './plan';

/** Modèles de cabane, du niveau 1 au niveau 4 (clés de MODELES dans Modele.tsx). */
export const MODELES_CABANE = ['cabane', 'cabane2', 'cabane3', 'cabane4'] as const;
export type ModeleCabane = (typeof MODELES_CABANE)[number];

export interface NiveauCabaneScene {
  modele: ModeleCabane;
  /** Taille de la dimension `axe` du modèle, en unités de la scène. */
  taille: number;
  axe: 'x' | 'y';
  /** Rotation autour de y : porte devant à gauche (face +z, côté gauche de l'écran). */
  rotation: number;
  /** Centre de l'emprise au sol. */
  x: number;
  z: number;
  /** Largeur (x) et profondeur (z) de l'emprise, une fois tourné. */
  largeur: number;
  profondeur: number;
  /** Haut du toit (la barre de propreté flotte juste au-dessus). */
  hauteur: number;
}

/** Largeur commune du plancher des niveaux 2 à 4 (même échelle de planche). */
export const PLANCHER = 2.8;

/**
 * Proportions des modèles allégés (boîte englobante du .glb : x, y, z), mesurées avec
 * `gltf-transform inspect`. Elles fixent la hauteur et l'emprise une fois à l'échelle.
 */
const BOITES: Record<ModeleCabane, readonly [number, number, number]> = {
  cabane: [1.666, 1.711, 1.903],
  cabane2: [1.901, 1.392, 1.71],
  cabane3: [1.902, 1.829, 1.899],
  cabane4: [1.903, 1.724, 1.831],
};

function niveau(
  modele: ModeleCabane,
  taille: number,
  axe: 'x' | 'y',
  rotation: number,
  x: number,
  z: number,
): NiveauCabaneScene {
  const [bx, by, bz] = BOITES[modele];
  const k = taille / (axe === 'x' ? bx : by);
  // Un quart de tour échange la largeur et la profondeur.
  const quart = Math.abs(Math.round(rotation / (Math.PI / 2))) % 2 === 1;
  return {
    modele,
    taille,
    axe,
    rotation,
    x,
    z,
    largeur: (quart ? bz : bx) * k,
    profondeur: (quart ? bx : bz) * k,
    hauteur: by * k,
  };
}

/** Centre des niveaux 2 à 4 : le plancher touche le fond de l'île sans gêner la mangeoire ni le nid. */
const CENTRE_GRAND = { x: -2.55, z: -2.7 } as const;

/** Les 4 niveaux (indice 0 = niveau 1). */
export const NIVEAUX_CABANE: readonly NiveauCabaneScene[] = [
  niveau('cabane', 2.05, 'y', Math.PI / 2, CABANE.x, CABANE.z),
  niveau('cabane2', PLANCHER, 'x', 0, CENTRE_GRAND.x, CENTRE_GRAND.z),
  niveau('cabane3', PLANCHER, 'x', 0, CENTRE_GRAND.x, CENTRE_GRAND.z),
  niveau('cabane4', PLANCHER, 'x', 0, CENTRE_GRAND.x, CENTRE_GRAND.z),
];

/** Le niveau de cabane (1 à 4, borné) vu par la scène. */
export function cabaneDeNiveau(n: number): NiveauCabaneScene {
  const i = Math.min(Math.max(Math.round(n), 1), NIVEAUX_CABANE.length) - 1;
  return NIVEAUX_CABANE[i]!;
}

/**
 * Marges de la zone d'appui autour de l'emprise (doigts d'enfant) : larges là où il n'y a rien
 * (fond et gauche, vers la clôture), minces devant (la mangeoire) et à droite (le nid), pour ne
 * jamais déborder sur un autre objet qu'on touche.
 */
export const MARGES_ZONE_CABANE = { gauche: 0.3, droite: 0.02, fond: 0.3, devant: 0.1 } as const;

/** Rectangle au sol (x de, x à, z de, z à). */
export type RectSol = readonly [number, number, number, number];

/** Emprise au sol du modèle affiché. */
export function empriseCabane(c: NiveauCabaneScene): RectSol {
  return [
    c.x - c.largeur / 2,
    c.x + c.largeur / 2,
    c.z - c.profondeur / 2,
    c.z + c.profondeur / 2,
  ];
}

/**
 * Zone d'appui invisible de la cabane : l'emprise du modèle affiché, élargie de
 * MARGES_ZONE_CABANE, et la hauteur du toit (barre comprise). Centre au sol.
 */
export function zoneCabane(c: NiveauCabaneScene): {
  x: number;
  z: number;
  largeur: number;
  profondeur: number;
  hauteur: number;
} {
  const [x0, x1, z0, z1] = empriseCabane(c);
  const m = MARGES_ZONE_CABANE;
  const [a, b, d, e] = [x0 - m.gauche, x1 + m.droite, z0 - m.fond, z1 + m.devant];
  return {
    x: (a + b) / 2,
    z: (d + e) / 2,
    largeur: b - a,
    profondeur: e - d,
    hauteur: c.hauteur + 0.5,
  };
}

/** Rectangle au sol de la zone d'appui (x de, x à, z de, z à). */
export function rectZoneCabane(c: NiveauCabaneScene): RectSol {
  const z = zoneCabane(c);
  return [z.x - z.largeur / 2, z.x + z.largeur / 2, z.z - z.profondeur / 2, z.z + z.profondeur / 2];
}

/**
 * Le plus petit rectangle qui couvre la cabane à tous ses niveaux, zone d'appui comprise :
 * ce qui est fixe dans le décor (emplacements, détails) se pose en dehors.
 */
export function rectCabanes(): RectSol {
  let r = [Infinity, -Infinity, Infinity, -Infinity];
  for (const c of NIVEAUX_CABANE) {
    for (const [x0, x1, z0, z1] of [empriseCabane(c), rectZoneCabane(c)]) {
      r = [Math.min(r[0]!, x0), Math.max(r[1]!, x1), Math.min(r[2]!, z0), Math.max(r[3]!, z1)];
    }
  }
  return [r[0]!, r[1]!, r[2]!, r[3]!];
}
