import type { Hasard } from './hasard';
import type { Terrain } from './terrains';

export type GenreZombie =
  'tomate' | 'petit-pois' | 'carotte' | 'oignon' | 'aubergine' | 'patate' | 'citrouille';
export type GenreMachine = 'tour' | 'theiere' | 'eclair' | 'atelier';

/** Ce que vaut un zombie : sa vie, son pas, ce qu'il laisse, ce qu'il mange. */
export interface Fiche {
  readonly pv: number;
  readonly vitesse: number;
  readonly rouages: number;
  readonly mange: number;
}

/** Un bout de la colonne : `rangs` rangées de `large` zombies, une toutes les `ecart` secondes. */
export interface Vague {
  readonly genre: GenreZombie;
  readonly geant?: boolean;
  readonly rangs: number;
  readonly large: number;
  readonly ecart: number;
  /** Secondes de calme avant. */
  readonly pause?: number;
}
export interface Niveau {
  readonly numero: number;
  readonly vagues: readonly Vague[];
}

export interface Zombie {
  readonly id: number;
  readonly genre: GenreZombie;
  readonly geant: boolean;
  readonly fiche: Fiche;
  /** Distance parcourue sur la route. */
  d: number;
  readonly voie: number;
  x: number;
  y: number;
  /** Vers où il marche : -1 à gauche, 1 à droite. */
  sens: number;
  pv: number;
  /** Secondes écoulées depuis le dernier coup reçu. */
  touche: number;
  /** Dans la vapeur : la part de sa vitesse qui lui reste. */
  frein: number;
  /** Secondes de course, après un coup de sifflet. */
  elan: number;
}
export interface Tir {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  vie: number;
}
export interface Rouage {
  readonly id: number;
  x: number;
  y: number;
  vie: number;
  /** Déjà en route vers Popcorn. */
  attire: boolean;
}
export interface Machine {
  readonly genre: GenreMachine;
  readonly x: number;
  readonly y: number;
  readonly prix: readonly number[];
  /** 0 : rien n'est construit. */
  taille: number;
  /** Rouages déjà versés pour la taille suivante. */
  verse: number;
  recharge: number;
  /** Se montre quand la première tour est debout. */
  ouvert: boolean;
}
export interface Copain {
  x: number;
  y: number;
  sens: number;
}
export interface Heros {
  x: number;
  y: number;
  /** Là où il vise, ou là où il va. */
  angle: number;
  marche: boolean;
  recharge: number;
  etourdi: number;
  tranquille: number;
  /** Secondes passées sans bouger. */
  immobile: number;
  /** L'endroit touché du doigt : il y court tout seul. */
  but: { readonly x: number; readonly y: number } | null;
}

/** Ce qui vient d'arriver, pour l'image et le son. */
export type Evenement =
  | { readonly quoi: 'tir'; readonly x: number; readonly y: number; readonly angle: number }
  | { readonly quoi: 'touche' | 'eclate'; readonly zombie: Zombie }
  | { readonly quoi: 'mange'; readonly zombie: Zombie }
  | { readonly quoi: 'rouage' | 'verse'; readonly x: number; readonly y: number }
  | { readonly quoi: 'construit'; readonly machine: Machine }
  | { readonly quoi: 'eclair'; readonly points: readonly { x: number; y: number }[] }
  | { readonly quoi: 'etourdi' | 'sifflet' | 'patron' | 'gagne' | 'perdu' };

export interface Partie {
  readonly niveau: Niveau;
  readonly terrain: Terrain;
  etat: 'joue' | 'gagne' | 'perdu';
  temps: number;
  readonly hasard: Hasard;
  suivant: number;
  /** Les zombies encore à venir, du plus proche au plus lointain. */
  readonly file: {
    readonly genre: GenreZombie;
    readonly geant: boolean;
    readonly voie: number;
    readonly quand: number;
  }[];
  readonly heros: Heros;
  zombies: Zombie[];
  tirs: Tir[];
  rouages: Rouage[];
  readonly machines: Machine[];
  readonly copains: Copain[];
  /** Rouages en poche. */
  poche: number;
  /** Popcorn qui reste dans l'usine. */
  popcorn: number;
  sifflet: number;
  evenements: Evenement[];
}
/** La manette : une direction, de longueur 0 à 1. */
export interface Manette {
  readonly x: number;
  readonly y: number;
}
