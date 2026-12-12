import { createContext, useContext } from 'react';
import { ambianceDe, type PlanAmbiance } from './ambiancePlan';
import { marcheDe, type PlanMarche } from './marchePlan';
import { TAILLE_DEPART, planDe, type PlanFerme } from './plan';

/**
 * Côté de la grille de la ferme (8, 10, 12 ou 14 : `tailleGrille(ferme)`), donné par la Prairie à
 * tout ce qu'elle contient. Les plans eux-mêmes sont calculés une seule fois par taille.
 */
export const ContexteTaille = createContext<number>(TAILLE_DEPART);

/** Côté de la grille de la ferme affichée. */
export function useTaille(): number {
  return useContext(ContexteTaille);
}

/** Plan de la ferme affichée (cabane, clôture, enclos, nid, coin repas…). */
export function usePlan(): PlanFerme {
  return planDe(useTaille());
}

/** Marché du village de la ferme affichée (portillon, chemin, portes, places, emplacements). */
export function usePlanMarche(): PlanMarche {
  return marcheDe(useTaille());
}

/** Détails d'ambiance de la ferme affichée (touffes, cailloux, champignons, buissons). */
export function usePlanAmbiance(): PlanAmbiance {
  return ambianceDe(useTaille());
}
