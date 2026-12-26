/**
 * Le cadeau du jour, commun à tous les jeux Foliii (« Yes » de Fabio, 25 décembre 2026) : un paquet
 * à ouvrir par jour sur la page des jeux. Il donne quelque chose dans chaque jeu.
 *
 * - Les cadeaux grossissent sur `CADEAUX_JOUR.length` ouvertures, puis on repart du premier.
 * - On compte les cadeaux ouverts, pas les jours de suite : manquer un jour ne fait rien perdre.
 * - Le serveur ne garde que ce nombre (`numero`). Chaque jeu en tire sa part et retient le dernier
 *   numéro reçu : un nouveau jeu ajoute sa colonne ici et lit `GET /api/cadeau-jour`.
 *
 * Importé par `@foliii/content/cadeauJour` dans Popcorn Metal, Popcorn Pop, Popcorn Guard, Popcorn Tricycle,
 * Popcorn Machine, Popcorn Steam et Popcorn Cannon : chaque jeu ne charge
 * que ses fichiers.
 */
import { traduire } from '@foliii/langues';

/**
 * Fuseau du changement de jour (minuit), pour le cadeau, les quêtes et les missions. La famille et
 * ses copains jouent en Suisse : le serveur et tous les jeux tombent d'accord sur « aujourd'hui ».
 */
export const FUSEAU_JOUR = 'Europe/Zurich';

/**
 * Où la page des jeux note le dernier cadeau ouvert (`{ joueurId, numero }`, stockage du
 * navigateur), pour un jeu qui n'a pas besoin de le redemander au serveur.
 */
export const CLE_CADEAU_JOUR = 'foliii.cadeau-jour.v1';

/** Les armes de Popcorn Metal qu'on peut recevoir (des `Fusil` de apps/metal). */
export const FUSILS_CADEAU = [
  'pois',
  'couvercle',
  'pioche',
  'givre',
  'bulbes',
  'guitare',
  'canon',
] as const;
export type FusilCadeau = (typeof FUSILS_CADEAU)[number];

/** Les aliments spéciaux de Popcorn Pop : botte de foin, boule de maïs, champignon arc-en-ciel. */
export type SpecialCadeau = 'botte' | 'mais' | 'arc';

export interface CadeauJour {
  /** Popcorn Farm : des pièces, et parfois des champignons exotiques. */
  farm: { pieces: number; champignons?: number };
  /** Popcorn Metal : l'arme en main au début du prochain niveau, et combien de secondes elle dure. */
  metal: { fusil: FusilCadeau; secondes: number };
  /** Popcorn Pop : les aliments spéciaux posés au début du prochain niveau. */
  pop: readonly SpecialCadeau[];
  /** Popcorn Guard : des popcorns en plus au départ du prochain niveau. */
  guard: { popcorns: number };
  /** Popcorn Tricycle : des popcorns en plus dans la carriole au départ du prochain niveau. */
  tricycle: { popcorns: number };
  /** Popcorn Machine : un seul indice par jour (Fabio : « pas trop d'indices »), il pose un objet. */
  machine: { indices: number };
  /** Popcorn Steam : des rouages en poche au départ du prochain niveau. */
  steam: { rouages: number };
  /** Popcorn Cannon : des pièces pour la base. */
  cannon: { pieces: number };
}

/**
 * Repères : les trois quêtes du jour rapportent 75 à 115 pièces, une arme ramassée dure 9 s,
 * un niveau de Popcorn Guard commence avec 4 popcorns, un niveau de Popcorn Tricycle avec 6 (la
 * carriole en porte 24, un cornet en prend 2), la première tour de Popcorn Steam coûte 6 rouages,
 * une victoire de Popcorn Cannon rapporte environ 70 pièces.
 */
export const CADEAUX_JOUR: readonly CadeauJour[] = [
  {
    farm: { pieces: 20 },
    metal: { fusil: 'pois', secondes: 25 },
    pop: ['botte'],
    guard: { popcorns: 2 },
    tricycle: { popcorns: 4 },
    machine: { indices: 1 },
    steam: { rouages: 5 },
    cannon: { pieces: 20 },
  },
  {
    farm: { pieces: 25 },
    metal: { fusil: 'couvercle', secondes: 25 },
    pop: ['mais'],
    guard: { popcorns: 3 },
    tricycle: { popcorns: 5 },
    machine: { indices: 1 },
    steam: { rouages: 6 },
    cannon: { pieces: 25 },
  },
  {
    farm: { pieces: 30 },
    metal: { fusil: 'pioche', secondes: 30 },
    pop: ['botte', 'botte'],
    guard: { popcorns: 4 },
    tricycle: { popcorns: 6 },
    machine: { indices: 1 },
    steam: { rouages: 7 },
    cannon: { pieces: 30 },
  },
  {
    farm: { pieces: 35 },
    metal: { fusil: 'givre', secondes: 30 },
    pop: ['mais', 'botte'],
    guard: { popcorns: 5 },
    tricycle: { popcorns: 8 },
    machine: { indices: 1 },
    steam: { rouages: 8 },
    cannon: { pieces: 35 },
  },
  {
    farm: { pieces: 45 },
    metal: { fusil: 'bulbes', secondes: 35 },
    pop: ['arc'],
    guard: { popcorns: 6 },
    tricycle: { popcorns: 10 },
    machine: { indices: 1 },
    steam: { rouages: 10 },
    cannon: { pieces: 45 },
  },
  {
    farm: { pieces: 60 },
    metal: { fusil: 'guitare', secondes: 40 },
    pop: ['arc', 'botte'],
    guard: { popcorns: 8 },
    tricycle: { popcorns: 12 },
    machine: { indices: 1 },
    steam: { rouages: 12 },
    cannon: { pieces: 60 },
  },
  {
    farm: { pieces: 100, champignons: 1 },
    metal: { fusil: 'canon', secondes: 60 },
    pop: ['arc', 'mais', 'botte'],
    guard: { popcorns: 10 },
    tricycle: { popcorns: 18 },
    machine: { indices: 1 },
    steam: { rouages: 20 },
    cannon: { pieces: 100 },
  },
];

/** Popcorn Machine : on ne garde jamais plus d'indices que ça. */
export const INDICES_MAX = 3;

/** Cadeaux pas encore reçus qu'un jeu donne à la prochaine visite, au plus (les plus récents). */
export const CADEAUX_EN_ATTENTE = { farm: 7, metal: 3 } as const;

/** Place du cadeau dans la semaine, de 1 à 7 (`numero` commence à 1). */
export const rangCadeau = (numero: number): number => ((numero - 1) % CADEAUX_JOUR.length) + 1;

export const cadeauNumero = (numero: number): CadeauJour => CADEAUX_JOUR[rangCadeau(numero) - 1]!;

/** Les numéros entre le dernier reçu et le dernier ouvert, du plus ancien au plus récent. */
export function cadeauxNonRecus(recu: number, ouvert: number, auPlus: number): number[] {
  const debut = Math.max(recu, ouvert - auPlus);
  return Array.from({ length: Math.max(0, ouvert - debut) }, (_, i) => debut + 1 + i);
}

export const TEXTES_CADEAU_JOUR = traduire({
  /** Nom accessible du paquet, en haut de la page des jeux. */
  aOuvrir: 'Cadeau du jour à ouvrir',
  titre: 'Cadeau du jour',
  attente: 'On défait le ruban…',
  /** Pas de réseau : rien n'est perdu. */
  panne: 'Le ruban résiste ! Vérifie ta connexion et réessaie.',
  reessayer: 'Réessayer',
  ok: 'OK',
  /** Popcorn Farm. */
  pieces: '{n} pièces',
  champignon: '+ 1 champignon',
  /** Popcorn Metal : {n} = secondes. */
  duree: 'pendant {n}\u00a0s',
  /** Popcorn Guard et Popcorn Tricycle. */
  popcorns: '{n} popcorns de plus',
  /** Popcorn Machine. */
  indices: '{n} {n|indice|indices} de plus',
  /** Popcorn Steam. */
  rouages: '{n} rouages en poche',
  /** Sous la semaine. */
  demain: 'Demain, il sera plus gros.',
  recommence: 'Demain, une nouvelle série commence.',
  semaine: 'Cadeau {n} sur {total}',
  /** Piquou, dans la ferme. {n} = pièces. */
  ferme: 'Ton cadeau du jour : {n} pièces !',
  fermeChampignon: 'Ton cadeau du jour : {n} pièces et un champignon exotique !',
  /** {nom} = nombre de champignons (2 au moins). */
  fermeChampignons: 'Tes cadeaux du jour : {n} pièces et {nom} champignons exotiques !',
});

export const NOMS_FUSILS: Readonly<Record<FusilCadeau, string>> = traduire({
  pois: 'Triple pois',
  couvercle: 'Couvercle volant',
  pioche: 'Pioches folles',
  givre: 'Souffle givré',
  bulbes: 'Oignons-bombes',
  guitare: 'Riff de guitare',
  canon: 'Canon de poche',
});

export const NOMS_SPECIAUX: Readonly<Record<SpecialCadeau, string>> = traduire({
  botte: 'Botte de foin',
  mais: 'Boule de maïs',
  arc: 'Champignon arc-en-ciel',
});
