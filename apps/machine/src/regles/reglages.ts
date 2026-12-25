import type { Objet, Point, Trait } from './types';

/** Tous les chiffres de la première salle. L'unité est le pixel du décor peint. */
export const LARGEUR = 1376;
export const HAUTEUR = 768;
/** Où l'on peut accrocher un objet. */
export const MUR = { gauche: 40, droite: 1336, haut: 60, bas: 600 } as const;
export const SOL = 620;

export const GRAVITE = 900;
export const PAS = 1 / 240;
/** Ce que le bois retire à la vitesse du grain, par seconde. */
export const FROTTE = 45;

const degres = (d: number): number => (d * Math.PI) / 180;
/** Toucher un objet le fait tourner d'un cran. Le premier est celui du tiroir. */
export const ANGLES: Readonly<Record<Objet, readonly number[]>> = {
  loupe: [0],
  seau: [0],
  rampe: [24, 12, 0, -12, -24].map(degres),
  ressort: [0, 15, 30, -30, -15].map(degres),
  miroir: [0, 45, 90, 135].map(degres),
};
/** Moitié de la largeur et de la hauteur, avant de tourner. */
export const TAILLES: Readonly<Record<Objet, Point>> = {
  loupe: { x: 50, y: 50 },
  seau: { x: 60, y: 40 },
  rampe: { x: 142, y: 18 },
  ressort: { x: 42, y: 61 },
  miroir: { x: 11, y: 50 },
};
/** Un objet posé tout près de sa place vient s'y mettre tout seul. */
export const AIMANT = 44;

export const SOLEIL = { depart: { x: 126, y: 140 }, vers: { x: 450, y: 280 } } as const;
export const LOUPE = { rayon: 40, foyer: 105, tolerance: 62 } as const;

export const GLACE = { x: 450, y: 280, demi: 40, chauffe: 1, fond: 4.2, goutte: 0.17 } as const;
export const BEC: Point = { x: 531, y: 415 };
/** Le bas du crochet, quand la porte est fermée. */
export const CROCHET: Point = { x: 575, y: 400 };
export const SEAU = { anse: 35, demiBord: 56, plein: 9, course: 100, descend: 1.1 } as const;

export const GRAIN = { x: 772, y: 325, rayon: 21 } as const;
export const PORTE = { x: 808, haut: 256, bas: 350, demi: 14 } as const;
export const ETAGERE: Trait = { a: { x: 654, y: 332 }, b: { x: 815, y: 353 } };
export const POELE = { gauche: 1089, droite: 1206, bord: 507, fond: 545, cuit: 0.8 } as const;
export const RESSORT = 440;
export const ETOILE = { x: 1032, y: 344, rayon: 24 } as const;

/** La deuxième étoile : pas plus d'objets que ça. */
export const PEU_D_OBJETS = 3;
/** Sans rien qui bouge pendant ce temps, c'est raté. */
export const PATIENCE = 1.6;
