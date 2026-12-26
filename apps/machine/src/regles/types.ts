/** La lumière de la torche est blanche ; le prisme et les verres la colorent. */
export type Couleur = 'blanc' | 'rouge' | 'jaune' | 'bleu';
/** Ce que l'enfant pose sur le plateau. */
export type Outil =
  'miroir' | 'prisme' | 'rouge' | 'bleu' | 'loupe' | 'ciseaux' | 'poids1' | 'poids2' | 'poids3';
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
  /** Des cordes, du clou à ce qui y pend (un `o` ou un `X` de la carte). */
  cordes?: readonly { clou: readonly [number, number]; vers: readonly [number, number] }[];
  /**
   * Des poulies : d'un côté le bas d'une porte haute de deux cases, de l'autre une nacelle
   * vide, ou une caisse `X` attachée. La porte pèse de 0 à 3 points.
   */
  poulies?: readonly {
    porte: readonly [number, number];
    charge: readonly [number, number];
    poids: number;
  }[];
}
export interface Corde {
  clou: Case;
  /** Rang de ce qui y pend. */
  mobile: number;
  longueur: number;
}
export interface Poulie {
  /** Le bas de la porte. */
  porte: Case;
  charge: Case;
  poids: number;
  /** Rang de la caisse attachée ; sinon, c'est une nacelle. */
  caisse: number | null;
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
  cordes: readonly Corde[];
  poulies: readonly Poulie[];
  /** Cases où passent les cordes : on n'y pose rien. */
  prises: readonly Case[];
  /** Vu de face : les choses tombent. Sinon, vu de dessus. */
  chute: boolean;
  depart: Etat;
}
/** Ce qui change pendant un essai. */
export interface Etat {
  glaces: readonly Case[];
  mobiles: readonly Mobile[];
  /** Combien de coups de ciseaux ont été donnés, dans l'ordre où ils sont posés. */
  coupes: number;
  /** Pour chaque poulie, la porte est-elle montée ? */
  levees: readonly boolean[];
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
  | { quoi: 'tombe'; rang: number; chemin: Case[]; etat: Etat }
  | { quoi: 'balance'; rang: number; corde: Corde; fin: Case; etat: Etat }
  | { quoi: 'leve'; rang: number; etat: Etat }
  | { quoi: 'coupe'; corde: Corde; etat: Etat };
/** Pourquoi un essai rate. */
export type Cause = 'lumiere' | 'couleur' | 'glace' | 'chute';
