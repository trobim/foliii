export interface Point {
  x: number;
  y: number;
}
/** Un trait dur : ce sur quoi le grain roule ou rebondit. */
export interface Trait {
  a: Point;
  b: Point;
  /** Vitesse donnée à ce qui tombe dessus ; sinon ça ne rebondit presque pas. */
  elan?: number;
}

export const OBJETS = ['loupe', 'seau', 'rampe', 'ressort', 'miroir'] as const;
export type Objet = (typeof OBJETS)[number];

export interface Piece extends Point {
  objet: Objet;
  /** Rang dans `ANGLES[objet]`. */
  cran: number;
}

/** Pourquoi rien ne bouge plus. */
export type Cause = 'glace' | 'eau' | 'crochet' | 'grain';
export type Evenement =
  'fond' | 'goutte' | 'plouf' | 'plein' | 'porte' | 'ressort' | 'etoile' | 'poele' | 'pop';

export interface Goutte extends Point {
  v: number;
}
export interface Rayon {
  points: Point[];
  /** Le point brûlant, et le rang du segment où la loupe commence à serrer la lumière. */
  foyer: Point | null;
  loupe: number | null;
  chauffe: boolean;
}

export interface Essai {
  pieces: readonly Piece[];
  t: number;
  /** 1 : bloc entier, 0 : tout a fondu. */
  glace: number;
  chaleur: number;
  prochaineGoutte: number;
  gouttes: Goutte[];
  eau: number;
  /** 0 : la porte est fermée, 1 : le seau est en bas et la porte en haut. */
  tire: number;
  grain: Point & { vx: number; vy: number; tourne: number };
  cuisson: number;
  etoile: boolean;
  calme: number;
  fin: 'pop' | Cause | null;
  /** Ce qui vient d'arriver : l'écran le montre puis vide la liste. */
  evenements: { quoi: Evenement; x: number; y: number }[];
}
