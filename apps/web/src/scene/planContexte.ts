import { createContext, useContext } from 'react';
import { ambianceDe, type PlanAmbiance } from './ambiancePlan';
import { SANS_BANDES, type BandesScene } from './formeScene';
import { marcheDe, type PlanMarche } from './marchePlan';
import { TAILLE_DEPART, planDe, type PlanFerme } from './plan';

/**
 * Forme de la ferme affichée, donnée par la Prairie à tout ce qu'elle contient : côté de la
 * grille de la cabane (8, 10, 12 ou 14 : `tailleGrille(ferme)`) et bandes achetées de chaque côté
 * (extensions, `bandesParCote(ferme)`). Les plans eux-mêmes sont calculés une seule fois par forme.
 */
export interface FormeAffichee {
  taille: number;
  bandes: BandesScene;
}

export const ContexteForme = createContext<FormeAffichee>({
  taille: TAILLE_DEPART,
  bandes: SANS_BANDES,
});

/** Côté de la grille de la ferme de la cabane affichée (sans les bandes). */
export function useTaille(): number {
  return useContext(ContexteForme).taille;
}

/** Bandes achetées de la ferme affichée. */
export function useBandes(): BandesScene {
  return useContext(ContexteForme).bandes;
}

/** Plan de la ferme affichée (cabane, clôture, enclos, nid, coin repas…). */
export function usePlan(): PlanFerme {
  const { taille, bandes } = useContext(ContexteForme);
  return planDe(taille, bandes);
}

/** Marché du village de la ferme affichée (portillon, chemin, portes, places, emplacements). */
export function usePlanMarche(): PlanMarche {
  const { taille, bandes } = useContext(ContexteForme);
  return marcheDe(taille, bandes);
}

/** Détails d'ambiance de la ferme affichée (touffes, cailloux, champignons, buissons). */
export function usePlanAmbiance(): PlanAmbiance {
  const { taille, bandes } = useContext(ContexteForme);
  return ambianceDe(taille, bandes);
}
