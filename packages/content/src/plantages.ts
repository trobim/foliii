/** Les plantages que l'admin voit : ce qu'on garde, et jusqu'à quand. */
export const PLANTAGES = {
  /** Oublié s'il n'est plus arrivé depuis ce nombre de jours. */
  garderJours: 90,
  /** Plantages différents gardés au plus. */
  max: 300,
} as const;
