/**
 * La cabane qui grandit (section 9.1 du game design) vue par la scène : un modèle Meshy par
 * niveau (1 à 4), son emprise au sol, sa hauteur et sa zone d'appui. Module pur (pas de
 * Three.js) : plan.ts, Prairie, DecorModeles et les tests le lisent.
 *
 * Ancrage (Fabio, 12 décembre 2026) : la ferme grandit d'un anneau de cases à chaque niveau
 * (8 × 8, 10 × 10, 12 × 12, 14 × 14, centrée sur l'origine). La cabane part collée au coin du
 * fond à gauche (x et z = -T/2, `cabaneDeNiveau`), puis se déplace comme les autres objets
 * (étape B) : la scène la dessine dans le repère de son emprise (`cabaneLocale`).
 * Emprises (Fabio, 12 décembre 2026 : « la cabane devrait aussi être plus grosse à chaque
 * étape ») : niveau 1 comme au début (≈ 2,3 × 2 cases), puis ≈ 3,4 × 3, 4 × 4 et 6 × 6 cases,
 * toujours à l'échelle uniforme du modèle. La caméra recule avec l'île (`reculPourTaille`, qui
 * ne peut pas reculer moins : sur téléphone, l'île touche déjà les deux bords) ; ces emprises
 * font gagner à la cabane ≈ 21 % de hauteur à l'écran à chaque niveau, recul compris (79, 96,
 * 116 puis 141 px sur un téléphone de 390 × 844). La porte reste devant à gauche.
 */
import { CABANE_PAR_NIVEAU, FERME_GRILLE } from '@foliii/content';

/** Modèles de cabane, du niveau 1 au niveau 4 (clés de MODELES dans Modele.tsx). */
export const MODELES_CABANE = ['cabane', 'cabane2', 'cabane3', 'cabane4'] as const;
export type ModeleCabane = (typeof MODELES_CABANE)[number];

/** Distance entre le bord de la ferme et la ligne de la clôture (poteaux). */
export const RETRAIT_CLOTURE = 0.15;

/** Côté de la grille de la ferme (cases) pour un niveau de cabane : 8, 10, 12, 14. */
export function tailleDeNiveau(n: number): number {
  const niveau = Math.min(Math.max(Math.round(n), 1), MODELES_CABANE.length);
  return FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * (niveau - 1);
}

/** Niveau de cabane (1 à 4) qui va avec une grille de ce côté. */
export function niveauDeTaille(taille: number): number {
  const n =
    1 + Math.round((taille - FERME_GRILLE.tailleDepart) / (2 * FERME_GRILLE.rangeesParEvolution));
  return Math.min(Math.max(n, 1), MODELES_CABANE.length);
}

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

/** Largeur (x) du plancher des grandes cabanes, niveaux 2 à 4 (indice 0 : la petite, mise à l'échelle en hauteur). */
export const LARGEURS_PLANCHER = [0, 3.4, 4, 6.05] as const;
/**
 * Distance entre le bord de la ferme (fond et gauche) et le plancher des grandes cabanes : le
 * plancher frôle les poteaux de la clôture (demi-largeur 0,075) sans les traverser.
 */
const BORD_PLANCHER = 0.12;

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

/** Mesures d'un modèle mis à l'échelle et tourné : largeur, profondeur, hauteur. */
function mesures(
  modele: ModeleCabane,
  taille: number,
  axe: 'x' | 'y',
  rotation: number,
): { largeur: number; profondeur: number; hauteur: number } {
  const [bx, by, bz] = BOITES[modele];
  const k = taille / (axe === 'x' ? bx : by);
  // Un quart de tour échange la largeur et la profondeur.
  const quart = Math.abs(Math.round(rotation / (Math.PI / 2))) % 2 === 1;
  return {
    largeur: (quart ? bz : bx) * k,
    profondeur: (quart ? bx : bz) * k,
    hauteur: by * k,
  };
}

/** Réglage de chaque niveau : modèle, mise à l'échelle et rotation. */
const REGLAGES: ReadonlyArray<{
  modele: ModeleCabane;
  taille: number;
  axe: 'x' | 'y';
  rotation: number;
}> = [
  { modele: 'cabane', taille: 2.05, axe: 'y', rotation: Math.PI / 2 },
  { modele: 'cabane2', taille: LARGEURS_PLANCHER[1], axe: 'x', rotation: 0 },
  { modele: 'cabane3', taille: LARGEURS_PLANCHER[2], axe: 'x', rotation: 0 },
  { modele: 'cabane4', taille: LARGEURS_PLANCHER[3], axe: 'x', rotation: 0 },
];

/** Centre de la petite cabane (niveau 1), depuis le coin du fond à gauche de la ferme. */
const DEPUIS_COIN_PETITE = { x: 1.5, z: 1.15 } as const;

/**
 * La cabane du niveau `n` (1 à 4, borné), posée dans une ferme de côté `taille` (par défaut,
 * celle de son niveau) : collée au coin du fond à gauche.
 */
export function cabaneDeNiveau(n: number, taille = tailleDeNiveau(n)): NiveauCabaneScene {
  const i = Math.min(Math.max(Math.round(n), 1), REGLAGES.length) - 1;
  const r = REGLAGES[i]!;
  const m = mesures(r.modele, r.taille, r.axe, r.rotation);
  const coin = -taille / 2;
  const x = i === 0 ? coin + DEPUIS_COIN_PETITE.x : coin + BORD_PLANCHER + m.largeur / 2;
  const z = i === 0 ? coin + DEPUIS_COIN_PETITE.z : coin + BORD_PLANCHER + m.profondeur / 2;
  return { ...r, ...m, x, z };
}

/** Emprise en cases de la cabane du niveau `n` (1 à 4, borné), à la rotation 0 (CABANE_PAR_NIVEAU). */
export function casesCabane(n: number): { largeur: number; profondeur: number } {
  const i = Math.min(Math.max(Math.round(n), 1), CABANE_PAR_NIVEAU.length) - 1;
  const { largeur, profondeur } = CABANE_PAR_NIVEAU[i]!;
  return { largeur, profondeur };
}

/**
 * La cabane du niveau `n` dans le repère de son emprise en cases (étape B, 12 décembre 2026 : la
 * cabane se déplace) : origine au centre de l'emprise, rotation 0 (porte sur la façade +z, à
 * gauche). `x` et `z` sont le décalage du modèle par rapport à ce centre, le même qu'à la pose
 * de départ (collée au coin du fond à gauche) : la porte du modèle tombe sur la case de porte de
 * CABANE_PAR_NIVEAU. Un `ObjetPose` la pose ensuite au centre de son emprise et la tourne.
 */
export function cabaneLocale(n: number): NiveauCabaneScene {
  const t = tailleDeNiveau(n);
  const c = cabaneDeNiveau(n, t);
  const { largeur, profondeur } = casesCabane(n);
  const coin = -t / 2;
  return { ...c, x: c.x - (coin + largeur / 2), z: c.z - (coin + profondeur / 2) };
}

/** Les 4 niveaux (indice 0 = niveau 1), chacun dans la ferme de son niveau. */
export const NIVEAUX_CABANE: readonly NiveauCabaneScene[] = MODELES_CABANE.map((_, i) =>
  cabaneDeNiveau(i + 1),
);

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
  return [c.x - c.largeur / 2, c.x + c.largeur / 2, c.z - c.profondeur / 2, c.z + c.profondeur / 2];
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

/** Rectangle au sol occupé par la cabane : son emprise et sa zone d'appui réunies. */
export function rectCabane(c: NiveauCabaneScene): RectSol {
  const [a, b, d, e] = empriseCabane(c);
  const [f, g, h, k] = rectZoneCabane(c);
  return [Math.min(a, f), Math.max(b, g), Math.min(d, h), Math.max(e, k)];
}
