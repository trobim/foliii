import type { Fiche, GenreMachine, GenreZombie } from './types';

/** Tous les nombres du jeu. Les distances sont celles du dessin du village (2752 sur 1536). */
export const MONDE = { largeur: 2752, hauteur: 1536 } as const;

/** Du milieu de la route au dernier zombie du rang. */
export const DEMI_LARGEUR = 58;

export const USINE = { x: 1376, y: 1330, rayon: 120, popcorn: 20 } as const;

/** Les machines ne tirent sur un zombie qu'une fois bien entré : la colonne se voit, Popcorn sert en premier. */
export const LISIERE = 240;

export const POPCORN = {
  vitesse: 360,
  portee: 310,
  /** Secondes entre deux popcorns. */
  cadence: 0.2,
  /** Lui tire dès le haut de l'écran : il peut monter à leur rencontre. */
  lisiere: 100,
  /** Où il peut marcher : du haut de la route, sous les boutons, à la porte de l'usine. */
  zone: { gauche: 960, droite: 1792, haut: 150, bas: 1470 },
  /** Un zombie le touche : il voit des étoiles, puis on le laisse tranquille. */
  etourdi: 0.8,
  tranquille: 2,
  contact: 52,
} as const;

export const TIR = { vitesse: 1150, contact: 46, eclat: 62, vie: 0.5 } as const;

/** `loin` : un rouage ne tombe jamais plus loin de l'endroit le plus proche où Popcorn peut aller. */
export const ROUAGE = { vie: 14, aimant: 190, loin: 120, contact: 34, vitesse: 900 } as const;

export const ZOMBIES: Readonly<Record<GenreZombie, Fiche>> = {
  tomate: { pv: 2, vitesse: 62, rouages: 0.55, mange: 1 },
  'petit-pois': { pv: 2, vitesse: 115, rouages: 0.35, mange: 1 },
  carotte: { pv: 7, vitesse: 58, rouages: 1.2, mange: 1 },
  oignon: { pv: 4, vitesse: 66, rouages: 0.8, mange: 1 },
  aubergine: { pv: 32, vitesse: 46, rouages: 5, mange: 2 },
  patate: { pv: 7, vitesse: 92, rouages: 1.5, mange: 1 },
  /** En or : il ne mange rien, il se sauve avec son sac de rouages. */
  radis: { pv: 14, vitesse: 120, rouages: 16, mange: 0 },
  /** Il éclate en petits choux. */
  chou: { pv: 24, vitesse: 44, rouages: 3, mange: 2 },
  bruxelles: { pv: 2, vitesse: 112, rouages: 0.4, mange: 1 },
  citrouille: { pv: 300, vitesse: 34, rouages: 30, mange: 12 },
};

/** Combien de petits choux sortent du gros. */
export const PETITS_CHOUX = 3;

/** La citrouille siffle : les zombies autour d'elle se mettent à courir. */
export const SIFFLET = { attente: 7, rayon: 480, duree: 2.2, elan: 1.9 } as const;

/** Le géant qui ferme la marche : un légume ordinaire, en énorme. */
export const GEANT = { pv: 130, vitesse: 40, rouages: 14, mange: 6 } as const;

/** Les niveaux fabriqués tout seuls. Les forces sont des points de vie par seconde. */
export const COLONNE = {
  depart: 8.6,
  sommet: 21.5,
  /** Niveaux avant d'approcher du sommet. */
  lenteur: 14,
  houle: 0.9,
  nombre: 8,
  secondes: 13,
} as const;

/**
 * Un défi entre amis : la colonne ne s'arrête plus. Après le calme du début, les zombies sont plus
 * nombreux à chaque vague, et plus solides à chaque demi-minute : l'usine finit toujours par tomber.
 */
export const SIEGE = {
  /** Personne ne tient aussi longtemps ; un défi s'arrête là. */
  duree: 600,
  /** Et de quoi battre les derniers. */
  reste: 120,
  /** Secondes entre deux bonus. */
  bonus: 60,
  /** Vie de zombie par seconde, à la première vague ; puis fois `hausse` à chacune. */
  depart: 8,
  hausse: 1.08,
  vague: 19,
  calme: 60,
  solide: 1.6,
  parSecondes: 30,
  /** Entre deux rangs, au plus serré. */
  ecart: 0.6,
} as const;

/** Le prix de chaque taille. */
export const PRIX_MACHINES: Readonly<Record<GenreMachine, readonly [number, number, number]>> = {
  tour: [6, 25, 60],
  theiere: [20, 35, 60],
  atelier: [15, 30, 45],
  eclair: [30, 50, 80],
  catapulte: [25, 40, 70],
  caramel: [20, 35, 55],
  ventilo: [25, 35, 60],
};
/** Après le premier niveau, de quoi choisir tout de suite : une tour, ou un atelier. */
export const POCHE_DEPART = 15;
/** Le niveau où chaque machine arrive dans le choix. */
export const DES_MACHINES: readonly (readonly [genre: GenreMachine, des: number])[] = [
  ['tour', 1],
  ['theiere', 1],
  ['eclair', 1],
  ['atelier', 1],
  ['catapulte', 2],
  ['caramel', 3],
  ['ventilo', 4],
];
/** Un emplacement est un carré ; les rouages y tombent un par un, vite. */
export const CHANTIER = { cote: 150, parSeconde: 26, attente: 0.25 } as const;

/** Une taille de plus : un popcorn de plus à chaque salve. */
export const TOUR = { portee: [430, 470, 520], cadence: 0.42, salve: [1, 2, 3] } as const;
export const THEIERE = {
  portee: [300, 340, 390],
  frein: [0.6, 0.5, 0.4],
  /** Dégâts par seconde. */
  chaleur: [0.5, 1, 1.8],
} as const;
export const ECLAIR = {
  portee: [470, 520, 580],
  cadence: [2, 1.6, 1.2],
  cibles: [4, 7, 11],
  degats: [2, 3, 4],
} as const;
/** Le gros popcorn retombe après `vol` secondes, sur tout un groupe. */
export const CATAPULTE = {
  portee: [500, 560, 620],
  cadence: [2.6, 2.2, 1.8],
  rayon: [95, 115, 140],
  degats: [3, 5, 8],
  vol: 0.75,
} as const;
/** Une flaque où l'on colle, versée sous le plus avancé. */
export const CARAMEL = {
  portee: [330, 370, 420],
  cadence: [4, 3.6, 3.2],
  rayon: [85, 100, 120],
  duree: 5,
  frein: [0.45, 0.36, 0.28],
  chaleur: [0.5, 1, 1.8],
} as const;
/** Il repousse tout le monde ; on lui résiste ensuite un moment, sinon personne n'avancerait. */
export const VENTILO = {
  portee: [320, 370, 430],
  cadence: [4, 3.6, 3.2],
  recul: [85, 110, 135],
  vitesse: 420,
  resiste: 3.4,
} as const;
/** Un géant est lourd : le caramel et le vent le gênent moins. */
export const LOURD = { frein: 0.5, recul: 0.35 } as const;

/** Les bonus : à quelle part de la colonne on choisit, et ce qu'ils font. */
export const BONUS = {
  des: 2,
  moments: [0.28, 0.6],
  choix: 3,
  ecartTrois: 0.17,
  degatsGros: 2,
  eclatGros: 105,
  vitesseBotte: 1.4,
  aimant: 900,
  popcorn: 8,
  gel: 6,
} as const;
export const COPAIN = { vitesse: 300, contact: 30 } as const;

/** Ce qu'il faut garder de popcorn dans l'usine pour deux et trois rouages dorés. */
export const PRIX = { deux: 0.5, trois: 0.9 } as const;
