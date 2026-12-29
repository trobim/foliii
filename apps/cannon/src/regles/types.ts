import type { Hasard } from './hasard';
import type { Relief } from './relief';

/** 0 : les cochons d'Inde, à gauche. 1 : les renards (ou l'autre joueur), à droite. */
export type Camp = 0 | 1;
export type Monde =
  'prairie' | 'desert' | 'jungle' | 'mer' | 'neige' | 'grotte' | 'volcan' | 'lune';
export type Obstacle =
  | 'dome'
  | 'pic'
  | 'jumeaux'
  | 'arche'
  | 'aiguilles'
  | 'ile'
  | 'rochers'
  | 'mur'
  | 'sommet'
  | 'falaise';
export type Sorte = 'boulet' | 'mortier' | 'foreuse' | 'grappe' | 'fusee' | 'rebond' | 'guide';
export type Heros = 'popcorn' | 'chocolat' | 'mimou' | 'poupi';
export type Matiere = 'foin' | 'bois' | 'pierre' | 'metal' | 'or' | 'cristal' | 'toit' | 'cloche';

export interface Bloc {
  id: number;
  camp: Camp;
  matiere: Matiere;
  /** Bord gauche et haut, en pixels du jeu. */
  x: number;
  y: number;
  vy: number;
  /** Hauteur d'où il est parti, tant qu'il tombe. */
  depuis: number | null;
  pv: number;
  /** Coups qu'il encaissait au départ, quand c'est plus que sa matière. */
  max?: number;
}
export interface Canon {
  camp: Camp;
  /** Pied du canon, au milieu de sa colonne. */
  x: number;
  y: number;
  vy: number;
  depuis: number | null;
  /** Tours à passer avant de tirer : il est tombé, touché ou gelé. */
  bloque: number;
  gele: boolean;
  /** En duel : touché, il passera la prochaine manche. */
  bientot: boolean;
  /** Il a déjà passé un tour : on ne le bloque plus avant qu'il ait tiré. */
  abri: boolean;
}
/** Par combien une porte multiplie un tir. */
export type Multiple = 2 | 5 | 10;
/** Une porte qui flotte : l'obus qui la traverse en sort plusieurs fois. */
export interface Porte {
  /** Son milieu. */
  x: number;
  y: number;
  haut: number;
  multiple: Multiple;
  /** Elle ne sert qu'une fois à chaque camp, puis disparaît pour lui. */
  servie: [boolean, boolean];
}
export interface Obus {
  sorte: Sorte | 'pois' | 'carotte';
  camp: Camp;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  rebonds: number;
  /** Ce qu'une foreuse peut encore creuser, en pixels. */
  fore: number;
  /** Un obus guidé n'obéit qu'une fois. */
  guide: boolean;
  /** Le piment entraîné obéit une deuxième fois. */
  encore: boolean;
  /** Il a quitté sa base : il peut désormais la toucher. */
  sorti: boolean;
  glace: boolean;
  feu: boolean;
  /** La porte qu'il a traversée ; 0 : aucune. Une seule par tir. */
  multiple: Multiple | 0;
  /** Sa place dans la file qui sort de la porte, et le temps qu'il attend encore. */
  rang: number;
  attend: number;
}
/** Un morceau de montagne qui tombe. */
export interface Eboulis {
  x: number;
  y: number;
  vy: number;
  l: number;
  h: number;
  pixels: Uint8Array;
}
export interface Champignon {
  x: number;
  y: number;
  r: number;
}
export interface PlanBase {
  colonnes: number;
  hauteur: number;
  /** 0 : tout en foin ; plus c'est grand, plus les murs sont solides. */
  murs: number;
  /** Rangées de blocs sous la terre ; la cloche est tout en bas. */
  cave?: number;
  /** De un à trois. */
  canons?: number;
  /** Une tour géante : des terrasses, un canon sur chacune, la cloche au milieu. */
  geante?: boolean;
  /** Autour de la cloche des renards. 1 : un bloc en or dessus ; 2 : tout contre ; 3 : du cristal. */
  tresor?: number;
}
/** Ce qu'un camp a de plus que les règles de départ. */
export interface Atouts {
  /** Puissance du canon. */
  puissance: number;
  /** Tirs arrêtés par le bouclier. */
  bouclier: number;
  /** Blocs réparés à chaque tour. */
  reparation: number;
  ventilateur: number;
  /** Points de plus dans la courbe quand on vise. */
  vigie: number;
  /** Niveau de chaque obus et de chaque ami, 0 au départ. */
  obus: Partial<Record<Sorte, number>>;
  heros: Partial<Record<Heros, number>>;
}
export interface Niveau {
  numero: number;
  graine: number;
  monde: Monde;
  obstacle: Obstacle;
  /** Taille de l'obstacle, autour de 1. */
  taille: number;
  ventMax: number;
  bases: [PlanBase, PlanBase];
  munitions: [Munitions, Munitions];
  /** Ampleur des erreurs des renards, au premier tir. */
  erreur: number;
  chef: boolean;
  atouts?: [Atouts, Atouts];
  /** La porte de ce combat, s'il en a une : elles sont rares. */
  porte?: Multiple | undefined;
  /** Deux joueurs face à face. */
  duel?: boolean;
  /** Les châteaux roulent, ou sont cloués de côté à une falaise. */
  special?: 'roues' | 'falaise' | undefined;
}
export type Munitions = Partial<Record<Sorte, number>>;
export type Fait =
  | { quoi: 'tir'; camp: Camp; x: number; y: number; angle: number }
  | { quoi: 'boum'; x: number; y: number; r: number; feu: boolean; glace: boolean }
  | { quoi: 'casse' | 'fele'; bloc: Bloc }
  | { quoi: 'rebond' | 'ouvre' | 'plouf' | 'perdu' | 'perce'; x: number; y: number }
  | { quoi: 'chute'; bloc: Bloc }
  | { quoi: 'eboule' | 'eboule-fini'; x: number; y: number }
  | { quoi: 'bloque' | 'gele' | 'repare'; camp: Camp; x: number; y: number }
  | { quoi: 'tour' | 'canon'; camp: Camp }
  | { quoi: 'bouclier'; camp: Camp; x: number; y: number }
  | { quoi: 'porte'; camp: Camp; porte: Porte; x: number; y: number }
  | { quoi: 'pluie'; camp: Camp }
  /** `encore` : l'autre a droit à une riposte, le combat n'est pas fini. */
  | { quoi: 'cloche'; camp: Camp; x: number; y: number; encore: boolean }
  | { quoi: 'riposte'; camp: Camp }
  /** Fini sans qu'une cloche vienne de sonner. */
  | { quoi: 'fin' };

export interface Partie {
  niveau: Niveau;
  relief: Relief;
  blocs: Bloc[];
  canons: [Canon, Canon];
  /** Les canons de plus, de chaque côté. */
  renforts: [Canon[], Canon[]];
  /** Le canon qui vise ou vient de tirer (0 : le premier), et ceux qui tireront encore ce tour. */
  actif: number;
  file: number[];
  atouts: [Atouts, Atouts];
  /** Tirs que chaque bouclier arrêtera encore. */
  boucliers: [number, number];
  /** Sur roues : de combien chaque château a avancé vers l'autre, en pixels entiers. */
  roule: [number, number];
  champignons: Champignon[];
  portes: Porte[];
  /** Pluie de carottes : de 0 à PLUIE.pleine, pour chaque camp. */
  jauges: [number, number];
  /** La pluie tombe en ce moment. */
  pleut: boolean;
  /** Qui aide chaque camp ; personne, chez les renards. */
  equipes: [Heros[], Heros[]];
  munitions: [Munitions, Munitions];
  obus: Obus[];
  eboulis: Eboulis[];
  phase: 'vise' | 'vol' | 'chute' | 'fini';
  tour: Camp;
  /** Tirs faits par chaque camp. */
  tirs: [number, number];
  /** Tours finis par chaque camp. */
  tours: [number, number];
  vent: number;
  gagnant: Camp | null;
  /** En duel : la cloche du camp 1 a sonné, il finit la manche. */
  riposte: boolean;
  /** Les deux cloches ont sonné dans la même manche. */
  egalite: boolean;
  /** Le vent de cette manche, vu par le camp 0. */
  ventManche: number;
  /** Blocs de chaque camp au départ. */
  depart: [number, number];
  hasard: Hasard;
  faits: Fait[];
  prochainId: number;
  calme: number;
}
export interface Visee {
  sorte: Sorte;
  /** En radians, 0 = droit devant, positif = vers le haut. */
  angle: number;
  /** Entre 0 et 1. */
  force: number;
  /** Pas un obus : la pluie de carottes. Elle sait où tomber. */
  pluie?: true | undefined;
}
