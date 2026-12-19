/**
 * Cultures des extensions (15 décembre 2026) : le potager (genre 'potager') et le verger (genre
 * 'verger'), deux bandes de terrain achetées comme le jardin des copains (extensions.ts).
 *
 * Règles pour un enfant :
 * - « Touche une parcelle du potager pour planter une graine : carotte, salade ou pissenlit.
 *   Quand c'est prêt, touche-la pour récolter. Ta récolte va dans ton panier. »
 * - « Plante un arbre dans le verger. Il grandit pendant une journée, puis il donne des fruits. »
 * - « Donne une récolte à un cochon d'Inde : il est rassasié et tout content. »
 * Les graines et les arbres sont gratuits. Rien ne pourrit jamais : une récolte prête attend
 * le joueur aussi longtemps qu'il faut.
 *
 * Les plantes poussent en temps réel, même hors jeu et au-delà du plafond des soins
 * (SOINS.plafondHeures) : c'est plus gentil, et rien ne se dégrade. game-core calcule tout à
 * partir de l'heure de plantation et de l'heure passée en paramètre.
 *
 * Ce fichier n'importe aucune valeur : index.ts le réexporte.
 */

/* ============================================================================
 * Emplacements dans la bande
 * ========================================================================== */

/**
 * Une case réservée dans une bande d'extension, en coordonnées de bande :
 * - `travers` : 0 = la rangée collée à la ferme de la cabane, EXTENSIONS.largeur − 1 = la rangée
 *   contre la clôture ;
 * - `long` : 0 = la première case du côté de la ferme de la cabane (le plus petit i pour une
 *   bande au fond ou devant, le plus petit j pour une bande à gauche ou à droite), puis vers les
 *   grands i ou j. Les coins (cases devant les bandes voisines) ne sont jamais utilisés.
 * Ces cases sont des murs (ni objet posé, ni passage) ; game-core les calcule pour chaque ferme
 * (`casesCultures`). Elles restent sur les rangées 1 et 2 : les rangées 0 et 3 restent libres,
 * aucun coin de la bande n'est jamais fermé.
 */
export interface EmplacementBande {
  travers: number;
  long: number;
}

/**
 * Les 6 parcelles du potager (1 × 1 chacune), en bloc 2 × 3 au début de la bande. Le nid du
 * potager (2 × 2) se pose au milieu de la bande, juste à côté ; les rangées 0 et 3 restent un
 * passage. L'ordre est celui des parcelles dans la sauvegarde (`ferme.potager[n]`).
 */
export const PARCELLES_POTAGER: readonly EmplacementBande[] = [
  { travers: 1, long: 0 },
  { travers: 1, long: 1 },
  { travers: 1, long: 2 },
  { travers: 2, long: 0 },
  { travers: 2, long: 1 },
  { travers: 2, long: 2 },
];

/**
 * Les 3 arbres du verger, chacun dans un grand pot déplaçable de 2 × 2 cases (ARBRES_POTS de
 * placement.ts, 19 décembre 2026). Ici, le repère du coin de chaque pot quand le verger s'achète :
 * en rang au début de la bande, sur les rangées 1 et 2 (les rangées 0 et 3 restent un passage) ;
 * le nid du verger se pose ensuite au plus près du milieu de la bande. Le joueur les déplace
 * ensuite où il veut. L'ordre est celui des arbres dans la sauvegarde (`ferme.verger[n]`).
 */
export const EMPLACEMENTS_VERGER: readonly EmplacementBande[] = [
  { travers: 1, long: 0 },
  { travers: 1, long: 2 },
  { travers: 1, long: 4 },
];

/* ============================================================================
 * Potager
 * ========================================================================== */

export type LegumeId = 'carotte' | 'salade' | 'pissenlit';

export interface Legume {
  id: LegumeId;
  /** Nom court (30 caractères au plus), au singulier. */
  nom: string;
  /** Icône du panier et du menu (jamais dans un texte). */
  emoji: string;
  /** Temps entre la graine et la récolte, en minutes de temps réel. */
  pousseMinutes: number;
  /** Donné à un cochon d'Inde : satiété rendue (sur 100), comme les légumes du marché. */
  rassasie: number;
  /** Donné à un cochon d'Inde : bonheur en plus (sur 100), plus que les légumes du marché. */
  bonheur: number;
  /** Consigne visuelle (style « jouet en feutrine »). */
  visuel: string;
}

/**
 * Trois vrais légumes que les cochons d'Inde adorent. Plus il pousse longtemps, plus il fait
 * plaisir : la carotte pour une petite partie, le pissenlit avant de partir. Chaque récolte
 * donne 1 légume. Les graines sont gratuites.
 */
export const LEGUMES: readonly Legume[] = [
  {
    id: 'carotte',
    nom: 'Carotte',
    emoji: '🥕',
    pousseMinutes: 30,
    rassasie: 20,
    bonheur: 12,
    visuel: 'Carotte orange dodue en feutrine, fanes vert tendre en trois boucles.',
  },
  {
    id: 'salade',
    nom: 'Salade',
    emoji: '🥬',
    pousseMinutes: 60,
    rassasie: 20,
    bonheur: 16,
    visuel: 'Salade ronde en feutrine, feuilles vert pomme ondulées autour d’un cœur clair.',
  },
  {
    id: 'pissenlit',
    nom: 'Pissenlit',
    emoji: '🌼',
    pousseMinutes: 120,
    rassasie: 20,
    bonheur: 20,
    visuel: 'Touffe de feuilles dentelées en feutrine, fleur jaune vif en pompon au milieu.',
  },
];

/** Étape visible d'une parcelle plantée (la scène montre un modèle par étape). */
export type EtapePotager = 'graine' | 'pousse' | 'moitie' | 'pret';

/**
 * Les étapes d'une parcelle : on passe à `etape` quand la part du temps de pousse écoulée
 * atteint `des` (0 à 1). `pret` : on peut récolter.
 */
export const ETAPES_POTAGER: readonly { etape: EtapePotager; des: number }[] = [
  { etape: 'graine', des: 0 },
  { etape: 'pousse', des: 0.25 },
  { etape: 'moitie', des: 0.5 },
  { etape: 'pret', des: 1 },
];

/* ============================================================================
 * Verger
 * ========================================================================== */

export type ArbreId = 'pommier' | 'poirier' | 'cerisier';
export type FruitId = 'pomme' | 'poire' | 'cerise';

export interface Arbre {
  id: ArbreId;
  /** Nom court (30 caractères au plus). */
  nom: string;
  /** Le fruit qu'il donne. */
  fruit: FruitId;
  emoji: string;
  visuel: string;
}

export const ARBRES: readonly Arbre[] = [
  {
    id: 'pommier',
    nom: 'Pommier',
    fruit: 'pomme',
    emoji: '🌳',
    visuel: 'Petit arbre rond en feutrine, tronc miel, feuillage vert en boule, pommes rouges.',
  },
  {
    id: 'poirier',
    nom: 'Poirier',
    fruit: 'poire',
    emoji: '🌳',
    visuel: 'Petit arbre ovale en feutrine, tronc miel, feuillage vert sauge, poires jaunes.',
  },
  {
    id: 'cerisier',
    nom: 'Cerisier',
    fruit: 'cerise',
    emoji: '🌸',
    visuel: 'Petit arbre en feutrine, feuillage rose pâle et vert, cerises rouges par deux.',
  },
];

export interface Fruit {
  id: FruitId;
  nom: string;
  emoji: string;
  /** Donné à un cochon d'Inde : satiété rendue (sur 100). */
  rassasie: number;
  /** Bonheur en plus (sur 100) : une friandise, presque comme le champignon exotique. */
  bonheur: number;
  visuel: string;
}

export const FRUITS: readonly Fruit[] = [
  {
    id: 'pomme',
    nom: 'Pomme',
    emoji: '🍎',
    rassasie: 10,
    bonheur: 30,
    visuel: 'Pomme rouge ronde en feutrine, petite feuille verte sur la queue.',
  },
  {
    id: 'poire',
    nom: 'Poire',
    emoji: '🍐',
    rassasie: 10,
    bonheur: 30,
    visuel: 'Poire jaune dodue en feutrine, joue rosée, queue brune.',
  },
  {
    id: 'cerise',
    nom: 'Cerise',
    emoji: '🍒',
    rassasie: 10,
    bonheur: 30,
    visuel: 'Deux cerises rouges brillantes en feutrine, reliées par une queue verte.',
  },
];

/**
 * Le verger : un arbre planté grandit pendant `croissanceHeures` (temps réel), puis il donne un
 * fruit toutes les `fruitToutesLesHeures`, jusqu'à `fruitsMaxParArbre` fruits qui attendent sur
 * l'arbre (ensuite il attend qu'on cueille, sans rien perdre de ce qui pend déjà).
 */
export const VERGER = {
  croissanceHeures: 24,
  fruitToutesLesHeures: 4,
  fruitsMaxParArbre: 3,
} as const;

/** Étape visible d'un arbre planté. */
export type EtapeArbre = 'pousse' | 'jeuneArbre' | 'adulte';

/** Les étapes d'un arbre, comme ETAPES_POTAGER (part de `croissanceHeures` écoulée). */
export const ETAPES_ARBRE: readonly { etape: EtapeArbre; des: number }[] = [
  { etape: 'pousse', des: 0 },
  { etape: 'jeuneArbre', des: 0.5 },
  { etape: 'adulte', des: 1 },
];

/* ============================================================================
 * Panier (récoltes en stock)
 * ========================================================================== */

/** Ce qu'on récolte : un légume du potager ou un fruit du verger. */
export type RecolteId = LegumeId | FruitId;

/** Le panier : un stock par sorte de récolte, `stockMax` au plus (récolte refusée gentiment). */
export const CULTURES = {
  stockMax: 20,
} as const;

/* ============================================================================
 * Textes des cultures. Public 10-13 ans : courts, vivants, jamais de punition.
 * Messages : 70 caractères au plus. Libellés : 30 caractères au plus. Aucun émoji.
 * Modèles : {nom} = cochon d'Inde, {type} = légume, fruit ou arbre (en minuscules),
 * {n} = nombre, {duree} = « 25 min », « 3 h », « 1 h 30 min ».
 * ========================================================================== */

export const TEXTES_CULTURES = {
  libelles: {
    /** Nom accessible d'une parcelle ({n} = 1 à 6). */
    parcelle: 'Parcelle {n} du potager',
    /** Nom accessible d'un emplacement d'arbre ({n} = 1 à 3). */
    arbre: 'Arbre {n} du verger',
    planter: 'Planter',
    recolter: 'Récolter',
    cueillir: 'Cueillir',
    /** Titre du menu des graines (parcelle vide). */
    choisirGraine: 'Quelle graine ?',
    /** Titre du menu des arbres (emplacement vide). */
    choisirArbre: 'Quel arbre ?',
    /** Barre au-dessus d'une plante, quand elle est prête. */
    pret: 'Prêt !',
    /** Le panier des récoltes. */
    panier: 'Mon panier',
    /** Menu du cochon d'Inde : donner une récolte ({type} = son nom). */
    donner: 'Donner : {type}',
  },
  /** Parcelle du potager. */
  potager: {
    plante: 'Une graine de {type} est en terre ! Prête dans {duree}.',
    /** Sans article : carotte et salade sont féminines, pissenlit masculin. */
    recolte: 'Belle récolte : {type} ! Direction ton panier.',
    pasPret: 'Ça pousse encore ! Prêt dans {duree}.',
    dejaPlante: 'Ici, ça pousse déjà ! Choisis une parcelle vide.',
  },
  /** Arbre du verger. */
  verger: {
    plante: 'Un petit {type} est planté ! Adulte dans {duree}.',
    cueilli: 'Cueillette : {n} de plus dans ton panier. Miam !',
    jeune: 'Cet arbre est encore jeune. Adulte dans {duree}.',
    pasDeFruit: 'Pas encore de fruit. Le prochain arrive dans {duree}.',
    dejaPlante: 'Un arbre pousse déjà ici ! Choisis une place vide.',
  },
  /** Panier et repas. */
  panier: {
    plein: 'Ton panier de {type} est plein ! Fais goûter tes cochons d’Inde.',
    vide: 'Plus de {type} dans ton panier. Il faut en récolter !',
    mange: '{nom} croque sa récolte maison. Quel régal !',
  },
  /** Parcelle, arbre ou graine qui n'existe pas (extension pas achetée). */
  rienIci: 'Rien à faire ici pour l’instant.',
} as const;
