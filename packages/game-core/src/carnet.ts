import { RECETTES, TYPES, type Recette, type TypeCochon } from '@foliii/content';
import type { Ferme } from './types';

/** Clé stable d'une recette, dans l'ordre de RECETTES (ex. « americain+abyssin »). */
export const cleRecette = (r: Recette) => `${r.parents[0]}+${r.parents[1]}`;

export interface PageCarnet {
  type: TypeCochon;
  obtenu: boolean;
  /** Nombre obtenu depuis le début. */
  compte: number;
}

/** Les pages du carnet, dans l'ordre de TYPES. */
export function pagesCarnet(ferme: Ferme): PageCarnet[] {
  return TYPES.map((type) => {
    const compte = ferme.carnet.types[type.id] ?? 0;
    return { type, obtenu: compte > 0, compte };
  });
}

/** Pourcentage de pages obtenues, arrondi à l'entier inférieur. */
export function completionCarnet(ferme: Ferme): number {
  const obtenues = pagesCarnet(ferme).filter((p) => p.obtenu).length;
  return Math.floor((obtenues / TYPES.length) * 100);
}

export interface RecetteCarnet {
  recette: Recette;
  cle: string;
  decouverte: boolean;
}

/** Les recettes, dans l'ordre de RECETTES ; « ??? + ??? » tant qu'elles ne sont pas découvertes. */
export function recettesCarnet(ferme: Ferme): RecetteCarnet[] {
  return RECETTES.map((recette) => {
    const cle = cleRecette(recette);
    return { recette, cle, decouverte: ferme.carnet.recettes.includes(cle) };
  });
}
