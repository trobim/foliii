import type { Aliment, Cochon, Mission, Monde } from './types';

/** Tous les chiffres de Popcorn Pop. À régler en jouant. */
export const COLONNES = 7;
export const LIGNES = 8;
export const CASES = COLONNES * LIGNES;

export const ALIMENTS: readonly Aliment[] = [
  'carotte',
  'salade',
  'pissenlit',
  'poivron',
  'myrtille',
  'champignon',
];
export const COCHONS: readonly Cochon[] = ['popcorn', 'chocolat', 'mimou', 'poupi'];
/** Les saisons, puis les mondes ; après l'espace, le printemps revient. */
export const MONDES: readonly Monde[] = [
  'jardin',
  'ete',
  'automne',
  'neige',
  'volcan',
  'jungle',
  'espace',
];
export const MISSIONS: Readonly<Record<Monde, Mission>> = {
  jardin: 'pots',
  ete: 'pasteques',
  automne: 'feuilles',
  neige: 'glace',
  volcan: 'grains',
  jungle: 'lianes',
  espace: 'etoiles',
};
/** Un nouveau monde tous les dix niveaux. */
export const NIVEAUX_PAR_MONDE = 10;

export const POINTS = {
  piece: 20,
  /** Chaque éclat à la suite vaut un peu plus. */
  suite: 0.5,
  special: 60,
  pouvoir: 300,
  coupRestant: 250,
} as const;

/** Un grain de maïs éclate quand on a aligné tant de fois à côté. */
export const CHALEUR = 3;

/** Coups gratuits quand Poupi est rassasié. */
export const GEL_POUPI = 3;

/** Trois graines de tournesol au plus : gagner, puis gagner avec des coups en réserve. */
export const RESERVE_GRAINES = { deux: 0.15, trois: 0.33 } as const;

/** Après ce nombre d'échecs de suite au même niveau, des coups en plus. */
export const COUP_DE_POUCE = { echecs: 3, coups: 4 } as const;

/** Un goûter : des coups en plus quand il n'en reste plus. */
export const COUPS_GOUTER = 5;

/** Le puzzle du jour : un niveau à part, loin de la carte, toujours aussi corsé. */
export const PUZZLE = { numero: 1_000_000, difficulte: 0.42 } as const;

export const RECETTE = {
  /** Premier niveau où chaque nouveauté apparaît. */
  apparait: {
    deuxieme: 2,
    formes: 4,
    troisieme: 4,
    pots: 6,
    sixAliments: 8,
    poupi: 31,
    melange: 71,
  },
  faim: { min: 10, max: 18 },
  toursMax: 3,
  /** Combien il y a à faire dans chaque monde, du plus facile au plus dur. */
  missions: {
    pots: { min: 3, max: 9 },
    pasteques: { min: 2, max: 4 },
    feuilles: { min: 9, max: 26 },
    glace: { min: 4, max: 13 },
    grains: { min: 3, max: 6 },
    lianes: { min: 3, max: 9 },
    etoiles: { min: 2, max: 3 },
  },
  /** Les lianes repoussent, mais jamais plus de tant au-delà du départ. */
  lianesEnPlus: 3,
  /** Pots ajoutés dans les autres mondes, à partir du deuxième tour. */
  potsEnPlus: 4,
  /** La difficulté monte vite puis de moins en moins : à ce niveau, on est à mi-chemin. */
  miChemin: 45,
  /** Coups accordés : le robot gagne avec ces coups dans cette part de ses essais. */
  reussite: { facile: 0.95, dur: 0.6 },
  /** Un enfant cherche plus longtemps que le robot : une marge sur les coups. */
  marge: { facile: 1.3, dur: 1.08 },
  /** Ces missions tiennent plus à la chance : encore un peu de marge. */
  margeMission: { pasteques: 1.12, etoiles: 1.25 } as Partial<Record<Mission, number>>,
  coups: { min: 12, max: 38 },
  essaisRobot: 13,
} as const;
