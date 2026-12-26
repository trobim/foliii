import type { GenreMachine, GenreZombie } from './types';

/** Tous les nombres du jeu. Les distances sont celles du dessin du village (2752 sur 1536). */
export const MONDE = { largeur: 2752, hauteur: 1536 } as const;

export const ROUTE = {
  /** Lus sur le dessin : le milieu de la route, du haut de l'image à la place ronde. */
  points: [
    { x: 1660, y: -80 },
    { x: 1640, y: 90 },
    { x: 1450, y: 235 },
    { x: 1190, y: 335 },
    { x: 1075, y: 480 },
    { x: 1170, y: 630 },
    { x: 1420, y: 715 },
    { x: 1630, y: 820 },
    { x: 1660, y: 985 },
    { x: 1530, y: 1110 },
    { x: 1376, y: 1180 },
  ],
  demiLargeur: 58,
} as const;

export const USINE = { x: 1376, y: 1330, rayon: 120, popcorn: 20 } as const;

/** On ne tire sur un zombie qu'une fois bien entré : la colonne se voit, et ses rouages se ramassent. */
export const LISIERE = 215;

export const POPCORN = {
  depart: { x: 1376, y: 1000 },
  vitesse: 360,
  portee: 310,
  /** Secondes entre deux popcorns. */
  cadence: 0.2,
  /** Où il peut marcher. */
  zone: { gauche: 960, droite: 1792, haut: 400, bas: 1470 },
  /** Un zombie le touche : il voit des étoiles, puis on le laisse tranquille. */
  etourdi: 0.8,
  tranquille: 2,
  contact: 52,
} as const;

export const TIR = { vitesse: 1150, contact: 46, eclat: 62, vie: 0.5 } as const;

export const ROUAGE = { vie: 14, aimant: 190, contact: 34, vitesse: 900 } as const;

export const ZOMBIES: Readonly<
  Record<GenreZombie, { pv: number; vitesse: number; rouages: number; mange: number }>
> = {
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

/** Où se construit chaque machine, et le prix de ses trois tailles. */
export const EMPLACEMENTS: readonly {
  readonly genre: GenreMachine;
  readonly x: number;
  readonly y: number;
  readonly prix: readonly [number, number, number];
}[] = [
  { genre: 'tour', x: 1350, y: 505, prix: [6, 25, 60] },
  { genre: 'theiere', x: 1405, y: 960, prix: [20, 35, 60] },
  { genre: 'atelier', x: 1105, y: 1190, prix: [15, 30, 45] },
  { genre: 'eclair', x: 1140, y: 900, prix: [30, 50, 80] },
];
/** Un emplacement est un carré ; les rouages y tombent un par un, vite. */
export const CHANTIER = { cote: 150, parSeconde: 26, attente: 0.25 } as const;

/** Une valeur par taille de machine. */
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
