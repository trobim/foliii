import type { Attaquant, Boule, Colis, Contenu, Defenseur, Ennemi, Monde, Renfort } from './types';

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
  patissier: { prix: 5, pv: 8, recharge: 8, cadence: 3, debut: 0.6, degats: 3, portee: 9 },
  /** Pour elle, `degats` soigne. */
  infirmiere: { prix: 4, pv: 8, recharge: 9, cadence: 2.5, debut: 1, degats: 4, portee: 0 },
  tambour: { prix: 5, pv: 8, recharge: 10, cadence: 7, debut: 1, degats: 6, portee: 0 },
  ninja: { prix: 5, pv: 6, recharge: 9, cadence: 4, debut: 0.5, degats: 9, portee: 1.7 },
  jumeaux: { prix: 6, pv: 8, recharge: 8, cadence: 1.4, debut: 0.4, degats: 1, portee: 9 },
  poupi: { prix: 5, pv: 8, recharge: 9, cadence: 7, debut: 0.6, degats: 2, portee: 7 },
  mineur: { prix: 6, pv: 6, recharge: 11, cadence: 9, debut: 1.2, degats: 18, portee: 0.75 },
  piquou: { prix: 4, pv: 42, recharge: 14, cadence: 0.6, debut: 0, degats: 1.8, portee: 1.5 },
  astronaute: { prix: 6, pv: 8, recharge: 11, cadence: 10, debut: 0.8, degats: 0, portee: 9 },
};
/** Chaque monde a ses gardes à lui, en plus des six qui viennent partout. */
export const RENFORTS: Readonly<Record<Monde, readonly Renfort[]>> = {
  jardin: ['patissier', 'infirmiere'],
  foret: ['tambour'],
  minuit: ['ninja', 'jumeaux'],
  neige: ['poupi'],
  volcan: ['mineur', 'piquou'],
  espace: ['astronaute'],
};
/** Le premier niveau de chacun : jamais deux nouveaux à la fois. */
export const RENFORTS_DES: Readonly<Record<Renfort, number>> = {
  patissier: 7,
  infirmiere: 9,
  tambour: 13,
  ninja: 21,
  jumeaux: 23,
  poupi: 31,
  mineur: 41,
  piquou: 43,
  astronaute: 51,
};
/** Poupi : le temps dans le glaçon, et sa glissade sur la glace. */
export const GEL = { duree: 4, boss: 1.5, glisse: 1.3, vitesse: 2.4, choc: 9, rayon: 0.6 } as const;
/** La bulle : cases par seconde. Moins de `avance` cases depuis son bord : elle ne servirait à rien. */
export const BULLE = { vitesse: 1.9, avance: 2 } as const;
/** Le tambour : ses voisins vont tant de fois plus vite. */
export const ENTRAIN = 1.45;
/** L'infirmière gagne `gain` secondes au maïs, s'il lui en reste plus de `reste`. */
export const ARROSAGE = { gain: 1, reste: 1.5 } as const;
/** À partir de cette distance, un ennemi est passé derrière le garde. */
export const DOS = 0.35;
/** La tarte éclabousse à tant de cases. */
export const TARTE = 1.1;
/** Piquou bouche un geyser : quand ça jaillit, ses piquants partent dans tout le rang. */
export const PIQUANTS = { degats: 6, portee: 4 } as const;
/** Les lianes de Chocolat, le vol de Popcorn, les flammes de Mimou. */
export const LIANES = 4;
export const VOL = { duree: 0.45, rayon: 0.75 } as const;
/** Les carottes grillent bien. */
export const GRILLE = 1.5;
export const PEPIN = { vitesse: 5.5, tarte: 4 } as const;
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
  pot: { pv: 9, casque: 18, vitesse: 0.24, pousse: 1, prix: 3, des: 7 },
  traineau: { pv: 45, vitesse: 0.2, pousse: 3, prix: 5, des: 9 },
  geante: { pv: 85, vitesse: 0.15, pousse: 6, prix: 8, des: 11 },
  carottine: { pv: 3, vitesse: 0.45, pousse: 0.6, prix: 1, des: Infinity },
  boss: { pv: 260, vitesse: 0.075, pousse: 8, prix: 0, des: Infinity },
  taupe: { pv: 1, vitesse: 0, pousse: 0, prix: 0, des: Infinity },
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
/**
 * L'attaque d'un défi entre amis. Réglé avec les deux robots : avec 20 points, un bon joueur garde
 * le plus souvent deux à quatre bottes sur cinq.
 */
export const ATTAQUE = {
  points: 20,
  prix: { carotte: 1, robot: 2, renard: 2, pot: 2, traineau: 3, geante: 4 },
  /** La première colonne arrive à `debut`, chacune des suivantes `colonne` secondes plus tard. */
  debut: 14,
  colonne: 5.5,
  /** Une défense s'arrête là, en secondes et en gestes : le foin encore là est gardé. */
  duree: 600,
  gestes: 1900,
} as const satisfies { prix: Record<Attaquant, number> } & Record<string, unknown>;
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

// --- Les épreuves : un niveau sur deux à partir du 6 -------------------------------------------------

/** Ce qui roule. La botte part en biais à chaque choc ; Grosse Touffe ne s'arrête pour personne. */
export const BOULES: Readonly<Record<Boule['qui'], { vitesse: number; degats: number }>> = {
  botte: { vitesse: 5.5, degats: 15 },
  touffe: { vitesse: 4.2, degats: 45 },
  petard: { vitesse: 5, degats: 40 },
  neige: { vitesse: 4.6, degats: 30 },
};
/** `biais` : rangs par seconde après un choc. `eclat` : jusqu'où le gros grain éclate, en cases. */
export const BOULE = { rayon: 0.55, biais: 3.6, eclat: 1.4 } as const;

export const QUILLES = {
  /** Secondes entre deux boules, et combien peuvent attendre. */
  cadence: 1.7,
  file: 5,
  depart: 4,
  /** Une grosse boule toutes les tant de bottes. */
  grosse: 4,
  budget: 44,
  parNiveau: 0.9,
  duree: 58,
} as const;
export const TRAIN = {
  cadence: 4.6,
  file: 5,
  depart: 2,
  colis: ['bebe', 'geant', 'mimou', 'botte', 'bebe', 'chocolat', 'popcorn', 'bebe', 'petard'],
  /** Les places des gardes propres au monde. */
  renforts: [4, 7],
  budget: 22,
  parNiveau: 0.5,
  duree: 88,
} as const satisfies { colis: readonly Colis[] } & Record<string, unknown>;
export const PASTEQUE = {
  col: 4,
  rangs: [1, 2, 3],
  /** Assez près pour croquer. */
  bouche: 0.95,
  /** Popcorn en plus au départ : il faut garder des deux côtés. */
  depart: 8,
  budget: 17,
  parNiveau: 0.45,
  duree: 92,
} as const;
export const CACHE = {
  /** Les terriers (rang, colonne). */
  trous: [
    [0, 1],
    [0, 4],
    [0, 7],
    [1, 2.5],
    [1, 5.5],
    [2, 1],
    [2, 4],
    [2, 7],
    [3, 2.5],
    [3, 5.5],
    [4, 1],
    [4, 4],
    [4, 7],
  ],
  /** Combien sortent, et le temps dehors, au premier cache-cache puis au plus rapide. */
  nombre: 34,
  dehors: { debut: 2.3, fin: 1.35 },
  ecart: { debut: 1.45, fin: 0.85 },
  /** Le renard reste un peu moins longtemps. */
  renard: 0.85,
  /** Entre deux sorties : au plus court, ce que le hasard ajoute, et la pause tous les six. */
  rythme: { court: 0.55, hasard: 0.7, pause: 1.9 },
  /** Un pot de fleurs demande un deuxième coup : il reste un peu plus longtemps. */
  deuxieme: 0.9,
  /** Tant de ratés coûtent une botte de foin. */
  rates: 3,
} as const;
/** Le premier niveau qui en est une. */
export const PREMIERE_EPREUVE = 6;
/** Par échec de suite, la file du bowling et le train se remplissent d'autant plus vite. */
export const AIDE = { vite: 0.15 } as const;
/** La difficulté des épreuves ne monte plus après ce niveau. */
export const EPREUVE_MAX = 60;

// --- Les imprévus : ils aident, ils ne punissent jamais ------------------------------------------

export const VENT = { duree: 4.5, recul: 0.42 } as const;
export const CADEAU = {
  reste: 14,
  popcorn: 6,
  lianes: 6,
  contenus: ['popcorn', 'lianes', 'bottes'] as readonly Contenu[],
} as const;
export const DORE = { vitesse: 0.95, coups: 4, popcorn: 2 } as const;
/** Le premier arrive après `debut`, le suivant `ecart` plus tard, à `hasard` près. */
export const IMPREVUS = { debut: 30, ecart: 28, hasard: 14 } as const;
/** Le premier niveau où chacun peut venir. */
export const IMPREVUS_DES = { cadeau: 3, vent: 4, dore: 7 } as const;

// --- Le terrain de chaque monde ------------------------------------------------------------------

/** La forêt : une rivière coule sur une colonne, on la passe sur deux rondins. */
export const RIVIERE = {
  col: 5,
  ponts: [
    [0, 2],
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 4],
  ],
  /** Avec le Méga-Aspi, qui tient les trois rangs du milieu. */
  pontsBoss: [1, 3],
  /** On change de rang dès qu'on est à cette distance du bord. */
  bord: 0.15,
  /** Combien de cases d'eau portent un nénuphar : on peut y poser un garde. */
  nenuphars: 2,
  /** Rangs par seconde, le long de la rive. */
  vitesse: 0.75,
} as const;
/** Minuit : à partir de `debut`, on ne voit rien sans un champignon allumé. */
export const NUIT = {
  debut: 5,
  rangs: [0, 2, 4],
  cols: [5, 6],
  rayon: 1.95,
  allume: 7,
  recharge: 7,
  ebloui: 2.2,
} as const;
/** La neige : deux rangs glacés, avec une boule de neige à faire rouler sur chacun. */
export const GLACE = {
  rangs: [
    [0, 2],
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 4],
  ],
  col: 1,
  vitesse: 1.8,
  /** Un pépin fait reculer celui qui glisse. */
  recul: 0.14,
  recharge: 24,
} as const;
/** Le volcan : ça fume, puis ça jaillit ; un doigt suffit pour que ça parte plus tôt. */
export const GEYSER = {
  nombre: 3,
  cols: [4, 5, 6],
  debut: 9,
  decalage: 4,
  fume: 3.5,
  recharge: 9,
  rayon: 0.85,
  degats: 8,
  vol: 0.9,
  recul: 1.6,
  /** Où retombe le popcorn, à côté du geyser. */
  popcorn: { x: -0.6, y: 0.7 },
} as const;
/** L'espace : deux portails reliés, qui changent de rang de temps en temps. */
export const PORTAIL = { col: 5, bouge: 26, prevenir: 3 } as const;
