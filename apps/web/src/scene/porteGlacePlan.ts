/**
 * Où se pose la porte de glace sur la ferme (J7, rendu NEIGE-A) : sur une dalle de neige de
 * 2 × 2 cases collée au bord gauche de l'île, vers l'avant de ce bord (deux cases avant la bande
 * du village, pour ne pas se cacher derrière la porte d'arrivée des villageois). Module pur (pas de Three.js) : testé seul.
 *
 * Pourquoi là :
 * - hors de la clôture et hors de la bande du village : la route des villageois et leurs deux
 *   portes magiques (coin gauche et coin droit) ne sont jamais gênées, ni la grille des objets ;
 * - à l'écran, le coin gauche de la dalle est exactement à la hauteur du coin gauche de l'île :
 *   l'île ne s'élargit pas, le cadrage de la ferme ne change pas (vérifié par les tests) ;
 * - elle suit le bord gauche et le bord de devant de la ferme quand la cabane grandit ou qu'une
 *   bande s'ajoute ; si le terrain à vendre est affiché à gauche, elle se pose au-delà de lui.
 *
 * La porte regarde vers +x, vers la ferme, comme la porte d'arrivée des villageois : on la voit de
 * trois quarts comme sur le rendu NEIGE-A.
 */
import { EXTENSIONS } from '@foliii/content';
import type { Rect } from './formeScene';
import type { Ile } from './plan';
import type { PosePorte } from './portePlan';

/**
 * Retrait (cases) de la dalle depuis le bord de devant de la ferme : à l'écran, la porte de glace
 * ne se cache pas derrière la porte d'arrivée des villageois (coin gauche).
 */
export const RETRAIT_AVANT = 2;

/** Côté de la dalle de neige (cases). */
export const CASES_DALLE_GLACE = 2;

export interface PlacePorteGlace {
  /** La porte (centre de la dalle), son avant vers +x. */
  pose: PosePorte;
  /** La dalle de neige sous la porte. */
  dalle: Rect;
}

/**
 * La place de la porte de glace pour une île `ile` dont la ferme (clôture comprise) couvre
 * `ferme` ; `terrainAGauche` : un terrain à vendre est affiché sur le bord gauche.
 */
export function placePorteGlace(ile: Ile, ferme: Rect, terrainAGauche = false): PlacePorteGlace {
  const c = CASES_DALLE_GLACE;
  const xMax = ile.xMin - (terrainAGauche ? EXTENSIONS.largeur : 0);
  const zMax = ferme.zMax - RETRAIT_AVANT;
  const dalle = { xMin: xMax - c, xMax, zMin: zMax - c, zMax };
  return {
    pose: { x: xMax - c / 2, z: zMax - c / 2, angle: Math.PI / 2 },
    dalle,
  };
}

/**
 * Position « à droite de l'écran » d'un point du sol (la caméra regarde selon (−1, −1)) :
 * x − z, à une constante près. Sert à vérifier que la dalle ne dépasse pas l'île à l'écran.
 */
export function droiteEcran(x: number, z: number): number {
  return (x - z) / Math.SQRT2;
}
