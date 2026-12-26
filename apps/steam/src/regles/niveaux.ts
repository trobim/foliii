import type { Niveau } from './types';

/** Fait à la main. Les niveaux suivants viendront après l'essai de Fabio. */
export const NIVEAUX: readonly Niveau[] = [
  {
    numero: 1,
    vagues: [
      { genre: 'tomate', rangs: 14, large: 2, ecart: 1.05, pause: 1 },
      { genre: 'tomate', rangs: 26, large: 3, ecart: 0.85, pause: 0.5 },
      { genre: 'petit-pois', rangs: 12, large: 2, ecart: 0.45, pause: 2.5 },
      { genre: 'tomate', rangs: 18, large: 3, ecart: 0.8 },
      { genre: 'carotte', rangs: 8, large: 2, ecart: 1.2 },
      { genre: 'tomate', rangs: 28, large: 3, ecart: 0.75 },
      { genre: 'aubergine', rangs: 3, large: 1, ecart: 2.4, pause: 0.5 },
      { genre: 'petit-pois', rangs: 18, large: 3, ecart: 0.42, pause: 1.5 },
      { genre: 'carotte', rangs: 9, large: 3, ecart: 1.2 },
      { genre: 'tomate', rangs: 30, large: 3, ecart: 0.7 },
      { genre: 'citrouille', rangs: 1, large: 1, ecart: 1, pause: 2.5 },
      { genre: 'tomate', rangs: 36, large: 3, ecart: 0.75, pause: 2.5 },
    ],
  },
];
