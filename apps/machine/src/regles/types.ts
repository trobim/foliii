/** La lumière de la torche est blanche ; le prisme et les verres la colorent. */
export type Couleur = 'blanc' | 'rouge' | 'jaune' | 'bleu';
/** Ce que l'enfant pose sur le plateau. */
export type Outil = 'miroir' | 'prisme' | 'rouge' | 'bleu' | 'loupe';
export type Sens = '/' | '\\';

export interface Case {
  x: number;
  y: number;
}
export interface Piece extends Case {
  outil: Outil;
  /** Ne sert qu'au miroir. */
  sens: Sens;
}
/**
 * Un niveau dessiné en lettres, une par case :
 * `.` vide, `#` caisse fixée, `> < ^ v` torche, `j r b` grain jaune, rouge, bleu,
 * `o` grain qui tombe, `X` caisse qui tombe, `g` glaçon, `M` marmite, `1` et `2` trous jumeaux.
 */
export interface Niveau {
  carte: readonly string[];
  tiroir: readonly Outil[];
}
export interface Grain extends Case {
  couleur: Couleur;
}
export interface Mobile extends Case {
  genre: 'grain' | 'caisse';
  /** Tombé dans la marmite. */
  cuit: boolean;
}
export interface Plateau {
  largeur: number;
  hauteur: number;
  torches: readonly (Case & { dx: number; dy: number })[];
  grains: readonly Grain[];
  trous: readonly (Case & { paire: string })[];
  marmites: readonly Case[];
  murs: readonly Case[];
  tiroir: readonly Outil[];
  /** Vu de face : les choses tombent. Sinon, vu de dessus. */
  chute: boolean;
  depart: Etat;
}
/** Ce qui change pendant un essai. */
export interface Etat {
  glaces: readonly Case[];
  mobiles: readonly Mobile[];
}
export interface Rayon {
  de: Case;
  a: Case;
  couleur: Couleur;
  /** Passé par une loupe : il fait fondre la glace. */
  chaud: boolean;
  /** Arrêté par le bord ou par un objet, et non par un miroir, un verre ou un trou. */
  bout: boolean;
}
export interface Lumiere {
  rayons: Rayon[];
  /** Rangs des grains éclairés par la bonne couleur. */
  allumes: Set<number>;
  /** Rangs des glaçons chauffés. */
  fondus: Set<number>;
}
export type Etape =
  | { quoi: 'fond'; glaces: Case[]; etat: Etat }
  | { quoi: 'tombe'; rang: number; chemin: Case[]; etat: Etat };
/** Pourquoi un essai rate. */
export type Cause = 'lumiere' | 'couleur' | 'glace' | 'chute';
