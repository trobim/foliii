import type { Defenseur, Ennemi } from './types';

/** Tous les chiffres de Popcorn Guard. Distances en cases, durées en secondes. */
export const RANGS = 5;
export const COLONNES = 9;
/** Durée d'un pas de la simulation : le robot en fait quatre d'un coup. */
export const PAS = 1 / 60;

export const DEPART = { popcorn: 10, premierGrain: 3 } as const;
export const GRAIN = {
  /** Du popcorn tombe du ciel. */
  ciel: 4,
  cielPluie: 2,
  /** Il reste dans l'herbe ce temps-là. */
  dure: 18,
} as const;

interface FicheGarde {
  readonly prix: number;
  readonly pv: number;
  readonly recharge: number;
  /** Entre deux actions. */
  readonly cadence: number;
  /** Avant la première action. */
  readonly debut: number;
  readonly degats: number;
  readonly portee: number;
}
export const GARDES: Readonly<Record<Defenseur, FicheGarde>> = {
  mais: { prix: 2, pv: 6, recharge: 4, cadence: 7, debut: 4, degats: 0, portee: 0 },
  bebe: { prix: 4, pv: 6, recharge: 5, cadence: 1.4, debut: 0.4, degats: 1, portee: 9 },
  geant: { prix: 2, pv: 70, recharge: 16, cadence: 1, debut: 0, degats: 0, portee: 0 },
  mimou: { prix: 6, pv: 10, recharge: 7, cadence: 1.3, debut: 0.4, degats: 2, portee: 2.6 },
  chocolat: { prix: 4, pv: 8, recharge: 7, cadence: 6, debut: 0.5, degats: 2, portee: 4.5 },
  popcorn: { prix: 6, pv: 12, recharge: 12, cadence: 11, debut: 0.6, degats: 26, portee: 3.2 },
};
/** Les lianes de Chocolat, le vol de Popcorn, les flammes de Mimou. */
export const LIANES = 4;
export const VOL = { duree: 0.45, rayon: 0.75 } as const;
/** Les carottes grillent bien. */
export const GRILLE = 1.5;
export const PEPIN = { vitesse: 5.5 } as const;
/** Une carotte battue redevient une carotte : le cochon le plus proche la mange. */
export const CAROTTE = { soin: 4, distance: 2.5 } as const;

interface FicheEnnemi {
  readonly pv: number;
  readonly casque?: number;
  /** Cases par seconde. */
  readonly vitesse: number;
  /** Points de vie enlevés par seconde au défenseur qu'il pousse. */
  readonly pousse: number;
  /** Ce qu'il coûte dans le budget d'un niveau. */
  readonly prix: number;
  /** Premier niveau sans fin où il vient. */
  readonly des: number;
}
export const ENNEMIS: Readonly<Record<Ennemi, FicheEnnemi>> = {
  carotte: { pv: 9, vitesse: 0.24, pousse: 1, prix: 1, des: 1 },
  robot: { pv: 15, vitesse: 0.3, pousse: 1.2, prix: 2, des: 1 },
  renard: { pv: 12, vitesse: 0.42, pousse: 1.2, prix: 3, des: 1 },
  pot: { pv: 9, casque: 18, vitesse: 0.24, pousse: 1, prix: 3, des: 6 },
  traineau: { pv: 45, vitesse: 0.2, pousse: 3, prix: 5, des: 7 },
  geante: { pv: 85, vitesse: 0.15, pousse: 6, prix: 8, des: 11 },
  carottine: { pv: 3, vitesse: 0.45, pousse: 0.6, prix: 1, des: Infinity },
  boss: { pv: 260, vitesse: 0.075, pousse: 8, prix: 0, des: Infinity },
};
/** Le renard retombe derrière le défenseur. */
export const BOND = { duree: 0.7, distance: 1.45 } as const;
export const ASPIRE = { robot: 0.9, traineau: 2.2, boss: 3 } as const;
/** Le boss tient trois rangs et crache des petits. */
export const BOSS = {
  attente: 11,
  rangs: [1, 2, 3],
  /** Une botte de foin ne l'arrête pas : elle le fait reculer. */
  botte: 70,
  recul: 3,
  petits: ['carotte', 'robot', 'carotte'],
  /** Points de vie en moins à la première rencontre (niveau 5). */
  premiereFois: 80,
  /** Points de vie en plus à chaque retour. */
  parRetour: 45,
  /** Il ne grossit plus après ce nombre de retours. */
  retours: 6,
} as const;
export const BOTTE = { vitesse: 6 } as const;

/** Étoiles : autant de bottes de foin encore là. */
export const ETOILES = { trois: 5, deux: 3 } as const;
/** Dès le premier échec, on repart avec plus de popcorn ; encore plus à chaque nouvel échec. */
export const COUP_DE_POUCE = { parEchec: 4, max: 16 } as const;

/** Les niveaux sans fin (à partir du 6). Changer un chiffre change tous les niveaux. */
export const RECETTE = {
  budget: 13,
  parNiveau: 1.15,
  /** Le budget monte moins vite après ce niveau-là. */
  douceur: 25,
  apres: 0.35,
  respiration: 0.65,
  debut: 14,
  vagues: 4,
  entreVagues: 21,
  /** Quand le robot perd : ce qu'on garde du budget pour l'essai suivant. */
  rabot: 0.85,
  essais: 30,
} as const;
