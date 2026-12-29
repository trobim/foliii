/**
 * Tous les chiffres de Popcorn Metal. Unités : pixels du jeu (écran de 360 de haut) et pas de
 * simulation (60 par seconde).
 */
import type { DifficulteMetal } from '@foliii/protocol';

export type Heros = 'popcorn' | 'chocolat' | 'mimou' | 'poupi';
export type TypeEnnemi =
  | 'patate'
  | 'pois'
  | 'tomate'
  | 'tank'
  | 'piment'
  | 'aubergine'
  | 'oignon'
  | 'brocolosse'
  | 'radis'
  | 'ail'
  | 'chourave'
  | 'baron'
  | 'poireau'
  | 'celeri'
  | 'glacon'
  | 'frigo'
  | 'epi'
  | 'echalote'
  | 'navet'
  | 'roi'
  | 'bandit'
  | 'draisine'
  | 'chauffeur'
  | 'loco'
  | 'flibustier'
  | 'matelot'
  | 'canonnier'
  | 'capitaine'
  | 'zombie'
  | 'vampire'
  | 'follet'
  | 'fantome'
  | 'chef'
  | 'soldat'
  | 'batteur'
  | 'mixeur'
  | 'para'
  | 'haricot'
  | 'mecano'
  | 'artichaut'
  | 'astro'
  | 'soucoupe'
  | 'robot'
  | 'empereur'
  | 'requin'
  | 'plongeur'
  | 'meduse'
  | 'crabe'
  | 'ballon'
  | 'mine'
  | 'pince'
  | 'commandant'
  | 'kraken'
  | 'raptor'
  | 'ptero'
  | 'oeuf'
  | 'ankylo'
  | 'cracheur'
  | 'stego'
  | 'trice'
  | 'reine'
  | 'trex'
  | 'tortue'
  | 'murene'
  | 'rutabaga'
  | 'baleine'
  | 'baudroie'
  | 'rhubarbe'
  | 'maman'
  | 'diplo'
  | 'spino'
  | 'mammouth'
  | 'robodis'
  | 'ninja'
  | 'helico'
  | 'emeutier'
  | 'viseur'
  | 'skateur'
  | 'sensei'
  | 'helichou'
  | 'sumo'
  | 'metro'
  | 'dragster'
  | 'araignee'
  | 'dj'
  | 'robochou'
  | 'momie'
  | 'scarabee'
  | 'jarre'
  | 'okra'
  | 'vautour'
  | 'gardien'
  | 'scorpion'
  | 'croco'
  | 'genie'
  | 'sphinx'
  | 'momiarque'
  | 'cobra'
  | 'scarabor'
  | 'pharaon'
  | 'chevalier'
  | 'apprenti'
  | 'chauve'
  | 'arbaletrier'
  | 'gargouille'
  | 'mimic'
  | 'panais'
  | 'archer'
  | 'cuistot'
  | 'geolier'
  | 'sorciere'
  | 'catapulte'
  | 'romanesco'
  | 'dragon'
  | 'autotampon'
  | 'choufleur'
  | 'echassier'
  | 'diablotin'
  | 'esprit'
  | 'artificier'
  | 'avocat'
  | 'costaud'
  | 'comte'
  | 'patisson'
  | 'clown'
  | 'hommecanon'
  | 'voyante'
  | 'loyal'
  | 'fourcheur'
  | 'botte'
  | 'sporeux'
  | 'mineur'
  | 'fourchette'
  | 'tasse'
  | 'skieur'
  | 'boulette'
  | 'cowboy'
  | 'cavalier'
  | 'tracteur'
  | 'germe'
  | 'essoreuse'
  | 'yeti'
  | 'jalapeno';

export const HAUTEUR_VUE = 360;
export const LARGEUR_VUE = { min: 480, max: 880 };
/** Hauteur (y) du dessus de la terre. */
export const SOL = 292;
export const GRAVITE = 0.32;
export const CHUTE_MAX = 7;

export interface ReglageHeros {
  vitesse: number;
  saut: number;
  /** Nombre de sauts avant de retoucher le sol. */
  sauts: number;
  vie: number;
  cadence: number;
  /** Cadence pendant le bonus « maïs doré ». */
  cadenceBonus: number;
}
/**
 * Le saut est toujours entier, même sur une pression très brève : sur un téléphone on tapote, et
 * un saut raccourci n'atteignait pas les plateformes (56 de haut).
 */
export const HEROS: Record<Heros, ReglageHeros> = {
  popcorn: { vitesse: 2.5, saut: 6.9, sauts: 2, vie: 8, cadence: 6, cadenceBonus: 6 },
  chocolat: { vitesse: 2.05, saut: 7, sauts: 1, vie: 12, cadence: 32, cadenceBonus: 18 },
  mimou: { vitesse: 2.3, saut: 7, sauts: 1, vie: 9, cadence: 6, cadenceBonus: 4 },
  poupi: { vitesse: 2.15, saut: 7, sauts: 1, vie: 10, cadence: 17, cadenceBonus: 10 },
};
/** Points forts montrés sur la page des héros, de 1 à 5 (à accorder avec HEROS et les armes). */
export const FORCES: Record<Heros, { vie: number; vitesse: number; force: number }> = {
  popcorn: { vie: 3, vitesse: 4, force: 3 },
  chocolat: { vie: 5, vitesse: 3, force: 4 },
  mimou: { vie: 3, vitesse: 3, force: 5 },
  poupi: { vie: 4, vitesse: 3, force: 3 },
};
export const BOITE_HEROS = { l: 26, h: 50 };
/** Angles du tir au clavier et à la croix ; le stick, lui, vise où il veut. */
export const VISEE = {
  diagonale: Math.PI / 4,
  haut: -Math.PI / 2,
  bas: Math.PI / 2,
  /** Debout par terre, on ne creuse pas : on vise au plus bas devant ses pattes. */
  auSol: 0.4,
  /** Un pouce qui court tout droit tremble toujours un peu : sous cet angle, on tire à plat. */
  aPlat: 0.1,
  /** Le stick presque vertical ne retourne pas le héros. */
  demiTour: 0.16,
  /** Au-delà de cet angle, la roquette ne fait plus reculer Chocolat. */
  recul: 1.2,
};
/** L'épaule autour de laquelle tourne l'arme, depuis les pieds, et la longueur jusqu'au canon. */
export const ARME_TENUE: Record<Heros, { x: number; y: number; l: number }> = {
  popcorn: { x: 5, y: -25, l: 42 },
  chocolat: { x: 4, y: -28, l: 45 },
  mimou: { x: 5, y: -20, l: 45 },
  poupi: { x: 4, y: -20, l: 47 },
};
/**
 * Le chalumeau au piment de Mimou : il porte peu, mais traverse toute une file, et le légume
 * touché continue de brûler (`feu` pas, un dégât tous les `chaque`). En avion, il porte plus loin.
 */
export const BRASIER = {
  vitesse: 6,
  degats: 1,
  duree: 15,
  enAvion: 34,
  dispersion: 0.2,
  feu: 90,
  chaque: 30,
};
/** Les boules de neige de Poupi : le légume givré devient un bloc sur lequel on monte. */
export const BOULE = { vitesse: 7.4, degats: 3, duree: 80, gravite: 0.13, elan: 0.9, gel: 200 };
/**
 * Le deuxième appui sur SAUT, en l'air. Mimou fonce tout droit dans une traînée de feu : rien ne la
 * touche pendant `duree` pas, puis encore pendant `reste` pas.
 */
export const FONCE = { vitesse: 7.4, duree: 15, reste: 10, degats: 4, repos: 40, pique: 3 };
/** Pour les deux. Sous `bas`, en retombant, l'appui attend le sol ; `portee` et `dessous` : ce que l'élan touche autour. */
export const ELAN = { bas: 26, portee: 22, dessous: 14 };
/** Quand la glace fond sous Poupi, il rebondit, un instant à l'abri. */
export const FONTE = { rebond: 5, abri: 45 };
/** Poupi, lui, plonge et glisse sur le ventre : il passe sous les tirs et givre ce qu'il touche. */
export const GLISSE = {
  plonge: 6.5,
  vitesse: 5.2,
  duree: 34,
  degats: 2,
  gel: 120,
  h: 26,
  epaule: -10,
};

/** Sauter encore un peu après avoir quitté le bord, ou un peu avant de toucher le sol. */
export const TOLERANCE_BORD = 7;
export const MEMOIRE_SAUT = 8;
/** Pattes à quelques pixels sous une plateforme en retombant : on se hisse dessus. */
export const AIDE_PLATEFORME = 8;
export const INVINCIBLE_APRES_COUP = 75;
export const DUREE_BONUS = 60 * 9;

export const MAIS = { vitesse: 8.5, degats: 1, duree: 58, dispersion: 0.05, eventail: 0.2 };
export const ROQUETTE = {
  vitesse: 4,
  acceleration: 0.28,
  vitesseMax: 10,
  degats: 5,
  souffle: 3,
  rayon: 48,
  duree: 90,
};
/**
 * Le butin : les légumes écrasés lâchent des écrous d'or qui remplissent la jauge d'arme. Elle se
 * vide toute seule (`fuite` par pas) : plus on enchaîne, plus l'arme reste forte.
 */
export const ECROUS = {
  paliers: [6, 16],
  max: 26,
  fuite: 1 / 110,
  /** Un cran gagné ne se perd que nettement sous son palier : pas de clignotement. */
  marge: 3,
  aimant: 80,
  duree: 60 * 9,
  points: 10,
};
/** Les armes que lâchent certains légumes. Comme le maïs doré, elles ne durent qu'un moment. */
export type Fusil =
  | 'pois'
  | 'flammes'
  | 'bulbes'
  | 'couvercle'
  | 'pioche'
  | 'givre'
  | 'guitare'
  | 'vapeur'
  | 'canon'
  | 'follets'
  | 'conserve'
  | 'fusees'
  | 'laser'
  | 'harpon';
export const FUSILS = {
  pois: { cadence: 7, vitesse: 7.5, degats: 1, reste: 60, eventail: [-0.13, 0, 0.13] },
  flammes: { cadence: 4, vitesse: 5.2, degats: 1, reste: 26, eventail: [0] },
  bulbes: { cadence: 24, vitesse: 6.4, degats: 5, reste: 160, eventail: [0] },
  couvercle: { cadence: 28, vitesse: 7, degats: 3, reste: 64, eventail: [0] },
  pioche: { cadence: 17, vitesse: 7.6, degats: 3, reste: 120, eventail: [0] },
  givre: { cadence: 11, vitesse: 7, degats: 2, reste: 62, eventail: [-0.12, 0.12] },
  guitare: { cadence: 16, vitesse: 8, degats: 4, reste: 74, eventail: [0] },
  vapeur: { cadence: 9, vitesse: 6.4, degats: 2, reste: 24, eventail: [-0.1, 0.1] },
  follets: { cadence: 15, vitesse: 4.8, degats: 3, reste: 120, eventail: [0] },
  canon: { cadence: 25, vitesse: 6.6, degats: 5, reste: 100, eventail: [0] },
  conserve: { cadence: 19, vitesse: 6, degats: 4, reste: 130, eventail: [0] },
  fusees: { cadence: 30, vitesse: 4.4, degats: 3, reste: 80, eventail: [-0.17, 0, 0.17] },
  laser: { cadence: 14, vitesse: 14, degats: 3, reste: 60, eventail: [0] },
  harpon: { cadence: 21, vitesse: 11, degats: 5, reste: 70, eventail: [0] },
} as const satisfies Record<
  Fusil,
  { cadence: number; vitesse: number; degats: number; reste: number; eventail: readonly number[] }
>;
export const BULBE = { gravite: 0.2, elan: 2.2, souffle: 4, rayon: 56 };
/** Les pioches volent en cloche et traversent tout ce qu'elles rencontrent. */
export const PIOCHE = { gravite: 0.17, elan: 1.7 };
/** Le canon de poche : son boulet retombe, puis roule à travers toute la file. */
export const BOULET = { gravite: 0.22, elan: 1.4 };
/** Les feux follets du lance-follets tournent tout seuls vers le légume le plus proche. */
export const FOLLETS = { portee: 280, virage: 0.13 };
/** Le lance-fusées : trois petites fusées d'un coup, chacune fait son petit boum. */
export const FUSEES = { souffle: 1, rayon: 32 };
/** Le lance-conserves : la boîte rebondit par terre et sur les légumes, d'un bout à l'autre. */
export const CONSERVE = { gravite: 0.24, elan: 1.6, rebond: 4.4 };
/** Le canon à vapeur traverse tout et repousse les légumes (jamais un boss). */
export const VAPEUR = { pousse: 9 };
/** Pas pendant lesquels un légume givré ne bouge plus (jamais un boss). */
export const GEL = 100;
export const DUREE_FUSIL = 60 * 9;
/** Un légume armé lâche son arme si aucune n'est tombée depuis tant de légumes écrasés. */
export const FUSIL_TOUS_LES = 5;
/** Crans de l'arme : gros tirs dès 1 (voir GROS_TIR), cadence dès 2, tir double dès 3. */
export const ARME = { rapide: 2, cadence: 0.82, double: 3, ecart: 0.11, max: 6 };
/** Un tir sur `tous` devient énorme, un peu plus souvent à chaque cran. */
export const GROS_TIR = {
  popcorn: { tous: 5, degats: 3 },
  chocolat: { tous: 3, degats: 8, souffle: 5, rayon: 72 },
  mimou: { tous: 6, degats: 4 },
  poupi: { tous: 4, degats: 5 },
};
export const RAGE = { max: 100, parDegat: 1.3, degats: 14, rayon: 330, invincible: 60 };

export interface ReglageEnnemi {
  vie: number;
  l: number;
  h: number;
  points: number;
  /** Écrous d'or lâchés ; 1 par défaut. */
  ecrous?: number;
  /** L'arme qu'il peut lâcher. */
  fusil?: Fusil;
  /** Un boss finit le niveau ; `garde` : à quelle distance devant lui le héros est repoussé. */
  boss?: { garde: number };
}
export const ENNEMIS: Record<TypeEnnemi, ReglageEnnemi> = {
  patate: { vie: 3, l: 28, h: 36, points: 100 },
  pois: { vie: 5, l: 24, h: 48, points: 150, ecrous: 2, fusil: 'pois' },
  tomate: { vie: 2, l: 30, h: 32, points: 120, fusil: 'flammes' },
  tank: { vie: 190, l: 132, h: 84, points: 5000, boss: { garde: 58 } },
  piment: { vie: 2, l: 30, h: 26, points: 130, fusil: 'flammes' },
  aubergine: { vie: 7, l: 34, h: 54, points: 250, ecrous: 3, fusil: 'couvercle' },
  oignon: { vie: 4, l: 32, h: 38, points: 160, ecrous: 2, fusil: 'bulbes' },
  brocolosse: { vie: 270, l: 104, h: 116, points: 8000, boss: { garde: 56 } },
  radis: { vie: 6, l: 28, h: 42, points: 180, ecrous: 2, fusil: 'pioche' },
  ail: { vie: 2, l: 30, h: 30, points: 140 },
  chourave: { vie: 7, l: 36, h: 36, points: 220, ecrous: 3, fusil: 'couvercle' },
  baron: { vie: 340, l: 176, h: 96, points: 12000, boss: { garde: 88 } },
  poireau: { vie: 7, l: 26, h: 52, points: 220, ecrous: 2, fusil: 'givre' },
  celeri: { vie: 5, l: 26, h: 48, points: 200, ecrous: 2 },
  glacon: { vie: 3, l: 36, h: 38, points: 240, ecrous: 3, fusil: 'givre' },
  frigo: { vie: 400, l: 124, h: 128, points: 16000, boss: { garde: 78 } },
  epi: { vie: 5, l: 26, h: 50, points: 220, ecrous: 2, fusil: 'flammes' },
  echalote: { vie: 4, l: 32, h: 36, points: 240, ecrous: 2, fusil: 'bulbes' },
  navet: { vie: 9, l: 36, h: 48, points: 300, ecrous: 3, fusil: 'guitare' },
  roi: { vie: 560, l: 116, h: 122, points: 25000, boss: { garde: 76 } },
  bandit: { vie: 6, l: 28, h: 46, points: 240, ecrous: 2, fusil: 'pioche' },
  draisine: { vie: 10, l: 48, h: 46, points: 320, ecrous: 3, fusil: 'pois' },
  chauffeur: { vie: 9, l: 28, h: 50, points: 300, ecrous: 3, fusil: 'vapeur' },
  loco: { vie: 640, l: 100, h: 120, points: 30000, boss: { garde: 80 } },
  flibustier: { vie: 7, l: 28, h: 48, points: 260, ecrous: 2, fusil: 'pioche' },
  matelot: { vie: 6, l: 26, h: 48, points: 280, ecrous: 2, fusil: 'pois' },
  canonnier: { vie: 11, l: 44, h: 44, points: 340, ecrous: 3, fusil: 'canon' },
  capitaine: { vie: 700, l: 72, h: 118, points: 35000, boss: { garde: 62 } },
  zombie: { vie: 9, l: 28, h: 50, points: 280, ecrous: 2, fusil: 'couvercle' },
  vampire: { vie: 5, l: 32, h: 36, points: 300, ecrous: 2 },
  follet: { vie: 7, l: 28, h: 38, points: 340, ecrous: 3, fusil: 'follets' },
  fantome: { vie: 760, l: 92, h: 108, points: 40000, boss: { garde: 74 } },
  chef: { vie: 8, l: 32, h: 46, points: 300, ecrous: 2, fusil: 'flammes' },
  soldat: { vie: 8, l: 26, h: 44, points: 300, ecrous: 2, fusil: 'conserve' },
  batteur: { vie: 6, l: 30, h: 44, points: 320, ecrous: 2, fusil: 'conserve' },
  mixeur: { vie: 820, l: 84, h: 118, points: 45000, boss: { garde: 70 } },
  para: { vie: 8, l: 28, h: 44, points: 320, ecrous: 2, fusil: 'couvercle' },
  haricot: { vie: 8, l: 44, h: 36, points: 360, ecrous: 3, fusil: 'fusees' },
  mecano: { vie: 10, l: 34, h: 48, points: 340, ecrous: 2, fusil: 'fusees' },
  artichaut: { vie: 860, l: 100, h: 92, points: 50000, boss: { garde: 70 } },
  astro: { vie: 9, l: 28, h: 52, points: 360, ecrous: 2, fusil: 'fusees' },
  soucoupe: { vie: 9, l: 40, h: 42, points: 380, ecrous: 3, fusil: 'laser' },
  robot: { vie: 12, l: 34, h: 52, points: 400, ecrous: 3, fusil: 'laser' },
  empereur: { vie: 900, l: 80, h: 110, points: 60000, boss: { garde: 68 } },
  requin: { vie: 8, l: 62, h: 28, points: 380, ecrous: 2, fusil: 'harpon' },
  plongeur: { vie: 8, l: 28, h: 52, points: 380, ecrous: 2, fusil: 'harpon' },
  meduse: { vie: 8, l: 40, h: 44, points: 400, ecrous: 3, fusil: 'laser' },
  crabe: { vie: 9, l: 42, h: 42, points: 380, ecrous: 2, fusil: 'couvercle' },
  ballon: { vie: 7, l: 36, h: 32, points: 400, ecrous: 2, fusil: 'pois' },
  mine: { vie: 4, l: 38, h: 38, points: 240 },
  pince: { vie: 880, l: 108, h: 92, points: 65000, boss: { garde: 78 } },
  commandant: { vie: 920, l: 126, h: 44, points: 70000, boss: { garde: 84 } },
  kraken: { vie: 980, l: 84, h: 120, points: 80000, boss: { garde: 70 } },
  raptor: { vie: 7, l: 32, h: 46, points: 400, ecrous: 2, fusil: 'pois' },
  ptero: { vie: 8, l: 44, h: 34, points: 420, ecrous: 2, fusil: 'fusees' },
  oeuf: { vie: 8, l: 34, h: 40, points: 380, ecrous: 2, fusil: 'flammes' },
  ankylo: { vie: 12, l: 46, h: 36, points: 440, ecrous: 3, fusil: 'canon' },
  cracheur: { vie: 9, l: 32, h: 48, points: 420, ecrous: 2, fusil: 'givre' },
  stego: { vie: 11, l: 48, h: 44, points: 440, ecrous: 3, fusil: 'harpon' },
  trice: { vie: 1000, l: 124, h: 96, points: 85000, boss: { garde: 80 } },
  reine: { vie: 1020, l: 100, h: 52, points: 90000, boss: { garde: 76 } },
  trex: { vie: 1120, l: 96, h: 128, points: 100000, boss: { garde: 74 } },
  tortue: { vie: 720, l: 104, h: 84, points: 56000, boss: { garde: 74 } },
  murene: { vie: 780, l: 96, h: 104, points: 60000, boss: { garde: 66 } },
  rutabaga: { vie: 900, l: 96, h: 100, points: 66000, boss: { garde: 72 } },
  baleine: { vie: 930, l: 140, h: 78, points: 72000, boss: { garde: 88 } },
  baudroie: { vie: 950, l: 104, h: 74, points: 76000, boss: { garde: 76 } },
  rhubarbe: { vie: 960, l: 74, h: 108, points: 80000, boss: { garde: 64 } },
  maman: { vie: 980, l: 84, h: 108, points: 82000, boss: { garde: 68 } },
  diplo: { vie: 1010, l: 110, h: 96, points: 86000, boss: { garde: 74 } },
  spino: { vie: 1010, l: 120, h: 92, points: 88000, boss: { garde: 76 } },
  mammouth: { vie: 1040, l: 124, h: 96, points: 92000, boss: { garde: 84 } },
  robodis: { vie: 9, l: 34, h: 46, points: 420, ecrous: 3, fusil: 'laser' },
  ninja: { vie: 8, l: 26, h: 54, points: 440, ecrous: 2, fusil: 'couvercle' },
  helico: { vie: 7, l: 36, h: 36, points: 440, ecrous: 2, fusil: 'fusees' },
  emeutier: { vie: 10, l: 34, h: 52, points: 460, ecrous: 3, fusil: 'conserve' },
  viseur: { vie: 8, l: 28, h: 56, points: 460, ecrous: 2, fusil: 'pois' },
  skateur: { vie: 8, l: 36, h: 48, points: 420, ecrous: 2, fusil: 'guitare' },
  sensei: { vie: 980, l: 48, h: 108, points: 88000, boss: { garde: 52 } },
  helichou: { vie: 860, l: 74, h: 76, points: 90000, boss: { garde: 66 } },
  sumo: { vie: 1060, l: 78, h: 104, points: 94000, boss: { garde: 68 } },
  metro: { vie: 1080, l: 176, h: 84, points: 96000, boss: { garde: 104 } },
  dragster: { vie: 1060, l: 170, h: 60, points: 98000, boss: { garde: 104 } },
  araignee: { vie: 1080, l: 76, h: 100, points: 100000, boss: { garde: 60 } },
  dj: { vie: 1120, l: 104, h: 118, points: 104000, boss: { garde: 74 } },
  robochou: { vie: 1260, l: 100, h: 122, points: 120000, boss: { garde: 74 } },
  momie: { vie: 10, l: 32, h: 64, points: 460, ecrous: 3, fusil: 'conserve' },
  scarabee: { vie: 7, l: 34, h: 38, points: 440, ecrous: 2, fusil: 'fusees' },
  jarre: { vie: 8, l: 32, h: 48, points: 460, ecrous: 3, fusil: 'bulbes' },
  okra: { vie: 8, l: 28, h: 58, points: 480, ecrous: 2, fusil: 'pois' },
  vautour: { vie: 8, l: 40, h: 40, points: 480, ecrous: 2, fusil: 'guitare' },
  gardien: { vie: 11, l: 40, h: 56, points: 500, ecrous: 3, fusil: 'couvercle' },
  scorpion: { vie: 1000, l: 80, h: 96, points: 92000, boss: { garde: 62 } },
  croco: { vie: 1020, l: 156, h: 54, points: 94000, boss: { garde: 98 } },
  genie: { vie: 900, l: 50, h: 108, points: 98000, boss: { garde: 54 } },
  sphinx: { vie: 1100, l: 88, h: 84, points: 100000, boss: { garde: 68 } },
  momiarque: { vie: 1140, l: 74, h: 110, points: 102000, boss: { garde: 64 } },
  cobra: { vie: 1100, l: 58, h: 108, points: 104000, boss: { garde: 56 } },
  scarabor: { vie: 1160, l: 68, h: 104, points: 108000, boss: { garde: 60 } },
  pharaon: { vie: 1320, l: 76, h: 108, points: 125000, boss: { garde: 64 } },
  chevalier: { vie: 11, l: 36, h: 52, points: 500, ecrous: 3, fusil: 'couvercle' },
  apprenti: { vie: 8, l: 30, h: 50, points: 480, ecrous: 2, fusil: 'follets' },
  chauve: { vie: 7, l: 38, h: 40, points: 480, ecrous: 2, fusil: 'guitare' },
  arbaletrier: { vie: 9, l: 30, h: 58, points: 500, ecrous: 2, fusil: 'harpon' },
  gargouille: { vie: 9, l: 40, h: 44, points: 520, ecrous: 3, fusil: 'pioche' },
  mimic: { vie: 9, l: 38, h: 38, points: 520, ecrous: 4, fusil: 'canon' },
  panais: { vie: 1060, l: 70, h: 112, points: 98000, boss: { garde: 58 } },
  archer: { vie: 1080, l: 54, h: 116, points: 100000, boss: { garde: 54 } },
  cuistot: { vie: 1120, l: 78, h: 108, points: 104000, boss: { garde: 64 } },
  geolier: { vie: 1160, l: 74, h: 110, points: 106000, boss: { garde: 62 } },
  sorciere: { vie: 1080, l: 60, h: 96, points: 108000, boss: { garde: 58 } },
  catapulte: { vie: 1220, l: 88, h: 88, points: 110000, boss: { garde: 68 } },
  romanesco: { vie: 1260, l: 84, h: 106, points: 116000, boss: { garde: 66 } },
  dragon: { vie: 1420, l: 92, h: 112, points: 135000, boss: { garde: 72 } },
  autotampon: { vie: 11, l: 48, h: 40, points: 540, ecrous: 3, fusil: 'canon' },
  choufleur: { vie: 7, l: 34, h: 52, points: 520, ecrous: 2, fusil: 'fusees' },
  echassier: { vie: 10, l: 30, h: 58, points: 540, ecrous: 2, fusil: 'harpon' },
  diablotin: { vie: 10, l: 34, h: 50, points: 540, ecrous: 3, fusil: 'guitare' },
  esprit: { vie: 8, l: 32, h: 42, points: 560, ecrous: 3, fusil: 'follets' },
  artificier: { vie: 9, l: 30, h: 48, points: 560, ecrous: 3, fusil: 'flammes' },
  avocat: { vie: 1140, l: 84, h: 112, points: 104000, boss: { garde: 66 } },
  costaud: { vie: 1160, l: 72, h: 108, points: 106000, boss: { garde: 76 } },
  comte: { vie: 1140, l: 60, h: 120, points: 108000, boss: { garde: 56 } },
  patisson: { vie: 1220, l: 88, h: 116, points: 112000, boss: { garde: 68 } },
  clown: { vie: 1200, l: 66, h: 118, points: 114000, boss: { garde: 58 } },
  hommecanon: { vie: 1260, l: 96, h: 88, points: 116000, boss: { garde: 74 } },
  voyante: { vie: 1260, l: 68, h: 118, points: 120000, boss: { garde: 72 } },
  loyal: { vie: 1480, l: 78, h: 118, points: 140000, boss: { garde: 66 } },
  fourcheur: { vie: 5, l: 28, h: 48, points: 160, ecrous: 2, fusil: 'pioche' },
  botte: { vie: 4, l: 40, h: 34, points: 150, ecrous: 1, fusil: 'pois' },
  sporeux: { vie: 5, l: 34, h: 42, points: 190, ecrous: 2, fusil: 'flammes' },
  mineur: { vie: 6, l: 30, h: 48, points: 200, ecrous: 2, fusil: 'pioche' },
  fourchette: { vie: 6, l: 24, h: 58, points: 220, ecrous: 2, fusil: 'givre' },
  tasse: { vie: 6, l: 36, h: 42, points: 220, ecrous: 2, fusil: 'bulbes' },
  skieur: { vie: 8, l: 32, h: 46, points: 330, ecrous: 2, fusil: 'givre' },
  boulette: { vie: 9, l: 34, h: 42, points: 340, ecrous: 3, fusil: 'canon' },
  cowboy: { vie: 7, l: 32, h: 44, points: 270, ecrous: 2, fusil: 'conserve' },
  cavalier: { vie: 8, l: 40, h: 52, points: 290, ecrous: 3, fusil: 'pois' },
  tracteur: { vie: 240, l: 116, h: 88, points: 6500, boss: { garde: 74 } },
  germe: { vie: 310, l: 76, h: 104, points: 10000, boss: { garde: 62 } },
  essoreuse: { vie: 375, l: 84, h: 98, points: 14000, boss: { garde: 66 } },
  yeti: { vie: 850, l: 82, h: 114, points: 48000, boss: { garde: 68 } },
  jalapeno: { vie: 680, l: 60, h: 112, points: 32000, boss: { garde: 58 } },
};
export const PATATE = { vitesse: 1.15, portee: 62, elan: 24, bond: 3.6, repos: 40 };
export const POIS = { portee: 430, pause: 105, visee: 28, rafale: 3, ecart: 9, vitesse: 3.1 };
export const TOMATE = { vitesse: 2.3, portee: 46, meche: 34, rayon: 52, degatsLegumes: 4 };
/** Vole au-dessus de la mêlée, tremble, puis pique droit sur le héros. */
export const PIMENT = { altitude: 150, vitesse: 1.7, portee: 170, pause: 70, elan: 28, pique: 4.4 };
/** Son couvercle arrête les tirs de face : on le casse, ou on passe derrière elle. */
export const AUBERGINE = {
  bouclier: 9,
  vitesse: 0.75,
  portee: 66,
  elan: 30,
  repos: 60,
  demiTour: 45,
};
export const OIGNON = { portee: 460, pause: 120, visee: 34, gravite: 0.13, elan: 5.6 };
export const BROCOLOSSE = {
  repos: 58,
  visee: 48,
  recul: 1.5,
  gravite: 0.13,
  /** Onde de choc au ras du sol, à sauter. */
  onde: 3.7,
  ecartOndes: 62,
  main: [50, 104] as const,
};
/** Mineur : il garde ses distances et lance ses pioches en cloche. */
export const RADIS = {
  vitesse: 1,
  distance: 180,
  portee: 420,
  pause: 95,
  visee: 32,
  gravite: 0.14,
  elan: 5.2,
};
/** Dort la tête en bas ; réveillé, il plonge à travers le héros et remonte de l'autre côté. */
export const AIL = {
  altitude: 150,
  reveil: 125,
  elan: 26,
  plongeon: 64,
  vitesse: 1.8,
  portee: 200,
  pause: 75,
};
/** En boule, son armure renvoie les tirs : on la saute, puis on tire quand elle a le tournis. */
export const CHOURAVE = {
  vitesse: 0.8,
  portee: 240,
  elan: 34,
  roule: 4,
  duree: 95,
  tournis: 80,
};
export const BARON = {
  repos: 56,
  visee: 45,
  recul: 1.7,
  charge: 3.8,
  /** Il s'enfonce, suit le héros sous terre, s'arrête (c'est le signal), puis perce. */
  enfonce: 40,
  suit: 78,
  signal: 34,
  suivi: 2.9,
  perce: 46,
  /** Les derniers instants où elle rentre : elle ne blesse plus. */
  rentre: 8,
  /** La foreuse qui sort de terre, et sa profondeur quand on ne la voit plus. */
  foret: { l: 38, h: 78 },
  fond: 150,
};
/** Son canon à neige envoie une boule qui roule : on la saute. */
export const POIREAU = { vitesse: 0.9, distance: 210, portee: 460, pause: 100, visee: 34 };
export const NEIGE = { vitesse: 3.3, gravite: 0.3, duree: 230 };
/** Patineur : il se baisse, file droit ou saute en vrille sur le héros, puis reprend son souffle. */
export const CELERI = {
  vitesse: 1.4,
  portee: 240,
  elan: 28,
  glisse: 4.6,
  duree: 74,
  saut: 6,
  repos: 60,
};
/** Un pois pris dans la glace : le glaçon glisse, on le brise, et il en sort furieux. */
export const GLACON = { glace: 7, vitesse: 0.5, portee: 250, elan: 26, pousse: 6, freine: 0.965 };
export const FRIGO = {
  repos: 54,
  visee: 45,
  recul: 1.6,
  /** Sa bouche, en avant et au-dessus des pattes. */
  bouche: [58, 58] as const,
  gravite: 0.13,
  /** Il saute hors de l'écran, cherche le héros, s'arrête (c'est le signal), puis retombe. */
  accroupi: 32,
  monte: 11,
  haut: -170,
  suit: 62,
  suivi: 4.2,
  signal: 34,
  chute: 13,
  pose: 52,
  /** Il aspire tout vers ses dents ; porte ouverte, il a plus mal. */
  aspire: 125,
  souffle: 1.25,
  porteOuverte: 1.5,
};
/** Épi en feu : il court, s'arrête et sème trois grains brûlants en cloche. */
export const EPI = {
  vitesse: 1.7,
  distance: 170,
  portee: 400,
  pause: 80,
  visee: 26,
  gravite: 0.15,
  elan: 5,
};
/** Elle court, se gonfle, puis se jette sur le héros : on l'écrase avant, ou on s'écarte. */
export const ECHALOTE = {
  vitesse: 2,
  portee: 190,
  elan: 34,
  gravite: 0.2,
  saut: 6.2,
};
/** Chaque coup de tambour envoie une onde au ras du sol. */
export const NAVET = {
  vitesse: 0.8,
  distance: 230,
  portee: 440,
  pause: 95,
  visee: 34,
  coups: 2,
  ecart: 58,
};
export const ROI = {
  repos: 52,
  visee: 45,
  recul: 1.6,
  bouche: [40, 70] as const,
  /** Ses boules de feu rebondissent haut : on passe dessous, ou on saute. */
  feu: 3.1,
  rebond: 5.8,
  gravite: 0.19,
  ecartFeux: 48,
  /** Il bondit sur le héros (deux ondes à sauter), puis rentre d'un bond qui ne blesse pas. */
  accroupi: 36,
  vol: 58,
  hauteur: 150,
  pose: 54,
  /** Furieux, le volcan l'aide : une pierre de temps en temps. */
  colere: 170,
};
/** Bandit : il court, se ramasse, puis saute sur le héros, foulard au vent. */
export const BANDIT = { vitesse: 2, portee: 210, elan: 28, saut: 6.6, repos: 52 };
/** Deux pois sur une draisine : elle traverse l'écran, freine, tire une rafale et repart. */
export const DRAISINE = {
  vitesse: 1.6,
  elan: 34,
  charge: 4.2,
  freine: 40,
  rafale: 3,
  ecart: 11,
  repos: 58,
};
/** Il jette des pelletées de charbon, qui brûlent un moment là où elles tombent. */
export const CHAUFFEUR = {
  vitesse: 0.9,
  distance: 200,
  portee: 430,
  pause: 95,
  visee: 32,
  gravite: 0.15,
  elan: 5.2,
};
/** Le charbon et la soupe brûlent un moment là où ils tombent. */
export const CHARBON = { brule: 100, l: 10, h: 9 };
/** Une poutre de signal balaie le toit : elle siffle, puis passe au-dessus des têtes. */
export const POUTRE = {
  periode: 250,
  alerte: 56,
  vitesse: 7,
  l: 150,
  h: 18,
  /** Au-dessus d'un héros debout sur une caisse. */
  altitude: 92,
  degats: 5,
};
export const LOCO = {
  repos: 50,
  visee: 45,
  recul: 1.7,
  charge: 3.9,
  cheminee: [-4, 126] as const,
  gravite: 0.13,
  ecartOndes: 60,
  /** Entre deux poutres, quand il est furieux. */
  ecartPoutres: 74,
};
/** Il court, lève son sabre (c'est le signal), puis fonce en taillant devant lui. */
export const FLIBUSTIER = {
  vitesse: 1.9,
  portee: 130,
  elan: 24,
  charge: 4.7,
  duree: 24,
  repos: 48,
};
/** Il se balance au bout de sa corde et lâche prise au-dessus du héros. */
export const MATELOT = {
  corde: 210,
  altitude: 62,
  angle: 0.52,
  periode: 170,
  lache: 34,
  patience: 340,
};
/** Il pousse son canon : le boulet roule jusqu'au héros, qui le saute. */
export const CANONNIER = {
  vitesse: 0.8,
  distance: 240,
  portee: 470,
  pause: 100,
  visee: 36,
  boulet: 3.9,
};
/** Les tonneaux qui dévalent le pont : on les saute, ou on les casse. */
export const TONNEAU = { periode: 150, vitesse: 2.9, vie: 4, r: 13 };
export const CAPITAINE = {
  repos: 48,
  visee: 45,
  recul: 1.7,
  /** Son crochet part au ras des pattes, va au bout de l'écran et revient : deux sauts. */
  crochet: 5.2,
  altitude: 17,
  ecartTonneaux: 58,
  ecartBoulets: 19,
};
/** Il attend sous la terre, sort les bras (c'est le signal), puis marche sans jamais s'arrêter. */
export const ZOMBIE = { vitesse: 0.95, reveil: 170, patience: 90, sort: 46 };
/** Pendue aux branches comme l'ail, mais elle repart plus vite et plonge plus loin. */
export const VAMPIRE = {
  altitude: 150,
  reveil: 140,
  elan: 24,
  plongeon: 58,
  vitesse: 2.2,
  portee: 230,
  pause: 52,
};
/** Il crache une flammèche qui suit le héros, puis s'éteint et se rallume de l'autre côté. */
export const FOLLET = { hauteur: 46, distance: 175, pause: 64, visee: 34, eteint: 48 };
export const FLAMMECHE = { vitesse: 2, virage: 0.035, duree: 210, vie: 1, r: 8 };
export const FANTOME = {
  repos: 46,
  visee: 45,
  recul: 1.7,
  gravite: 0.13,
  ecartGousses: 17,
  /** Il hurle en haut (on ne saute pas), puis en bas (on saute). */
  cri: 4.4,
  altitudeCri: 66,
  ecartCris: 58,
  /** Il s'efface, cherche le héros, s'arrête (c'est le signal), puis tombe en boule. */
  efface: 34,
  suit: 70,
  suivi: 3.4,
  signal: 36,
  haut: -120,
  chute: 12,
  pose: 56,
  revient: 40,
};
/** Sa louche de soupe retombe sur le héros et reste à fumer par terre. */
export const CHEF = {
  vitesse: 1.1,
  distance: 190,
  portee: 430,
  pause: 90,
  visee: 32,
  gravite: 0.15,
  elan: 5.4,
};
/** Il se ferme dans sa boîte (rien ne passe), puis saute ; retombé, il a le tournis. */
export const SOLDAT = { vitesse: 1.5, portee: 190, ferme: 46, saut: 6.8, tournis: 64 };
/** Elle vole au-dessus de la mêlée et lâche son fouet tout droit, sur un repère. */
export const BATTEUR = {
  altitude: 142,
  vitesse: 1.9,
  portee: 26,
  pause: 70,
  visee: 30,
  gravite: 0.14,
};
export const MIXEUR = {
  repos: 46,
  visee: 45,
  recul: 1.7,
  gravite: 0.13,
  ecartOndes: 60,
  ecartSoupe: 17,
  ecartPresses: 52,
  /** Il aspire tout vers ses lames ; couvercle ouvert, il a plus mal. */
  aspire: 130,
  souffle: 1.25,
  couvercleOuvert: 1.5,
};
/**
 * Les presses de l'usine : elles tremblent (c'est le signal), tombent, restent posées un moment
 * (on ne passe pas au travers), puis remontent. `haut` : la place dessous quand elles attendent.
 */
export const PRESSE = {
  periode: 240,
  alerte: 52,
  chute: 9,
  pose: 34,
  monte: 40,
  l: 70,
  h: 54,
  haut: 150,
};
/** Il descend en parachute sans danger, puis il court et bondit comme le bandit. */
export const PARA = { descente: 1.1, balance: 0.7 };
/** Il vise du bord de l'écran (une ligne le montre), puis traverse tout. */
export const HARICOT = { vitesse: 6, pause: 50, elan: 42, charge: 6.2, freine: 34 };
/** Sa clé part à plat puis revient dans sa main. */
export const MECANO = {
  vitesse: 1.1,
  distance: 125,
  portee: 250,
  pause: 70,
  visee: 30,
  cle: 5.6,
  rappel: 0.075,
};
export const ARTICHAUT = {
  repos: 44,
  visee: 45,
  recul: 1.8,
  gravite: 0.13,
  /** Hauteur de ses pattes quand il attend, et quand il passe au-dessus de tout. */
  repose: 30,
  haut: 172,
  passage: 4,
  retour: 5,
  ecartBombes: 19,
  /** Il se place au-dessus du héros, s'arrête, pique de biais, et reste planté. */
  suit: 62,
  suivi: 6.5,
  biais: 70,
  signal: 38,
  chute: 14,
  plante: 74,
  /** Il bat des ailes : le vent, et ses bombes qui roulent. */
  souffle: 0.9,
  roule: 3.2,
  ecartRoule: 62,
};
/** Le petit avion rouge : l'écran avance de `defile` par pas, le héros va où il veut dedans. */
export const AVION = {
  defile: 2.2,
  vitesse: 3.4,
  reprise: 0.16,
  marge: 62,
  haut: 96,
  bas: 16,
  /** Pas pendant lesquels on le voit repartir tout seul. */
  part: 110,
};
/** Les bouches d'air : elles soulèvent le héros tant qu'il reste dessus (bas : il se laisse tomber). */
export const SOUFFLE = { l: 24, h: 200, pousse: 0.95, max: 4.6 };
/** Les nuages rendent toujours le héros, un peu secoué. */
export const NUAGE = { rebond: 8 };
/** Là où le vent ne gêne que les sauts, il en reste un peu par terre. */
export const VENT_AU_SOL = 0.25;
/** Elle court, se tasse, puis son jetpack l'emporte jusqu'au héros. */
export const ASTRO = { vitesse: 1.7, portee: 220, elan: 30, saut: 5.2, repos: 54 };
/** Une ligne montre où passera un rayon ; puis il brûle `duree` pas, sur deux fois `epais`. */
export const LASER = { duree: 24, epais: 5 };
export const SOUCOUPE = {
  altitude: 156,
  vitesse: 2.2,
  portee: 26,
  pause: 70,
  visee: 44,
};
export const ROBOT = {
  vitesse: 1,
  distance: 210,
  portee: 460,
  pause: 95,
  visee: 48,
  /** Hauteur de son canon : on saute par-dessus son laser. */
  canon: 26,
};
/** Les orbes de l'Empereur suivent doucement le héros ; un tir les éteint. */
export const ORBE = { vitesse: 2.1, virage: 0.026, duree: 250, vie: 1 };
export const EMPEREUR = {
  repos: 46,
  visee: 45,
  recul: 1.7,
  repose: 14,
  ecartOrbes: 26,
  ecartMeteores: 19,
  /** Ses lasers, un en bas puis un en haut : entre les deux, on a le temps de retomber. */
  signal: 50,
  ecartLasers: 118,
  laserBas: 20,
  laserHaut: 70,
  /** En boule, il roule jusqu'au bord et revient ; puis il a le tournis, et plus mal. */
  roule: 4.3,
  boule: { l: 76, h: 86 },
  tournis: 84,
  tournisMal: 1.6,
};
/** Sous l'eau, chaque appui sur SAUT est une brasse, autant qu'on veut, et on coule tout doucement. */
export const EAU = { brasse: 4.3, chute: 2.9, plafond: 104 };
/** Au fond d'une faille, un courant de bulles nous remonte. */
export const FAILLE = { rebond: 5.6 };
export const REQUIN = {
  vitesse: 2.4,
  distance: 210,
  pause: 70,
  elan: 34,
  file: 5.2,
  duree: 90,
  repos: 34,
};
export const PLONGEUR = {
  vitesse: 1.1,
  distance: 200,
  portee: 460,
  pause: 90,
  visee: 46,
  harpon: 5.6,
  /** Hauteur de son harpon : on saute par-dessus. */
  canon: 24,
};
/** `coeur` : le milieu de la décharge, au-dessus de ses pieds. */
export const MEDUSE = {
  vitesse: 1.1,
  pause: 50,
  elan: 48,
  duree: 16,
  repos: 80,
  rayon: 58,
  coeur: 26,
};
export const BALLON = {
  vitesse: 1.3,
  distance: 170,
  portee: 330,
  pause: 110,
  gonfle: 46,
  piquants: 6,
};
export const PIQUANT = { vitesse: 2.7, duree: 120 };
export const MINE = {
  reveil: 150,
  portee: 84,
  meche: 50,
  rayon: 62,
  degats: 5,
  coeur: 20,
  place: SOL - 150,
};
export const PINCE = {
  repos: 48,
  visee: 45,
  recul: 1.7,
  ecartOndes: 64,
  ecartPerles: 18,
  gravite: 0.13,
  accroupi: 36,
  vol: 60,
  hauteur: 150,
  pose: 54,
};
export const COMMANDANT = {
  repos: 46,
  visee: 45,
  recul: 1.8,
  gravite: 0.07,
  repose: 16,
  haut: 170,
  passage: 4,
  retour: 5,
  demiTour: 24,
  ecartGrenades: 22,
  /** Il suit la hauteur du héros, s'arrête (c'est le signal), puis fonce. */
  suit: 46,
  signal: 36,
  charge: 7,
  ecartTorpilles: 28,
};
/** Les torpilles cherchent doucement le héros ; un tir les casse. */
export const TORPILLE = { vitesse: 2.4, virage: 0.024, duree: 230, vie: 1 };
export const KRAKEN = {
  repos: 46,
  visee: 45,
  recul: 1.7,
  gravite: 0.12,
  ecartTentacules: 22,
  ecartOndes: 62,
  ecartEncre: 17,
  /** Il avale l'eau ; la bouche ouverte, il a plus mal. */
  aspire: 130,
  souffle: 1.2,
  boucheOuverte: 1.5,
};
/** Le sable bouillonne (c'est le signal), puis le tentacule jaillit. */
export const TENTACULE = { alerte: 46, duree: 34, l: 24, h: 128 };
// --- Le monde des dinosaures ---------------------------------------------------------------------

/** Plus vif que le bandit, il se tasse avant de sauter sur le héros. */
export const RAPTOR = { vitesse: 2.7, portee: 180, elan: 24, saut: 6, repos: 46 };
export const PTERO = {
  altitude: 152,
  distance: 120,
  vitesse: 2.1,
  portee: 230,
  pause: 80,
  elan: 28,
  plongeon: 62,
  /** Il traverse au-dessus du héros en `survol` pas, et lâche une coquille tous les `ecart`. */
  passage: 260,
  survol: 78,
  ecart: 22,
  gravite: 0.12,
};
export const OEUF = {
  reveil: 210,
  eclosion: 44,
  pause: 70,
  portee: 420,
  visee: 30,
  jet: 5.4,
  gravite: 0.14,
};
export const ANKYLO = {
  vitesse: 0.9,
  portee: 260,
  elan: 36,
  roule: 4.2,
  duree: 92,
  tournis: 76,
  visee: 34,
};
export const CRACHEUR = {
  vitesse: 1.3,
  distance: 190,
  portee: 420,
  pause: 85,
  visee: 34,
  gravite: 0.15,
  jet: 5,
};
export const STEGO = {
  vitesse: 0.9,
  distance: 200,
  portee: 420,
  pause: 90,
  visee: 38,
  gravite: 0.14,
  jet: 6.4,
  /** Autour du héros : jamais sur lui. */
  pointes: [-160, -80, 80, 160],
};
export const ROCHER = { vitesse: 3.4, gravite: 0.3, r: 15 };
export const TRICE = {
  repos: 46,
  visee: 45,
  gratte: 58,
  recul: 1.8,
  charge: 6.4,
  retour: 3.6,
  ecartOndes: 60,
  ecartRochers: 56,
};
export const REINE = {
  repos: 44,
  visee: 45,
  recul: 1.8,
  gravite: 0.09,
  repose: 14,
  haut: 178,
  passage: 4.2,
  retour: 5,
  demiTour: 24,
  ecartCoquilles: 21,
  suit: 42,
  signal: 34,
  charge: 8.4,
  /** Le battement d'ailes, en pas, et ce qu'il pousse. */
  vent: 150,
  souffle: 1.1,
  ecartPointes: 26,
};
export const TREX = {
  repos: 44,
  visee: 45,
  recul: 1.7,
  gravite: 0.13,
  ecartOndes: 60,
  ecartCornichons: 17,
  ecartEtoiles: 18,
  gueule: 60,
  morsure: 4.6,
  retour: 3.4,
  /** La gueule ouverte, il a plus mal. */
  gueuleOuverte: 1.5,
};
/** Ce que partagent les boss écrits avec `attaques.ts` : signaux, élans et retours, en pas. */
export const ATTAQUES = {
  repos: 46,
  visee: 45,
  recul: 1.8,
  retour: 4,
  ecartOndes: 60,
  /** Il gratte le sol tant de pas après le signal, puis fonce. */
  gratte: 12,
  suit: 46,
  signal: 36,
  souffle: 1.15,
  accroupi: 36,
  vol: 60,
  pose: 50,
  /** Grand ouvert, il a plus mal. */
  ouvert: 1.5,
};
/** Dans sa carapace, rien ne l'atteint : on la saute. */
export const TORTUE = { place: 86, roule: 5, boule: { l: 72, h: 50 } };
/** La murène : la ligne qu'elle vise, sa vitesse, et le temps où elle reste étirée. */
export const MURENE = { signal: 58, bas: 16, haut: 84, demi: 9, allonge: 15, tient: 12 };
export const ANCRE = { vitesse: 9, rappel: 0.11, h: 15 };
/** Les feuilles qui filent : en bas on saute, en haut on reste au sol. */
export const FEUILLE = { vitesse: 4.8, bas: 18, haut: 78, ecart: 36 };
/** Le cou qui s'abat, de `pres` à `loin` devant lui. */
export const COU = { pres: 40, loin: 150, dure: 40, ecart: 84 };
// --- La ville néon --------------------------------------------------------------------------------

/** Ses yeux s'allument, puis son laser file au ras du sol. */
export const ROBODIS = {
  vitesse: 1.4,
  distance: 180,
  portee: 440,
  pause: 80,
  visee: 44,
  canon: 22,
};
/** Il lance deux étoiles, puis passe d'un bond de l'autre côté du héros. */
export const NINJA = {
  vitesse: 2.4,
  distance: 150,
  portee: 230,
  pause: 48,
  visee: 26,
  ecart: 14,
  etoile: 3.5,
  elan: 18,
  saut: 7.6,
  derriere: 110,
  repos: 34,
};
export const HELICO = {
  altitude: 150,
  vitesse: 2,
  portee: 30,
  pause: 62,
  visee: 26,
  gravite: 0.11,
};
/** Il fonce derrière son bouclier, puis le baisse, essoufflé : c'est là qu'on tire. */
export const EMEUTIER = {
  bouclier: 11,
  vitesse: 0.8,
  portee: 200,
  elan: 34,
  charge: 3.3,
  duree: 46,
  repos: 70,
};
/** Son trait suit le héros, se fige, puis la balle part tout droit dessus. */
export const VISEUR = { portee: 480, pause: 80, suit: 44, signal: 24, vitesse: 8, canon: 34 };
export const SKATEUR = { vitesse: 1.7, elan: 26, charge: 4.4, duree: 110, freine: 42 };

/** Les lasers des boss, un en bas (on saute) puis un en haut (on reste sur ses pattes). */
export const LASERS = { signal: 50, ecart: 112, bas: 20, haut: 72 };
/** Le maître ninja s'efface dans sa fumée et revient de l'autre côté. */
export const SENSEI = {
  etoile: 4.6,
  efface: 28,
  absent: 12,
  /** Il est là : on a ce temps pour se retourner. */
  signal: 40,
  ecart: 32,
  lances: 3,
};
/** Son projecteur suit le héros, se fige, puis tout tombe dans le rond de lumière. */
export const PHARE = { suit: 64, vitesse: 2.2, signal: 26, balles: 5, ecart: 6, v: 7.5, rond: 30 };
export const HELICHOU = {
  repose: 34,
  haut: 168,
  passage: 3.8,
  ecart: 24,
  gravite: 0.11,
  /** Il passe au ras des têtes : on reste sur ses pattes. */
  rase: 64,
  charge: 6.8,
};
/** Un missile qui cherche le héros : un tir le casse. */
export const MISSILE = { vitesse: 2.3, virage: 0.022, duree: 230, vie: 1 };
/** Les petits pois du métro et les pneus du dragster roulent ; un pneu sur deux rebondit haut. */
export const ROULANT = { vitesse: 3.6, gravite: 0.3, r: 13, rebond: 8.2 };
/** L'araignée grimpe au plafond, suit le héros au bout de son fil, puis se laisse tomber. */
export const FIL = {
  monte: 34,
  suit: 58,
  vitesse: 3.4,
  retour: 6,
  signal: 30,
  haut: 150,
  chute: 0.7,
};
/** Les projecteurs de la piste : une colonne de lumière sur deux, on se met entre elles. */
export const FAISCEAU = { alerte: 50, duree: 24, l: 30, pas: 118, ecart: 78 };
export const VINYLE = { rappel: 0.05, bord: 34, h: 20 };

// --- Les pyramides --------------------------------------------------------------------------------

/** Elle défait un rouleau de bandelettes, qui file au ras du sol. */
export const MOMIE = {
  vitesse: 0.9,
  distance: 170,
  portee: 280,
  pause: 70,
  visee: 34,
  rouleau: 3.1,
};
/** Il plane, descend à la hauteur du héros en tremblant, puis file tout droit. */
export const SCARABEE = {
  altitude: 128,
  distance: 140,
  vitesse: 2.2,
  pause: 62,
  elan: 38,
  charge: 4.4,
  duree: 74,
};
/** Fermée, rien ne l'abîme ; elle s'ouvre, lance son caillou, et se referme. */
export const JARRE = {
  portee: 420,
  pause: 62,
  elan: 28,
  visee: 22,
  ouverte: 74,
  jet: 5.2,
  gravite: 0.14,
};
export const OKRA = {
  vitesse: 1.3,
  distance: 230,
  portee: 420,
  pause: 74,
  visee: 42,
  fleche: 4.8,
};
/** Il choisit sa cible, tremble, pique droit dessus, et reste planté un moment. */
export const VAUTOUR = {
  altitude: 158,
  vitesse: 2.3,
  portee: 130,
  pause: 70,
  elan: 40,
  plonge: 6,
  pose: 48,
};
/** Son bouclier d'or arrête tout ; il le baisse pour taper le sol de sa cuillère. */
export const GARDIEN = { bouclier: 12, vitesse: 0.8, portee: 150, visee: 42, repos: 40 };
/** La boule à pics se balance au bout de sa chaîne : on passe quand elle remonte. */
export const BALANCIER = { periode: 200, angle: 0.95, haut: 16, chaine: 232, r: 19 };

/** Le dard du scorpion tombe là où était le héros. */
export const DARD = { alerte: 40, duree: 14, l: 36, h: 80, ecart: 52 };
/** Les mâchoires du crocodile sortent du sable. */
export const MACHOIRE = { alerte: 48, duree: 30, l: 58, h: 108, ecart: 76 };
export const LARME = { vitesse: 3.1, petit: 4, grand: 8.6, ecart: 58 };
/** Les pots du génie flottent, puis tombent l'un après l'autre. */
export const POT = { attend: 54, suite: 16, pas: 62, y: 84, gravite: 0.22 };
/** L'énigme du sphinx : une dalle sur trois est la bonne. */
export const RUNE = { alerte: 84, duree: 26, l: 126, h: SOL, tour: 142 };
/** La bandelette géante se déroule, tremble trois fois, puis claque : on saute. */
export const BANDE = { deroule: 40, temps: 22, claque: 7, tour: 150 };
/** Le venin du cobra monte haut et retombe presque droit : on se met entre deux gouttes. */
export const VENIN = { elan: 9, gravite: 0.2, ecart: 116, tour: 104, h: 100 };
export const BOULE_OR = { vitesse: 3.6, r: 22 };
export const SEMIS = { haut: 160, passage: 3.8, ecart: 22, gravite: 0.11 };
/** La cuillère du pharaon part en haut et revient en bas, dans le dos. */
export const CUILLERE = { rappel: 0.05, bord: 60, haut: 82, bas: 18 };

// --- Le château -----------------------------------------------------------------------------------

/** Il baisse sa fourche, charge, puis souffle un peu : c'est là qu'on tire. */
export const CHEVALIER = {
  vitesse: 1.2,
  portee: 190,
  elan: 34,
  charge: 4.3,
  duree: 66,
  repos: 46,
};
export const APPRENTI = {
  vitesse: 1.2,
  distance: 190,
  portee: 380,
  pause: 68,
  visee: 36,
  sort: 2.9,
};
/** Elle plonge en creux : le bas du plongeon tombe là où était le héros. */
export const CHAUVE = {
  altitude: 124,
  distance: 130,
  vitesse: 2,
  portee: 210,
  pause: 56,
  elan: 34,
  duree: 62,
};
/** Deux carreaux à la suite, à la même hauteur : deux sauts. */
export const ARBALETRIER = {
  vitesse: 1.2,
  distance: 240,
  portee: 420,
  pause: 80,
  visee: 44,
  ecart: 52,
  carreau: 4.6,
};
export const GARGOUILLE = { vitesse: 2, portee: 230, pause: 64, elan: 36, plonge: 5.6, pose: 46 };
/** Le coffre dort tant qu'on ne s'approche pas à `portee`. */
export const MIMIC = { portee: 96, elan: 30, saut: 5.6, saute: 130, repos: 34 };

/** Les herses tombent une place sur deux ; `tour` pas plus tard, c'est aux autres. */
export const HERSE = { alerte: 56, duree: 16, l: 78, h: SOL, tour: 68 };
/** La trouée du rideau de flèches : sa demi-largeur, et l'allure où elle se promène. */
export const TRAIT = { ecart: 14, pasX: 34, demi: 48, v: 1.3, chute: 5.2 };
/** Les croûtons du cuisinier : `reste` pas après leur chute, la soupe les a mangés. */
export const CROUTON = { pas: 150, elan: 7.4, gravite: 0.17, l: 84, h: 36, reste: 250 };
export const MAREE = { apres: 140, alerte: 56, duree: 96, l: 0, h: 16 };
/** L'ombre de la cage suit, se fige, et la cage tombe : on a le temps de sortir. */
export const CAGE = { suit: 50, fige: 36, duree: 14, l: 70, h: 90, v: 3.2, tour: 108 };
export const MALEFICE = { vitesse: 3, ecart: 58, onde: 52, milieu: 58, haut: 44 };
export const POTIONS = { haut: 156, passage: 3.8, ecart: 24, gravite: 0.11 };
/** Le gros chou : cassé avant de nous toucher, il repart sur la catapulte. */
export const CHOU = { vitesse: 2.1, vie: 12, r: 22, ecart: 124, degats: 60 };
export const COURONNE = { v: 3.3, duree: 320, retour: 70, r: 13 };
/** Le mur de feu se dresse, attend, puis avance. Son ouverture est en bas, ou au-dessus d'une marche. */
export const MUR = { attend: 46, vitesse: 3.1, ecart: 100, l: 26, bas: 64, marche: 32, haut: 170 };

/** Le petit dinosaure : il avance de `defile` par pas, sa corne casse les barrages. */
export const MONTURE = {
  defile: 2.7,
  marge: 60,
  /** Il ne dépasse pas cette part de l'écran. */
  devant: 0.58,
  corne: 46,
  selle: 24,
  degats: 6,
  rebond: 6.2,
};
/** Le champ de force rend le héros à la station. */
export const CHAMP = { rebond: 5.8 };
/** Le plafond de la station : on s'y cogne tout doucement. */
export const PLAFOND = 56;
/** Les champignons ressorts : on retombe dessus, on s'envole. */
export const RESSORT = { rebond: 10.4, l: 34, h: 24 };
/** La lave brûle, mais fait rebondir : on peut toujours s'en sortir. */
export const LAVE = { rebond: 7.4 };
/** Une pluie de pierres en feu, une à la fois, toujours annoncée par un repère. */
export const METEORE = { periode: 78, gravite: 0.09 };
/** Un geyser : le sol bout (c'est le signal), puis la lave jaillit. */
export const GEYSER = { alerte: 44, duree: 30, l: 26, h: 118 };
/** Entre deux wagons, on rebondit sur les tampons. */
export const TAMPON = { rebond: 7.4 };
/** Le mur de lave (ou les wagons qui se décrochent) qui poursuit le héros : jamais plus loin que `retard` derrière l'écran. */
export const COULEE = { retard: 10, h: 150 };
/** Sur la glace, on démarre et on freine en glissant. */
export const GLACE = 0.07;
/** Les rafales du blizzard, contre la marche : elles se lèvent, soufflent, retombent. */
export const RAFALE = { periode: 290, duree: 130, montee: 24 };
/** Stalactites : elles tremblent quand on passe dessous, puis tombent (sur les légumes aussi). */
export const STALACTITE = { pointe: 62, portee: 44, tremble: 30, gravite: 0.3, degats: 5 };
/** Wagonnets : ils vont et viennent sur leurs rails et portent le héros. */
export const WAGON = { l: 66, h: 38 };
export const ONDE = { h: 20 };
/** Jets de gaz de la serre : ils crachotent, brûlent, s'éteignent. */
export const FLAMME = { periode: 210, alerte: 45, duree: 70, l: 26, h: 84 };
/** Les vitres craquent sous les pattes, tombent, puis reviennent. */
export const VERRE = { tient: 48, revient: 260 };
export const TANK = {
  repos: 55,
  visee: 45,
  boulet: 4.1,
  charge: 3.4,
  recul: 1.6,
  gravite: 0.13,
  /** Bout du canon, en avant et au-dessus des chenilles : tir droit, puis mortier. */
  bouche: [64, 78] as const,
  boucheMortier: [54, 98] as const,
};

export const OBSTACLES = {
  sacs: { vie: 12, l: 54, h: 28 },
  caisse: { vie: 3, l: 34, h: 34 },
} as const;
export const SOIN_CAROTTE = 3;
export const BOUE = { ralenti: 0.55, delai: 70 };
/** Temps entre la chute du héros et l'écran « on recommence ». */
export const DUREE_KO = 100;
export const DUREE_VICTOIRE = 170;

// --- Les niveaux ajoutés aux deux premiers mondes ------------------------------------------------

const LANCE = { vitesse: 1.1, distance: 170, portee: 280, pause: 56, visee: 30, repos: 34 };
export const FOURCHEUR = { ...LANCE, pause: 70 };
export const SPOREUX = { ...LANCE, distance: 140, portee: 230, visee: 26, v: 1.5, duree: 170 };
export const TASSE = { ...LANCE, vitesse: 1.7, distance: 140, visee: 28 };
export const COWBOY = { ...LANCE, vitesse: 1.3, distance: 190, portee: 310 };
export const BOULETTE = { ...LANCE, distance: 180, portee: 290, charge: 4, duree: 80, repos: 50 };
const CHARGE = { vitesse: 1.1, portee: 170, elan: 34, charge: 3.6, duree: 52, repos: 50 };
export const MINEUR = CHARGE;
export const SKIEUR = { ...CHARGE, vitesse: 1.5, portee: 260, charge: 5.2, duree: 76 };
export const CAVALIER = { ...CHARGE, vitesse: 1.4, portee: 230, charge: 4.4, duree: 64 };
export const BOTTE = { vitesse: 1.2, portee: 120, elan: 26, saut: 6, saute: 130, repos: 60 };
export const FOURCHETTE = { vitesse: 1, portee: 170, elan: 30, saut: 8.4, saute: 180, repos: 54 };

export const BALLE_RONDE = { vitesse: 2.8, ecart: 92, vie: 8, r: 15 };
/** La boule de neige du yéti grossit en roulant ; au bout, on la saute encore. */
export const AVALANCHE = { vitesse: 3.3, ecart: 78, vie: 16, r: 14 };
/** Les germes : l'écart entre deux, le rayon de l'abri, l'alerte (le temps d'y courir). */
export const POUSSES = { ecart: 36, calme: 48, alerte: 78, duree: 34, vague: 130 };
export const DUEL = { ecart: 64, signal: 34, vitesse: 9 };
export const LASSO = { vitesse: 8.4, rappel: 0.1, h: 15 };

// --- La fête foraine ------------------------------------------------------------------------------

/** Elle fonce, rebondit une fois sur le bord de l'écran, puis cale : c'est là qu'on tire. */
export const AUTOTAMPON = {
  vitesse: 1.3,
  portee: 220,
  elan: 34,
  charge: 4.4,
  duree: 90,
  repos: 52,
};
export const CHOUFLEUR = {
  altitude: 150,
  vitesse: 1.4,
  portee: 26,
  pause: 50,
  elan: 24,
  gravite: 0.11,
};
export const ECHASSIER = {
  vitesse: 1.1,
  portee: 190,
  elan: 32,
  saut: 7.4,
  enjambee: 190,
  repos: 44,
};
export const DIABLOTIN = {
  portee: 280,
  pause: 40,
  elan: 30,
  jaillit: 8,
  ouvert: 74,
  jet: 5.6,
  gravite: 0.13,
  vitesse: 1.8,
};
/** Il ne se montre que pour attaquer, puis reste visible le temps de souffler. */
export const ESPRIT = {
  vitesse: 1.3,
  distance: 90,
  portee: 150,
  pause: 60,
  elan: 36,
  file: 4.4,
  duree: 40,
  repos: 64,
};
/** Il monte, choisit où tomber, attend `vise` pas tout là-haut, et tombe. */
export const ARTIFICIER = {
  vitesse: 1.2,
  distance: 200,
  portee: 330,
  pause: 60,
  elan: 40,
  monte: 7,
  vise: 40,
  tombe: 8,
  pose: 66,
};

export const AUTO = { vitesse: 4.2, ecart: 84 };
export const HALTERE = { ecart: 112, elan: 8.6, gravite: 0.17, secousse: 26 };
export const FLAMME_BLEUE = { ecart: 34, vitesse: 2.1, virage: 0.034, duree: 220, vie: 1 };
/** Le plongeon du comte : sa hauteur, la demi-largeur du creux, son allure. */
export const PIQUE = { haut: 150, large: 120, vitesse: 4.4 };
/** Les nacelles s'éloignent de `v` par pas et tournent de `tour` radians. */
export const NACELLE = { nombre: 7, ecart: 110, tour: 0.006, v: 1.7, centre: 64, r: 12 };
export const BALLES = { ecart: 66, vitesse: 2.7, gravite: 0.16, grand: 7.2, petit: 2 };
export const HOMME = { bonds: 4, duree: 72, gravite: 0.17, r: 15 };
/** Le double part `retard` pas après nous. */
export const DOUBLE = { retard: 70, duree: 200 };
/** Le centre d'un cerceau en feu, au-dessus du sol : en bas on saute dedans, en haut on passe dessous. */
export const CERCEAU = { vitesse: 3.1, ecart: 62, bas: 50, haut: 128, r: 42 };

/**
 * Facile et difficile se déduisent du moyen, pour tous les niveaux à la fois : on ne règle un
 * niveau, un légume ou un boss qu'en moyen.
 */
export interface Difficulte {
  /** Ce que la vie des légumes et des boss devient. */
  vie: number;
  vieBoss: number;
  /** Ce que le héros perd à chaque coup. */
  degats: number;
  /** Vitesse des tirs ennemis ; leur trajectoire et leur point de chute ne changent pas. */
  tirs: number;
  /** Un légume immobile (il attend, il prépare son coup) gagne ou perd un pas sur tant ; 0 : aucun. */
  hate: number;
  /** Une carotte tombe un légume sur tant (jamais deux grosses disettes de suite). */
  carotteTousLes: number;
  /** Dans une vague, un légume sur tant arrive avec un copain ; 0 : aucun. */
  renfortTousLes: number;
  points: number;
}
export const DIFFICULTES: Record<DifficulteMetal, Difficulte> = {
  facile: {
    vie: 0.7,
    vieBoss: 0.6,
    degats: 0.5,
    tirs: 0.8,
    hate: -4,
    carotteTousLes: 4,
    renfortTousLes: 0,
    points: 0.5,
  },
  moyen: {
    vie: 1,
    vieBoss: 1,
    degats: 1,
    tirs: 1,
    hate: 0,
    carotteTousLes: 6,
    renfortTousLes: 0,
    points: 1,
  },
  difficile: {
    vie: 1.25,
    vieBoss: 1.2,
    degats: 1.5,
    tirs: 1.25,
    hate: 3,
    carotteTousLes: 8,
    renfortTousLes: 3,
    points: 1.5,
  },
};

/**
 * Un défi entre amis : une seule vie. Finir le niveau rapporte ce qu'il reste de vie (`vie` points
 * pour une barre pleine) et `seconde` points par seconde gagnée sur `temps` secondes. Sans cela,
 * tous ceux qui finissent un niveau ont presque le même score.
 */
export const DEFI_AMI = { vie: 2000, seconde: 10, temps: 300 } as const;
