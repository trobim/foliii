import type { Heros, Matiere, Monde, Obstacle, Sorte } from './types';

/** Le champ de bataille, en pixels du jeu. Le relief déborde de chaque côté pour les écrans larges. */
export const LARGEUR = 480;
export const HAUTEUR = 270;
export const MARGE = 80;
export const SOL = 212;
export const EAU = 242;
export const BLOC = 14;
/** Bord extérieur de chaque base. */
export const BORD = 22;
export const PAS = 1 / 60;

export const GRAVITE = 120;
export const VITESSE = 270;
/** En dessous, le doigt n'a presque pas bougé : on ne tire pas. */
export const FORCE_MIN = 0.12;
export const ANGLE_MIN = -0.35;
export const ANGLE_MAX = 1.52;

export interface ReglageObus {
  /** Rayon de l'explosion. */
  souffle: number;
  poids: number;
  /** Combien le vent le pousse. */
  vent: number;
  elan: number;
  rayon: number;
}
export const OBUS: Record<Sorte | 'pois' | 'carotte', ReglageObus> = {
  boulet: { souffle: 11, poids: 1, vent: 0.6, elan: 1, rayon: 4 },
  mortier: { souffle: 16, poids: 1, vent: 0.5, elan: 1.35, rayon: 5 },
  foreuse: { souffle: 11, poids: 1, vent: 0.4, elan: 1, rayon: 5 },
  grappe: { souffle: 9, poids: 1, vent: 0.8, elan: 1, rayon: 5 },
  pois: { souffle: 8, poids: 1, vent: 0.8, elan: 1, rayon: 2.5 },
  carotte: { souffle: 6, poids: 0.3, vent: 0, elan: 1, rayon: 3 },
  fusee: { souffle: 14, poids: 0.3, vent: 1.8, elan: 0.95, rayon: 4 },
  rebond: { souffle: 14, poids: 1, vent: 0.4, elan: 1, rayon: 5 },
  guide: { souffle: 14, poids: 0.8, vent: 0.5, elan: 1, rayon: 4 },
};
export const SORTES = [
  'boulet',
  'mortier',
  'grappe',
  'foreuse',
  'rebond',
  'fusee',
  'guide',
] as const satisfies readonly Sorte[];
/** Le niveau où chaque obus arrive. */
export const OBUS_DES: Record<Sorte, number> = {
  boulet: 1,
  mortier: 2,
  grappe: 3,
  foreuse: 4,
  rebond: 5,
  fusee: 7,
  guide: 9,
};
/** Au sommet, le mortier perd son élan et tombe presque droit. */
export const MORTIER_FREIN = 0.12;
export const FORAGE = 130;
export const POIS = 5;
/** La pluie de carottes : ce qui remplit sa jauge, et ce qui tombe. */
export const PLUIE = {
  pleine: 100,
  tir: 13,
  casse: 4,
  porte: 10,
  carottes: 22,
  /** Du bois tient un premier coup : la pluie abîme beaucoup, elle ne gagne pas toute seule. */
  degats: 0.5,
  /** Secondes entre deux carottes. */
  file: 0.045,
  vx: 120,
  vy: 200,
};
export const REBONDS = 3;

/** Coups que chaque bloc encaisse. Plus il coûte cher, plus l'écart se creuse (règle de Fabio). */
export const PV: Record<Matiere, number> = {
  foin: 1,
  bois: 2,
  pierre: 3,
  metal: 5,
  or: 9,
  cristal: 16,
  toit: 1,
  cloche: 1,
};
/**
 * En duel, chaque bloc encaisse moins de coups : entre deux grands châteaux, sinon, ça n'en finit pas
 * (règle de Fabio). Le plus cher reste le plus dur.
 */
export const PV_DUEL: Record<Matiere, number> = {
  foin: 1,
  bois: 1.2,
  pierre: 1.5,
  metal: 2,
  or: 2.5,
  cristal: 3,
  toit: 1,
  cloche: 1,
};
/** Un bloc qui tombe de plus haut que ça s'abîme ; un canon se coince. */
export const CHUTE = BLOC * 1.4;

export const MONDES: Record<
  Monde,
  { gravite: number; creuse: number; glisse: number; eau: boolean; plafond: boolean }
> = {
  prairie: { gravite: 1, creuse: 1, glisse: 0, eau: false, plafond: false },
  /** Le sable se creuse plus grand. */
  desert: { gravite: 1, creuse: 1.5, glisse: 0, eau: false, plafond: false },
  jungle: { gravite: 1, creuse: 1, glisse: 0, eau: false, plafond: false },
  mer: { gravite: 1, creuse: 1, glisse: 0, eau: true, plafond: false },
  /** Un obus rebondit une fois sur la glace. */
  neige: { gravite: 1, creuse: 1, glisse: 1, eau: false, plafond: false },
  grotte: { gravite: 1, creuse: 1, glisse: 0, eau: false, plafond: true },
  volcan: { gravite: 1, creuse: 1, glisse: 0, eau: false, plafond: false },
  lune: { gravite: 0.5, creuse: 1, glisse: 0, eau: false, plafond: false },
};
/** Deux niveaux par monde, puis le suivant, en boucle. */
export const TOUR_DU_MONDE: readonly Monde[] = [
  'prairie',
  'desert',
  'jungle',
  'mer',
  'neige',
  'grotte',
  'volcan',
  'lune',
];
export const PAR_MONDE = 2;
export const OBSTACLES: readonly Obstacle[] = [
  'dome',
  'pic',
  'jumeaux',
  'arche',
  'aiguilles',
  'ile',
  'rochers',
  'mur',
];
/** Une tour géante tous les cinq niveaux, à partir du dixième. */
export const TOUR_TOUS_LES = 5;
export const TOUR_DES = 10;
/** De l'arrière vers l'avant : la hauteur de chaque colonne d'une tour géante. */
export const TOUR_COLONNES = [12, 11, 11, 11, 8, 8, 4, 4] as const;
/** Où est sa cloche : la colonne, puis la rangée. */
export const TOUR_CLOCHE = [3, 5] as const;
/** Les portes sont rares : une seule, dans un niveau sur quatre, tiré au sort, comme en duel. */
export const PORTE_UN_SUR = 4;
/** Une porte sur trois est au ras d'un grand pic seul, et c'est la plus forte. */
export const SOMMET_UNE_SUR = 3;
/** Le souffle du volcan, au-dessus de son cratère. */
export const COLONNE_CHAUDE = { demi: 16, pousse: 190 };

export const HEROS: readonly Heros[] = ['popcorn', 'chocolat', 'mimou', 'poupi'];
/** Mimou : des explosions plus grandes. */
export const FEU = 3;
/** Poupi : un tir sur trois est glacé. */
export const GLACE_TOUS_LES = 3;
/** Chocolat : il répare un bloc tous les deux tours. */
export const REPARE_TOUS_LES = 2;
/** Une réparation rend cette part de la solidité du bloc, et au moins un coup. */
export const REPARE_PART = 0.25;
/** Un duel ne dure pas toujours : après ce nombre de tours, plus de réparations et des tirs plus forts à chaque tour. */
export const DUEL_LONG = { tours: 3, plus: 2 };
/** Au bout de tous ces tirs, à la fin de la manche, le château le plus abîmé perd. */
export const TIRS_DUEL_MAX = 120;
export const PUISSANCE = 1.2;
/** Au-delà de ce niveau, le canon fait surtout plus de dégâts : une explosion géante gâcherait tout. */
export const PUISSANCE_LARGE = 4;
/** Le niveau où un obus gagne son effet (0 : le premier). */
export const EFFET_DES = 4;
/** Le bouclier dépasse la base d'autant, de côté et au-dessus. */
export const BOUCLIER = { cote: 26, haut: 5 * BLOC };
/** Le souffle du ventilateur : sa largeur devant la base, et sa force par niveau. */
export const VENTILATEUR = { large: 90, force: 70 };
/** Les renards comprennent peu à peu d'où vient le souffle : après tant de tours. */
export const VENTILATEUR_COMPRIS = 6;

/** Le chariot d'un château : de combien il roule, en pixels, et jusqu'où va sa route. */
export const ROUES = {
  /** Du sol au plancher du chariot. */
  haut: 20,
  arriere: -10,
  avant: 30,
  /** La route : jusque-là, rien ne dépasse et rien ne se creuse. */
  route: 168,
} as const;
/** La montagne à pic entre deux châteaux couchés ; `coeur` : ce que la foreuse ne traverse pas. */
export const FALAISE = { demi: 56, haut: 62, bas: 198, coeur: 14 } as const;
