export type Aliment = 'carotte' | 'salade' | 'pissenlit' | 'poivron' | 'myrtille' | 'champignon';
export type Cochon = 'popcorn' | 'chocolat' | 'mimou' | 'poupi';
/** Botte de foin (roule sur sa ligne ou sa colonne), champignon arc-en-ciel, boule de maïs. */
export type Special = 'botte-h' | 'botte-v' | 'arc' | 'mais';
export type Monde = 'jardin' | 'neige' | 'volcan' | 'jungle' | 'espace';

/** Ce qui occupe une case. L'identité ne change jamais : le rendu suit chaque pièce par son id. */
export interface Piece {
  readonly id: number;
  /** null : un pot, ou un champignon arc-en-ciel (il va avec tout). */
  readonly aliment: Aliment | null;
  readonly special: Special | null;
  /** Prise dans la glace : elle ne se déplace pas, mais s'aligne avec les autres. */
  readonly glace: boolean;
  /** Un pot retourné : rien à aligner, il casse quand on aligne à côté. */
  readonly pot: boolean;
}

/** Colonne par colonne serait plus court à la chute, mais ligne par ligne se lit mieux. */
export type Grille = (Piece | null)[];

export interface Convive {
  readonly qui: Cochon;
  readonly envie: Aliment;
  /** Combien il faut pour remplir son ventre une fois. */
  readonly faim: number;
  readonly recu: number;
  /** Combien de fois il faut encore remplir son ventre (0 : il a bien mangé). */
  readonly tours: number;
}

export interface Niveau {
  readonly numero: number;
  readonly monde: Monde;
  readonly aliments: readonly Aliment[];
  /** Cases qui n'existent pas (la forme du plateau). */
  readonly trous: readonly boolean[];
  readonly grille: readonly (Piece | null)[];
  readonly convives: readonly Convive[];
  readonly coups: number;
  /** État du hasard au premier coup : les mêmes gestes donnent toujours la même partie. */
  readonly graine: number;
}

export interface Partie {
  readonly niveau: Niveau;
  readonly grille: readonly (Piece | null)[];
  readonly convives: readonly Convive[];
  readonly coups: number;
  /** Coups gratuits offerts par Poupi. */
  readonly gel: number;
  readonly score: number;
  readonly alea: number;
  readonly prochainId: number;
  readonly fin: 'gagne' | 'perdu' | null;
  /** Un goûter a été mangé pendant cette partie. */
  readonly gouter: boolean;
}

export type Effet =
  | { readonly genre: 'botte'; readonly i: number; readonly sens: 'h' | 'v' }
  | { readonly genre: 'mais'; readonly i: number; readonly rayon: number }
  | { readonly genre: 'arc'; readonly i: number; readonly cases: readonly number[] };

/** Une image clé de la partie. Le rendu compare les grilles et anime ce qui a changé. */
export interface Etape {
  readonly genre: 'echange' | 'eclat' | 'chute' | 'pouvoir' | 'melange';
  readonly grille: readonly (Piece | null)[];
  readonly convives: readonly Convive[];
  readonly score: number;
  readonly gel: number;
  /** Ce qui vient d'éclater : où, quoi, et pour quel convive (sa place, ou null). */
  readonly manges: readonly { i: number; id: number; pour: number | null }[];
  readonly effets: readonly Effet[];
  /** Pouvoir : quel convive saute, et où. */
  readonly convive?: number;
  readonly centre?: number;
}
