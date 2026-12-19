/**
 * La cabane de base vue par la scène (maison en modules, Fabio, 19 décembre 2026) : un module
 * 2 × 2 cases à tous les niveaux (CABANE_PAR_NIVEAU), fait en code (maisonScene.ts, Maison.tsx),
 * porte ronde sur la case de droite de la façade avant, toit plat. Ce n'est plus la cabane qui
 * grandit mais le terrain (8, 10, 12, 14 cases) ; le joueur lui colle des modules. Module pur
 * (pas de Three.js) : plan.ts, Prairie, la maison et les tests le lisent.
 *
 * Ancrage : la ferme est centrée sur l'origine ; la cabane part collée au coin du fond à gauche
 * (x et z = -T/2, `cabaneDeNiveau`), puis se déplace comme les autres objets (étape B) : la
 * scène la dessine dans le repère de son emprise (`cabaneLocale`, centre de l'emprise).
 * Les anciens modèles Meshy (cabane-1 à 4) ne servent plus pour la maison.
 */
import { CABANE_PAR_NIVEAU, FERME_GRILLE } from '@foliii/content';

/** Nombre de tailles de ferme (8, 10, 12, 14) : une par évolution du terrain. */
const NIVEAUX = CABANE_PAR_NIVEAU.length;

/** Distance entre le bord de la ferme et la ligne de la clôture (poteaux). */
export const RETRAIT_CLOTURE = 0.15;

/**
 * Hauteur d'un étage de la maison (unités) : un cochon d'Inde fait 0,8 de haut, il passe sous
 * l'arche et tient debout dans la pièce. Le toit plat se pose dessus (EPAISSEUR_TOIT).
 */
export const HAUTEUR_ETAGE = 1.3;
/** Épaisseur du toit plat en feutrine (bord brun compris). */
export const EPAISSEUR_TOIT = 0.3;
/**
 * Jeu entre le mur et le bord de l'emprise : le mur reste dans ses cases, les poteaux de la
 * clôture (demi-largeur 0,075) ne le traversent pas.
 */
export const JEU_MUR = 0.08;

/** Côté de la grille de la ferme (cases) pour un niveau de terrain : 8, 10, 12, 14. */
export function tailleDeNiveau(n: number): number {
  const niveau = Math.min(Math.max(Math.round(n), 1), NIVEAUX);
  return FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * (niveau - 1);
}

/** Niveau de terrain (1 à 4) qui va avec une grille de ce côté. */
export function niveauDeTaille(taille: number): number {
  const n =
    1 + Math.round((taille - FERME_GRILLE.tailleDepart) / (2 * FERME_GRILLE.rangeesParEvolution));
  return Math.min(Math.max(n, 1), NIVEAUX);
}

export interface NiveauCabaneScene {
  /** Rotation autour de y du modèle dans son emprise (0 : porte sur la façade +z). */
  rotation: number;
  /** Centre de l'emprise au sol. */
  x: number;
  z: number;
  /** Largeur (x) et profondeur (z) des murs. */
  largeur: number;
  profondeur: number;
  /** Haut du toit (la barre de propreté flotte juste au-dessus). */
  hauteur: number;
}

/** Emprise en cases de la cabane du niveau `n` (1 à 4, borné), à la rotation 0 (CABANE_PAR_NIVEAU). */
export function casesCabane(n: number): { largeur: number; profondeur: number } {
  const i = Math.min(Math.max(Math.round(n), 1), NIVEAUX) - 1;
  const { largeur, profondeur } = CABANE_PAR_NIVEAU[i]!;
  return { largeur, profondeur };
}

/**
 * La cabane du niveau `n` dans le repère de son emprise en cases (étape B) : origine au centre de
 * l'emprise, rotation 0 (porte sur la façade +z, case de droite). Un `ObjetPose` la pose ensuite.
 */
export function cabaneLocale(n: number): NiveauCabaneScene {
  const { largeur, profondeur } = casesCabane(n);
  return {
    rotation: 0,
    x: 0,
    z: 0,
    largeur: largeur - 2 * JEU_MUR,
    profondeur: profondeur - 2 * JEU_MUR,
    hauteur: HAUTEUR_ETAGE + EPAISSEUR_TOIT,
  };
}

/**
 * La cabane du niveau `n` (1 à 4, borné), posée dans une ferme de côté `taille` (par défaut,
 * celle de son niveau) : collée au coin du fond à gauche.
 */
export function cabaneDeNiveau(n: number, taille = tailleDeNiveau(n)): NiveauCabaneScene {
  const c = cabaneLocale(n);
  const { largeur, profondeur } = casesCabane(n);
  const coin = -taille / 2;
  return { ...c, x: coin + largeur / 2, z: coin + profondeur / 2 };
}

/** Les 4 niveaux (indice 0 = niveau 1), chacun dans la ferme de son niveau. */
export const NIVEAUX_CABANE: readonly NiveauCabaneScene[] = CABANE_PAR_NIVEAU.map((_, i) =>
  cabaneDeNiveau(i + 1),
);

/**
 * Marges de la zone d'appui autour de l'emprise (doigts d'enfant) : larges là où il n'y a rien
 * (fond et gauche, vers la clôture), minces devant (la mangeoire) et à droite (le nid), pour ne
 * jamais déborder sur un autre objet qu'on touche.
 */
export const MARGES_ZONE_CABANE = { gauche: 0.3, droite: 0.02, fond: 0.3, devant: 0.06 } as const;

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
