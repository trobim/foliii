/**
 * Monde plus grand : où se posent les zones de terrain dans la scène (module pur, testé seul).
 *
 * La grille des zones (ZONES de packages/content, game-core `zonesIle`) est faite de colonnes
 * (selon x) et de rangées (selon z). La colonne 0 et la rangée 0 ont la largeur de l'île de la
 * ferme (ferme + bande du village, `ileDeTaille`) ; les autres ont COTE_ZONE cases. Les zones
 * sont donc collées bord à bord, sans couture, et quand la ferme grandit (cabane, 8 → 14 cases)
 * ses voisines s'écartent d'autant. Le damier des tuiles reste calé sur le repère du monde
 * (`teinteDamier`) : il continue d'une zone à l'autre.
 */
import { EXTENSIONS } from '@foliii/content';
import { ileDeTaille } from './plan';

/**
 * Transition (extensions du 13 décembre 2026) : la scène dessine encore chaque bande achetée
 * comme une ancienne zone voisine de la ferme ((−1, 0) = gauche…), de EXTENSIONS.largeur cases.
 * À remplacer par le rectangle de game-core (`rectangleFerme`, `bandesFerme`).
 */
export interface CaseZone {
  colonne: number;
  rangee: number;
}
const COTE_ZONE = EXTENSIONS.largeur;

/** Rectangle au sol (unités de la scène, une case = 1). */
export interface RectZone {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Bornes d'une colonne (ou rangée) `k` de la grille, l'île allant de `min` à `max`. */
function bande(k: number, min: number, max: number): [number, number] {
  if (k === 0) return [min, max];
  if (k > 0) return [max + (k - 1) * COTE_ZONE, max + k * COTE_ZONE];
  return [min + k * COTE_ZONE, min + (k + 1) * COTE_ZONE];
}

/** Le rectangle de la case de zone `c` autour d'une ferme de côté `taille`. */
export function rectZone(c: CaseZone, taille: number): RectZone {
  const ile = ileDeTaille(taille);
  const [xMin, xMax] = bande(c.colonne, ile.xMin, ile.xMax);
  const [zMin, zMax] = bande(c.rangee, ile.zMin, ile.zMax);
  return { xMin, xMax, zMin, zMax };
}

/** Centre d'un rectangle (x, z). */
export function centreRect(r: RectZone): { x: number; z: number } {
  return { x: (r.xMin + r.xMax) / 2, z: (r.zMin + r.zMax) / 2 };
}

/** Le plus petit rectangle qui contient tous ceux-là (l'île entière, zones comprises). */
export function englobant(rects: readonly RectZone[]): RectZone {
  return {
    xMin: Math.min(...rects.map((r) => r.xMin)),
    xMax: Math.max(...rects.map((r) => r.xMax)),
    zMin: Math.min(...rects.map((r) => r.zMin)),
    zMax: Math.max(...rects.map((r) => r.zMax)),
  };
}

/**
 * De combien le socle d'une zone (couche d'herbe et tranche de terre, aux coins arrondis) passe
 * sous sa voisine, de chaque côté : rien vers le vide, `recouvre` vers une zone collée, pour que
 * la jonction ne montre ni fente ni encoche.
 */
export function debordsSocle(
  c: CaseZone,
  voisines: readonly CaseZone[],
  recouvre = 0.4,
): { gauche: number; droite: number; fond: number; devant: number } {
  const a = (dc: number, dr: number) =>
    voisines.some((v) => v.colonne === c.colonne + dc && v.rangee === c.rangee + dr) ? recouvre : 0;
  return { gauche: a(-1, 0), droite: a(1, 0), fond: a(0, -1), devant: a(0, 1) };
}
