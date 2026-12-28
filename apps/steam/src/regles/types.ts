import type { Hasard } from './hasard';
import type { Route } from './route';
import type { Terrain } from './terrains';

export type GenreZombie =
  | 'tomate'
  | 'petit-pois'
  | 'carotte'
  | 'oignon'
  | 'aubergine'
  | 'patate'
  | 'citrouille'
  | 'radis'
  | 'chou'
  | 'bruxelles';
export type GenreMachine =
  'tour' | 'theiere' | 'eclair' | 'atelier' | 'catapulte' | 'caramel' | 'ventilo';
/** Ce qu'on choisit deux fois par niveau. Les quatre premiers durent jusqu'à la fin du niveau. */
export type GenreBonus = 'trois' | 'gros' | 'botte' | 'aimant' | 'dome' | 'gel';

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
  /** Fois leur vie ordinaire. */
  readonly solide?: number;
}
export interface Niveau {
  readonly numero: number;
  readonly vagues: readonly Vague[];
  /** Un défi : ils arrivent de plus en plus forts, jusqu'à la chute de l'usine. */
  readonly siege?: true;
}

export interface Zombie {
  readonly id: number;
  readonly genre: GenreZombie;
  readonly geant: boolean;
  readonly fiche: Fiche;
  readonly route: Route;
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
  /** Ce que le ventilo doit encore lui faire reculer, et les secondes où il y résiste. */
  recul: number;
  resiste: number;
}
export interface Tir {
  x: number;
  y: number;
  readonly vx: number;
  readonly vy: number;
  vie: number;
  readonly degats: number;
  readonly eclat: number;
}
/** Le gros popcorn de la catapulte, en l'air. */
export interface Obus {
  readonly de: { readonly x: number; readonly y: number };
  readonly x: number;
  readonly y: number;
  age: number;
  readonly duree: number;
  readonly rayon: number;
  readonly degats: number;
}
/** Une flaque de caramel : on y colle. */
export interface Flaque {
  readonly x: number;
  readonly y: number;
  readonly rayon: number;
  readonly frein: number;
  readonly chaleur: number;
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
  /** `null` : un carré libre, où l'on choisit. */
  genre: GenreMachine | null;
  readonly x: number;
  readonly y: number;
  prix: readonly number[];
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
  | { readonly quoi: 'construit' | 'souffle' | 'choisir'; readonly machine: Machine }
  | { readonly quoi: 'lance' | 'boum' | 'caramel'; readonly x: number; readonly y: number }
  | { readonly quoi: 'eclair'; readonly points: readonly { x: number; y: number }[] }
  | {
      readonly quoi:
        'etourdi' | 'sifflet' | 'patron' | 'tresor' | 'bonus' | 'gele' | 'gagne' | 'perdu';
    };

export interface Partie {
  readonly niveau: Niveau;
  readonly terrain: Terrain;
  etat: 'joue' | 'gagne' | 'perdu';
  temps: number;
  readonly hasard: Hasard;
  suivant: number;
  /** Les zombies encore à venir, du plus proche au plus lointain. */
  readonly file: {
    readonly id: number;
    readonly genre: GenreZombie;
    readonly geant: boolean;
    readonly solide: number;
    readonly voie: number;
    readonly route: Route;
    readonly quand: number;
  }[];
  readonly heros: Heros;
  zombies: Zombie[];
  tirs: Tir[];
  obus: Obus[];
  flaques: Flaque[];
  rouages: Rouage[];
  readonly machines: Machine[];
  readonly copains: Copain[];
  /** Rouages en poche. */
  poche: number;
  /** Popcorn qui reste dans l'usine. */
  popcorn: number;
  sifflet: number;
  /** Les moments où l'on choisit un bonus, encore à venir. */
  readonly pauses: number[];
  /** Le jeu attend : un de ces bonus, à prendre avec `prendreBonus`. */
  choix: readonly GenreBonus[] | null;
  readonly bonus: Set<GenreBonus>;
  /** Secondes où les zombies restent gelés. */
  gel: number;
  /** Secondes de gel déjà passées : la file attendait, elle aussi. */
  retard: number;
  evenements: Evenement[];
}
/** La manette : une direction, de longueur 0 à 1. */
export interface Manette {
  readonly x: number;
  readonly y: number;
}
