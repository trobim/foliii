export type Aliment = 'carotte' | 'salade' | 'pissenlit' | 'poivron' | 'myrtille' | 'champignon';
export type Cochon = 'popcorn' | 'chocolat' | 'mimou' | 'poupi';
/** Botte de foin (roule sur sa ligne ou sa colonne), champignon arc-en-ciel, boule de maïs. */
export type Special = 'botte-h' | 'botte-v' | 'arc' | 'mais';
export type Monde = 'jardin' | 'ete' | 'automne' | 'neige' | 'volcan' | 'jungle' | 'espace';
/** Ce qu'il faut faire dans chaque monde, en plus de nourrir les convives. */
export type Mission = 'pots' | 'pasteques' | 'feuilles' | 'glace' | 'grains' | 'lianes' | 'etoiles';
/** Ce qui prend une case sans s'aligner. La pastèque et l'étoile doivent sortir par le bord. */
export type Objet = 'pot' | 'pasteque' | 'grain' | 'etoile';
/** De quel côté ça tombe. */
export type Sens = 'bas' | 'haut';

/** Ce qui occupe une case. L'identité ne change jamais : le rendu suit chaque pièce par son id. */
export interface Piece {
  readonly id: number;
  /** null : un objet, ou un champignon arc-en-ciel (il va avec tout). */
  readonly aliment: Aliment | null;
  readonly special: Special | null;
  /** Prise dans la glace ou une liane : elle ne se déplace pas, mais s'aligne avec les autres. */
  readonly prise: 'glace' | 'liane' | null;
  readonly objet: Objet | null;
  /** Un grain de maïs : combien de fois il a chauffé. */
  readonly chaleur: number;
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
  readonly mission: Mission | null;
  readonly aliments: readonly Aliment[];
  /** Cases qui n'existent pas (la forme du plateau). */
  readonly trous: readonly boolean[];
  readonly grille: readonly (Piece | null)[];
  /** Les cases couvertes de feuilles mortes. */
  readonly feuilles: readonly boolean[];
  readonly convives: readonly Convive[];
  readonly coups: number;
  /** État du hasard au premier coup : les mêmes gestes donnent toujours la même partie. */
  readonly graine: number;
}

export interface Partie {
  readonly niveau: Niveau;
  readonly grille: readonly (Piece | null)[];
  readonly feuilles: readonly boolean[];
  /** De quel côté tombera le prochain coup. */
  readonly sens: Sens;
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
  readonly genre: 'echange' | 'eclat' | 'chute' | 'pouvoir' | 'melange' | 'liane';
  readonly grille: readonly (Piece | null)[];
  readonly feuilles: readonly boolean[];
  readonly sens: Sens;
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
