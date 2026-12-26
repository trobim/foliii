import type { Fiche, GenreMachine, GenreZombie } from './types';

/** Tous les nombres du jeu. Les distances sont celles du dessin du village (2752 sur 1536). */
export const MONDE = { largeur: 2752, hauteur: 1536 } as const;

/** Du milieu de la route au dernier zombie du rang. */
export const DEMI_LARGEUR = 58;

export const USINE = { x: 1376, y: 1330, rayon: 120, popcorn: 20 } as const;

/** On ne tire sur un zombie qu'une fois bien entré : la colonne se voit, et ses rouages se ramassent. */
export const LISIERE = 215;

export const POPCORN = {
  vitesse: 360,
  portee: 310,
  /** Secondes entre deux popcorns. */
  cadence: 0.2,
  /** Où il peut marcher. */
  zone: { gauche: 960, droite: 1792, haut: 300, bas: 1470 },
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
  citrouille: { pv: 300, vitesse: 34, rouages: 30, mange: 12 },
};

/** La citrouille siffle : les zombies autour d'elle se mettent à courir. */
export const SIFFLET = { attente: 7, rayon: 480, duree: 2.2, elan: 1.9 } as const;

/** Le géant qui ferme la marche : un légume ordinaire, en énorme. */
export const GEANT = { pv: 130, vitesse: 40, rouages: 14, mange: 6 } as const;

/** Les niveaux fabriqués tout seuls. Les forces sont des points de vie par seconde. */
export const COLONNE = {
  depart: 7.6,
  sommet: 20,
  /** Niveaux avant d'approcher du sommet. */
  lenteur: 14,
  houle: 0.9,
  nombre: 8,
  secondes: 13,
} as const;

/** Le prix de chaque taille. */
export const PRIX_MACHINES: Readonly<Record<GenreMachine, readonly [number, number, number]>> = {
  tour: [6, 25, 60],
  theiere: [20, 35, 60],
  atelier: [15, 30, 45],
  eclair: [30, 50, 80],
};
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
export const COPAIN = { vitesse: 300, contact: 30 } as const;

/** Ce qu'il faut garder de popcorn dans l'usine pour deux et trois rouages dorés. */
export const PRIX = { deux: 0.5, trois: 0.9 } as const;
