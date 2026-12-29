import type { DifficulteMetal } from '@foliii/protocol';
import type { Fusil, Heros, TypeEnnemi } from './reglages';
import type { Niveau, Renfort, Wagon } from './niveau';

/** Ce que le joueur demande pendant un pas. Vient du tactile, du clavier ou d'une manette. */
export interface Commande {
  gauche: boolean;
  droite: boolean;
  haut: boolean;
  bas: boolean;
  saut: boolean;
  tir: boolean;
  solo: boolean;
  /** Où pointe le stick, en radians (0 à droite, vers le bas en positif) ; null sans stick. */
  angle: number | null;
}
/** Ce qui s'appuie : tout sauf l'angle du stick. */
export type Bouton = Exclude<keyof Commande, 'angle'>;
export const RIEN: Commande = {
  gauche: false,
  droite: false,
  haut: false,
  bas: false,
  saut: false,
  tir: false,
  solo: false,
  angle: null,
};

export interface Joueur {
  heros: Heros;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  /** Angle du canon, héros tourné vers la droite : 0 devant, négatif vers le haut. */
  visee: number;
  auSol: boolean;
  /** Pas écoulés depuis le dernier contact avec le sol. */
  enLair: number;
  sautsFaits: number;
  memoireSaut: number;
  /** Traverse les plateformes vers le bas pendant ce temps. */
  descend: number;
  vie: number;
  invincible: number;
  rage: number;
  /** Crans gagnés pour de bon, un par boss battu. */
  arme: number;
  /** Une arme ramassée, et les pas qu'il lui reste. */
  fusil: Fusil | null;
  resteFusil: number;
  /** Combien de pas elle dure en tout (pour sa jauge). */
  dureeFusil: number;
  /** L'arme d'une caisse attend ici pendant qu'on se sert d'une arme ramassée. */
  fusilCadeau: { fusil: Fusil; reste: number; duree: number } | null;
  /** La jauge d'arme : elle monte avec les écrous d'or et se vide toute seule. */
  ecrous: number;
  /** Crans que la jauge donne en ce moment. */
  palier: number;
  tirsFaits: number;
  attenteTir: number;
  /** Pas depuis le dernier tir (pour le recul à l'écran). */
  depuisTir: number;
  bonus: number;
  boue: number;
  /** La ruée de Mimou, la glissade de Poupi : les pas qu'il en reste (0 : aucune). */
  elan: number;
  sensElan: 1 | -1;
  /** Une seule fois par saut. */
  elanFait: boolean;
  /** Avant de pouvoir recommencer. */
  attenteElan: number;
  /** Les légumes déjà touchés par cet élan. */
  touchesElan: number[];
  ko: boolean;
  /** 0 à pied, 1 aux commandes, puis les pas depuis qu'il a sauté de l'avion. */
  avion: number;
  /** Sur le dos du petit dinosaure. */
  selle: boolean;
  /** La chevauchée est finie : revenir en arrière ne remet pas en selle. */
  descendu: boolean;
}

export type EtatEnnemi =
  | 'marche'
  | 'attente'
  | 'elan'
  | 'bond'
  | 'gonfle'
  | 'arrive'
  | 'canon'
  | 'mortier'
  | 'charge'
  | 'lance'
  | 'frappe'
  | 'rugit'
  | 'recule'
  | 'dort'
  | 'creuse'
  | 'perce'
  | 'remonte'
  | 'aspire'
  | 'souffle'
  | 'saute'
  | 'tombe'
  | 'pose'
  | 'balance'
  | 'enterre'
  | 'sort'
  | 'disparait'
  | 'parachute';

export interface Ennemi {
  id: number;
  type: TypeEnnemi;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  vie: number;
  vieMax: number;
  etat: EtatEnnemi;
  /** Pas écoulés dans l'état. */
  t: number;
  /** Numéro d'attaque (les boss alternent). */
  tour: number;
  /** Coups encore à donner dans l'attaque en cours. */
  coups: number;
  touche: number;
  /** Ce que le bouclier peut encore arrêter. */
  bouclier: number;
  /** Là où est accrochée la corde du matelot, ou là où l'artichaut va piquer. */
  ancre?: number;
  /** Pas pendant lesquels il reste givré. */
  gele: number;
  /** Il n'a pas bougé au dernier pas : il attend ou se prépare (voir DIFFICULTES). */
  pose: boolean;
  /** Pas pendant lesquels le feu de Mimou le brûle encore. */
  feu: number;
}

export type TypeTir =
  | 'mais'
  | 'brasier'
  | 'boule'
  | 'roquette'
  | 'pois'
  | 'boulet'
  | 'bulbe'
  | 'fleuron'
  | 'onde'
  | 'flammes'
  | 'couvercle'
  | 'pioche'
  | 'stalactite'
  | 'givre'
  | 'neige'
  | 'cube'
  | 'braise'
  | 'echalote'
  | 'meteore'
  | 'geyser'
  | 'feu'
  | 'guitare'
  | 'charbon'
  | 'poutre'
  | 'vapeur'
  | 'canon'
  | 'tonneau'
  | 'boulet-fer'
  | 'crochet'
  | 'follets'
  | 'flammeche'
  | 'gousse'
  | 'cri'
  | 'soupe'
  | 'fouet'
  | 'presse'
  | 'conserve'
  | 'cle'
  | 'bombe'
  | 'fusees'
  | 'laser'
  | 'orbe'
  | 'meteorite'
  | 'harpon'
  | 'torpille'
  | 'piquant'
  | 'encre'
  | 'tentacule'
  | 'grenade'
  | 'perle'
  | 'rocher'
  | 'coquille'
  | 'crachat'
  | 'vinaigre'
  | 'pointe'
  | 'cornichon'
  | 'feuille'
  | 'ancre'
  | 'goudron'
  | 'etoile'
  | 'balle'
  | 'pousse'
  | 'missile'
  | 'petit-roulant'
  | 'pneu'
  | 'boulon'
  | 'vinyle'
  | 'faisceau'
  | 'bandelette'
  | 'caillou'
  | 'fleche'
  | 'dard'
  | 'larme'
  | 'machoire'
  | 'pot'
  | 'rune'
  | 'venin'
  | 'boule-or'
  | 'or'
  | 'cuillere'
  | 'sort'
  | 'carreau'
  | 'herse'
  | 'trait'
  | 'crouton'
  | 'maree'
  | 'potion'
  | 'cage'
  | 'cle'
  | 'malefice'
  | 'chou-geant'
  | 'petit-chou'
  | 'couronne'
  | 'mur'
  | 'flamme-piment'
  | 'petard'
  | 'tarte'
  | 'noyau'
  | 'auto'
  | 'haltere'
  | 'flamme-bleue'
  | 'nuee'
  | 'nacelle'
  | 'jongle'
  | 'homme'
  | 'double'
  | 'carte'
  | 'cerceau'
  | 'colombe'
  | 'fourche'
  | 'botte-foin'
  | 'balle-ronde'
  | 'spore'
  | 'moisi'
  | 'goutte'
  | 'salade'
  | 'boule-neige'
  | 'avalanche'
  | 'canette'
  | 'sauce'
  | 'balle'
  | 'lasso';
export interface Tir {
  id: number;
  type: TypeTir;
  ami: boolean;
  /** Popcorn au caramel, roquette, flamme ou boule de neige géante. */
  gros?: boolean;
  /** Pour ce qui traverse : les légumes déjà touchés. */
  touches?: number[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  reste: number;
  /** Où un boulet de mortier va tomber (repère au sol). */
  cible?: number;
  /** Ce qu'il faut de tirs pour casser un tonneau ou éteindre une flammèche. */
  vie?: number;
  /** La clé du mécano : ce qui la ramène, en pixels par pas et par pas. */
  rappel?: number;
  /** Une dalle de l'énigme : sa largeur. Avec `gros`, c'est la bonne : elle ne brûle pas. */
  large?: number;
  /** Une flèche du rideau : où est la trouée de sa volée. */
  trouee?: number;
  /** Où en est l'ondulation d'un sortilège. */
  phase?: number;
  /** Un mur de feu se montre tant de pas avant d'avancer ; l'homme-canon a encore tant de bonds. */
  attend?: number;
  /** Une nacelle tourne autour de ce point, même si la roue s'en va. */
  pivot?: number;
  /** Une nacelle tourne dans ce sens. */
  sens?: number;
  /** Les pas du héros que son double va refaire : x, y, x, y… */
  trace?: number[];
  /** Rebondit et roule au sol au lieu d'éclater. */
  roule?: boolean;
}
export interface Obstacle {
  type: 'sacs' | 'caisse';
  x: number;
  l: number;
  h: number;
  vie: number;
  contenu: 'carotte' | 'mais' | undefined;
  touche: number;
}
export interface Bonus {
  id: number;
  type: 'carotte' | 'mais' | 'ecrou' | Fusil;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

/** Ce qui vient de se passer : l'affichage en fait des particules, des secousses et des sons. */
export type Evenement =
  | { type: 'tir'; heros: Heros; fusil: Fusil | null; x: number; y: number; angle: number }
  | { type: 'tirEnnemi'; quoi: TypeTir; x: number; y: number }
  | { type: 'impact'; x: number; y: number }
  | { type: 'explosion'; x: number; y: number; rayon: number }
  | { type: 'ecrase'; quoi: TypeEnnemi; x: number; y: number }
  | { type: 'casse'; quoi: 'sacs' | 'caisse' | 'pierre'; x: number; y: number }
  | { type: 'saut'; x: number; y: number; double: boolean }
  | { type: 'elan'; heros: Heros; x: number; y: number }
  | { type: 'gele'; x: number; y: number }
  | { type: 'atterrit'; x: number; y: number }
  | { type: 'aie'; x: number; y: number }
  | { type: 'ko'; x: number; y: number }
  | { type: 'bonus'; quoi: Bonus['type']; x: number; y: number }
  | { type: 'armePlus'; x: number; y: number }
  | { type: 'ragePleine' }
  | { type: 'solo'; x: number; y: number }
  | { type: 'meche'; x: number; y: number }
  | { type: 'arene' }
  | { type: 'avance' }
  | { type: 'reprise' }
  | { type: 'boss'; quoi: TypeEnnemi }
  | { type: 'bouclier'; x: number; y: number; casse: boolean }
  | { type: 'frappe'; x: number; y: number }
  | { type: 'fissure'; x: number; y: number }
  | { type: 'verre'; x: number; y: number; l: number }
  | { type: 'rafale' }
  | { type: 'lave'; x: number; y: number }
  | { type: 'soupe'; x: number; y: number }
  | { type: 'presse'; x: number; y: number }
  | { type: 'nuage'; x: number; y: number }
  | { type: 'champ'; x: number; y: number }
  | { type: 'bulles'; x: number; y: number }
  | { type: 'decolle'; engin: 'avion' | 'sous-marin'; x: number; y: number }
  | { type: 'enSelle'; x: number; y: number }
  | { type: 'tampon'; x: number; y: number }
  | { type: 'plouf'; x: number; y: number }
  | { type: 'ressort'; x: number; y: number }
  | { type: 'hurle'; x: number; y: number; grave?: boolean }
  | { type: 'coulee'; train: boolean }
  | { type: 'sifflet' }
  | { type: 'victoire' };

export interface Plateforme {
  x: number;
  y: number;
  l: number;
  verre: boolean;
  /** Vitre : pas écoulés depuis qu'on a marché dessus, 0 si elle est intacte. */
  casse: number;
  /** Un wagonnet : il va de `de` à `a` et revient, en `periode` pas. */
  wagon?: Wagon;
  /** Un croûton du cuisinier : il disparaît dans tant de pas. */
  reste?: number;
}
/** `t` : 0 accrochée, puis elle tremble, puis elle est tombée. */
export interface Stalactite {
  x: number;
  t: number;
}

export interface AreneEnCours {
  index: number;
  vague: number;
  t: number;
  attendus: Renfort[];
}

export interface Monde {
  niveau: Niveau;
  difficulte: DifficulteMetal;
  phase: 'jeu' | 'perdu' | 'gagne';
  /** Pas depuis le début de la partie. */
  t: number;
  /** Pas depuis la chute du héros ou du boss. */
  fin: number;
  alea: number;
  prochainId: number;
  camera: number;
  largeurVue: number;
  /** Le vent qui pousse le héros en ce moment, en pixels par pas. */
  vent: number;
  /** Jusqu'où est arrivé le mur de lave ; null tant qu'il ne poursuit personne. */
  coulee: number | null;
  joueur: Joueur;
  ennemis: Ennemi[];
  tirs: Tir[];
  obstacles: Obstacle[];
  plateformes: Plateforme[];
  stalactites: Stalactite[];
  /** Les champignons ressorts ; `t` : pas depuis le dernier rebond. */
  ressorts: { x: number; t: number }[];
  bonus: Bonus[];
  apparitionsFaites: number;
  arenesFaites: number;
  arene: AreneEnCours | null;
  reprise: number;
  score: number;
  legumes: number;
  sansCarotte: number;
  sansFusil: number;
  chutes: number;
  avant: Commande;
  evenements: Evenement[];
}
