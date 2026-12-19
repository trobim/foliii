/**
 * Coin des aventures (19 décembre 2026) : derrière l'enclos, la place des cristaux (portail vers
 * les mondes) et la piste de la course sont posées dans une bande de 4 rangées, hors de la ferme.
 * « Tout se déplace » (Fabio) : chacune glisse au doigt dans cette bande, sans chevaucher l'autre.
 * Les positions sont des colonnes comptées depuis le bord gauche de la bande (la route).
 */

/** Les deux pièces du coin des aventures. */
export type PieceAventure = 'place' | 'course';

export const PIECES_AVENTURE: readonly PieceAventure[] = ['place', 'course'];

export const AVENTURES = {
  /** Largeur de chaque pièce, en cases (la course : l'arche, la piste et le podium). */
  largeurs: { place: 4, course: 7 } as const satisfies Record<PieceAventure, number>,
  /** Cases d'herbe gardées entre la place et la course. */
  ecart: 1,
  /** Où elles sont au départ : la place contre la route de gauche, la course juste après. */
  depart: { place: 0, course: 5 } as const satisfies Record<PieceAventure, number>,
  /** Colonne la plus loin acceptée (la scène les garde aussi dans la bande réelle). */
  colonneMax: 40,
} as const;
