/** Les cochons d'Inde qu'on pose, et le maïs qui rapporte. */
export type Defenseur = 'mais' | 'bebe' | 'geant' | 'mimou' | 'chocolat' | 'popcorn';
/** Ceux qui veulent le foin. */
export type Ennemi =
  'carotte' | 'robot' | 'renard' | 'pot' | 'traineau' | 'geante' | 'carottine' | 'boss';
export type Surprise =
  'aucune' | 'brume' | 'rochers' | 'carottes' | 'renards' | 'aspirateurs' | 'pluie';
export type Ambiance = 'jour' | 'soir' | 'nuit' | 'neige';

export interface Arrivee {
  /** En secondes depuis le début du niveau. */
  readonly t: number;
  readonly qui: Ennemi;
  readonly rang: number;
}
export interface Niveau {
  readonly numero: number;
  readonly surprise: Surprise;
  readonly ambiance: Ambiance;
  /** Cases où l'on ne peut rien poser (`rang * COLONNES + colonne`). */
  readonly rochers: readonly number[];
  readonly equipe: readonly Defenseur[];
  readonly arrivees: readonly Arrivee[];
  /** Les moments où une grosse vague est annoncée. */
  readonly vagues: readonly number[];
}

export interface Garde {
  readonly id: number;
  readonly qui: Defenseur;
  readonly rang: number;
  readonly col: number;
  pv: number;
  /** Secondes avant de pouvoir agir de nouveau. */
  attente: number;
  /** Popcorn est en l'air : secondes avant l'impact, et l'ennemi visé. */
  vol: number;
  cible: number;
}
export interface Intrus {
  readonly id: number;
  readonly qui: Ennemi;
  rang: number;
  /** Position en cases : 0 = bord de la grange, COLONNES = bord de la haie. */
  x: number;
  pv: number;
  /** Le pot de fleurs sur la tête. */
  casque: number;
  /** Secondes encore prisonnier des lianes. */
  tenu: number;
  /** Le renard saute une seule fois. */
  saut: boolean;
  /** Secondes de bond restantes (il est en l'air). */
  bond: number;
  /** Il pousse un défenseur en ce moment. */
  pousse: boolean;
  /** Le boss crache un petit de temps en temps. */
  attente: number;
}
export interface Pepin {
  readonly id: number;
  readonly rang: number;
  x: number;
}
/** Un popcorn posé dans l'herbe, à toucher. */
export interface Grain {
  readonly id: number;
  /** En cases ; `x` de 0 à COLONNES, `y` de 0 à RANGS. */
  x: number;
  y: number;
  reste: number;
}
export interface Botte {
  /** null : elle attend encore. */
  x: number | null;
  partie: boolean;
}

/** Ce qui vient de se passer, pour les images et les sons. */
export type Evenement =
  | { quoi: 'grain'; id: number; de: number | null }
  | { quoi: 'aspire'; id: number; par: number }
  | { quoi: 'crache'; garde: number }
  | { quoi: 'flamme'; garde: number }
  | { quoi: 'lianes'; garde: number; intrus: number }
  | { quoi: 'saute'; garde: number; intrus: number }
  | { quoi: 'choc'; garde: number; rang: number; x: number }
  | { quoi: 'touche'; intrus: number }
  | { quoi: 'casse'; intrus: number }
  | { quoi: 'bond'; intrus: number }
  | { quoi: 'battu'; intrus: Intrus }
  | { quoi: 'miam'; garde: number; x: number }
  | { quoi: 'rentre'; garde: Garde }
  | { quoi: 'botte'; rang: number }
  | { quoi: 'vague'; derniere: boolean }
  | { quoi: 'fin' };

export interface Partie {
  readonly niveau: Niveau;
  t: number;
  popcorn: number;
  /** Secondes avant de pouvoir reposer chaque sorte. */
  recharge: Partial<Record<Defenseur, number>>;
  gardes: Garde[];
  intrus: Intrus[];
  pepins: Pepin[];
  grains: Grain[];
  bottes: Botte[];
  prochaine: number;
  prochaineVague: number;
  prochainGrain: number;
  /** Popcorns ramassés depuis le début. */
  ramasses: number;
  battus: number;
  fin: 'gagne' | 'perdu' | null;
  /** Le rang par où le foin est parti. */
  rangPerdu: number;
  id: number;
  hasard: number;
  evenements: Evenement[];
}
