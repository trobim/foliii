/**
 * Cultures des extensions (15 décembre 2026) : le potager (genre 'potager') et le verger (genre
 * 'verger'), deux bandes de terrain achetées comme le jardin des copains (extensions.ts).
 *
 * Règles pour un enfant :
 * - « Touche un petit pot ou une parcelle du potager pour planter une graine : carotte, salade ou
 *   pissenlit. Une graine coûte quelques pièces. Quand c'est prêt, touche-la pour récolter : 3
 *   légumes dans un pot, 4 dans une parcelle. Ta récolte va dans ton garde-manger. »
 * - « Plante un arbre dans le verger (50 pièces). Il grandit pendant une journée, puis il donne
 *   des fruits gratuits. »
 * - « Tu ne peux donner à un cochon d'Inde que ce qui est dans ton garde-manger. Le foin, lui,
 *   est gratuit et à volonté. »
 * Plantations payantes et garde-manger : règle de Fabio, 19 décembre 2026 (« planter coûte un
 * peu », « on ne donne que ce qu'on a en stock »). Avant : graines et arbres gratuits, un légume
 * par récolte, un panier de 20 par sorte. Rien ne pourrit jamais : une récolte prête attend le
 * joueur aussi longtemps qu'il faut (et attend aussi si le garde-manger est plein).
 *
 * Les plantes poussent en temps réel, même hors jeu et au-delà du plafond des soins
 * (SOINS.plafondHeures) : c'est plus gentil, et rien ne se dégrade. game-core calcule tout à
 * partir de l'heure de plantation et de l'heure passée en paramètre.
 *
 * Ce fichier n'importe aucune valeur (seulement un type de ./index) : index.ts le réexporte.
 */
import { traduire, traduireListe } from '@foliii/langues';
import { FUSEAU_JOUR } from './cadeauJour';
import type { NourritureId } from './index';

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
  /** Temps entre la graine et la récolte, en minutes de temps réel (pot ou parcelle). */
  pousseMinutes: number;
  /** Prix de la graine, en pièces, payé au moment de planter (pas de sachet à acheter avant). */
  prixGraine: number;
  /** Donné à un cochon d'Inde : satiété rendue (sur 100), comme les légumes du marché. */
  rassasie: number;
  /** Donné à un cochon d'Inde : bonheur en plus (sur 100), plus que les légumes du marché. */
  bonheur: number;
  /** Consigne visuelle (style « jouet en feutrine »). */
  visuel: string;
}

/**
 * Trois vrais légumes que les cochons d'Inde adorent. Plus il pousse longtemps, plus il fait
 * plaisir : la carotte pour une petite partie, le pissenlit avant de partir. Une récolte donne
 * CULTURES.recolteParPot légumes dans un petit pot, CULTURES.recolteParParcelle dans une parcelle
 * du potager. La graine coûte `prixGraine` : moins d'une pièce par légume pour la carotte et la
 * salade en pot, un peu plus pour le pissenlit (le plus apprécié).
 */
export const LEGUMES: readonly Legume[] = traduireListe([
  {
    id: 'carotte',
    nom: 'Carotte',
    emoji: '🥕',
    pousseMinutes: 30,
    prixGraine: 2,
    rassasie: 20,
    bonheur: 12,
    visuel: 'Carotte orange dodue en feutrine, fanes vert tendre en trois boucles.',
  },
  {
    id: 'salade',
    nom: 'Salade',
    emoji: '🥬',
    pousseMinutes: 60,
    prixGraine: 3,
    rassasie: 20,
    bonheur: 16,
    visuel: 'Salade ronde en feutrine, feuilles vert pomme ondulées autour d’un cœur clair.',
  },
  {
    id: 'pissenlit',
    nom: 'Pissenlit',
    emoji: '🌼',
    pousseMinutes: 120,
    prixGraine: 5,
    rassasie: 20,
    bonheur: 20,
    visuel: 'Touffe de feuilles dentelées en feutrine, fleur jaune vif en pompon au milieu.',
  },
]);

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
  /** Prix du jeune arbre, en pièces, payé une fois en le plantant. Ses fruits sont gratuits. */
  prix: number;
  emoji: string;
  visuel: string;
}

export const ARBRES: readonly Arbre[] = traduireListe([
  {
    id: 'pommier',
    nom: 'Pommier',
    fruit: 'pomme',
    prix: 50,
    emoji: '🌳',
    visuel: 'Petit arbre rond en feutrine, tronc miel, feuillage vert en boule, pommes rouges.',
  },
  {
    id: 'poirier',
    nom: 'Poirier',
    fruit: 'poire',
    prix: 50,
    emoji: '🌳',
    visuel: 'Petit arbre ovale en feutrine, tronc miel, feuillage vert sauge, poires jaunes.',
  },
  {
    id: 'cerisier',
    nom: 'Cerisier',
    fruit: 'cerise',
    prix: 50,
    emoji: '🌸',
    visuel: 'Petit arbre en feutrine, feuillage rose pâle et vert, cerises rouges par deux.',
  },
]);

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

export const FRUITS: readonly Fruit[] = traduireListe([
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
]);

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
 * Récoltes et garde-manger (le stock de nourriture)
 * ========================================================================== */

/** Ce qu'on récolte : un légume (pot ou potager) ou un fruit du verger. */
export type RecolteId = LegumeId | FruitId;

/**
 * Combien de légumes donne une récolte. Le petit pot (1 case, offert ou 20 pièces) donne 3 ; la
 * parcelle du potager (extension de 350 pièces) donne 4 : le potager reste un vrai bonus. Les
 * fruits ne changent pas : 1 par fruit cueilli (VERGER).
 */
export const CULTURES = {
  recolteParPot: 3,
  recolteParParcelle: 4,
} as const;

/**
 * Ce que range le garde-manger : les granulés (achetés en sac) et toutes les récoltes. Le foin
 * n'y est pas (gratuit, à volonté, décision de Fabio du 19 décembre 2026). Les champignons
 * exotiques gardent leur stock à recharge (CHAMPIGNONS) : la carte les montre, hors places.
 */
export type SorteStock = Extract<NourritureId, 'granules'> | RecolteId;

/** Les sortes du garde-manger, dans l'ordre de sa carte (granulés, légumes, fruits). */
export const SORTES_STOCK: readonly SorteStock[] = [
  'granules',
  'carotte',
  'salade',
  'pissenlit',
  'pomme',
  'poire',
  'cerise',
];

/**
 * Le garde-manger (règle pour un enfant : « Tout ce que tu récoltes ou achètes va dans ton
 * garde-manger. Il a un nombre de places : quand il est plein, mange un peu avant de récolter. »).
 * - `placesDepart` : places au total, toutes sortes confondues. Plus de places avec les achats
 *   d'effet `gardeManger` (ACHATS, marche.ts : 80, 120, 200, 300). La capacité d'une ferme est le plus
 *   grand `places` de ses achats `gardeManger`, sinon `placesDepart`.
 * - Une récolte entre en entier ou pas du tout : s'il manque de la place, elle reste prête sur
 *   son pot, sa parcelle ou son arbre (cueillir un arbre prend autant de fruits que la place le
 *   permet, comme avant). Rien n'est jamais retiré, même au-dessus de la capacité.
 * - `depart` : le stock d'une nouvelle partie (avec les pots POTS_OFFERTS).
 * - `cadeauMigration` : ajouté au stock d'un joueur qui avait déjà une ferme, une seule fois, sans
 *   dépasser la capacité (on garde tout ce qu'il avait).
 * - `sacGranules` : acheté depuis la carte du garde-manger, autant de fois qu'on veut, s'il y a la
 *   place pour tout le sac. Les deux dernières allures en offrent un par jour (`granulesParJour`,
 *   minuit à l'heure de `fuseau`).
 */
export const GARDE_MANGER = {
  placesDepart: 40,
  depart: { granules: 5, carotte: 3 } as Readonly<Partial<Record<SorteStock, number>>>,
  cadeauMigration: { granules: 5, carotte: 3 } as Readonly<Partial<Record<SorteStock, number>>>,
  sacGranules: { quantite: 10, prix: 5 },
  fuseau: FUSEAU_JOUR,
} as const;

/* ============================================================================
 * Textes des cultures et du garde-manger. Public 10-13 ans : courts, vivants, jamais de punition.
 * Messages : 70 caractères au plus. Libellés : 30 caractères au plus. Aucun émoji.
 * Modèles : {nom} = cochon d'Inde, {type} = légume, fruit, arbre ou « granulés » (en minuscules),
 * {n} = nombre, {max} = places du garde-manger, {duree} = « 25 min », « 3 h », « 1 h 30 min ».
 * Les clés `panier.*` gardent leur nom (messages de game-core) : le panier est devenu le
 * garde-manger le 19 décembre 2026.
 * ========================================================================== */

export const TEXTES_CULTURES = traduire({
  libelles: {
    /** Nom accessible d'une parcelle ({n} = 1 à 6). */
    parcelle: 'Parcelle {n} du potager',
    /** Nom accessible d'un petit pot ({n} = 1 à 6). */
    pot: 'Petit pot {n}',
    /** Nom accessible d'un emplacement d'arbre ({n} = 1 à 3). */
    arbre: 'Arbre {n} du verger',
    planter: 'Planter',
    recolter: 'Récolter',
    cueillir: 'Cueillir',
    /** Titre du menu des graines (pot ou parcelle vide). */
    choisirGraine: 'Quelle graine ?',
    /** Titre du menu des arbres (emplacement vide). */
    choisirArbre: 'Quel arbre ?',
    /** Menu des graines et des arbres : le prix, à côté d'une pièce dessinée ({n} = pièces). */
    prix: '{n}',
    /** Menu des graines : ce que donne la récolte ({n} = 3 dans un pot, 4 dans une parcelle). */
    donne: 'donne {n}',
    /** Barre au-dessus d'une plante, quand elle est prête. */
    pret: 'Prêt !',
    /** Le bouton du stock dans le menu du cochon d'Inde (clé `panier` gardée). */
    panier: 'Garde-manger',
    /** Menu du cochon d'Inde : donner une récolte ({type} = son nom). */
    donner: 'Donner : {type}',
  },
  /** Pot ou parcelle du potager. */
  potager: {
    plante: 'Une graine de {type} est en terre ! Prête dans {duree}.',
    /** {n} = 3 (pot) ou 4 (parcelle). Sans article ni pluriel : « +3 au garde-manger ». */
    recolte: 'Belle récolte : +{n} au garde-manger !',
    pasPret: 'Ça pousse encore ! Prêt dans {duree}.',
    dejaPlante: 'Ici, ça pousse déjà ! Choisis une place vide.',
    /** Pas assez de pièces pour la graine ({n} = pièces qui manquent). Rien n'est payé. */
    pasAssez: 'Encore {n} pièces pour cette graine. Confie un bébé !',
  },
  /** Arbre du verger. */
  verger: {
    plante: 'Un petit {type} est planté ! Adulte dans {duree}.',
    cueilli: 'Cueillette : +{n} au garde-manger. Miam !',
    jeune: 'Cet arbre est encore jeune. Adulte dans {duree}.',
    pasDeFruit: 'Pas encore de fruit. Le prochain arrive dans {duree}.',
    dejaPlante: 'Un arbre pousse déjà ici ! Choisis une place vide.',
    /** Pas assez de pièces pour le jeune arbre ({n} = pièces qui manquent). */
    pasAssez: 'Encore {n} pièces pour ce petit arbre.',
  },
  /** La serre à champignons (SERRE). */
  serre: {
    cueilli: 'Champignons exotiques : +{n} ! Ça sent bon la forêt.',
    pousse: 'Ça pousse doucement ! Prochain champignon dans {duree}.',
  },
  /** Le stock (garde-manger) et les repas. */
  panier: {
    /** Récolte, cueillette ou sac refusé faute de place : rien ne se perd, la plante attend. */
    plein: 'Ton garde-manger déborde ! Fais goûter tes cochons d’Inde.',
    /** Légume à 0 : on ne donne rien, on dit où en trouver. */
    vide: 'Plus de {type} ! Plante-en dans un pot.',
    /** Fruit à 0. */
    videFruit: 'Plus de {type} ! Cueille-en au verger.',
    /** Granulés à 0. */
    videGranules: 'Plus de {type} ! Achètes-en au garde-manger.',
    mange: '{nom} croque sa récolte maison. Quel régal !',
  },
  /** La carte du garde-manger. */
  gardeManger: {
    titre: 'Garde-manger',
    /** Ex. « 26 / 40 places ». */
    places: '{n} / {max} places',
    /** Ligne des champignons exotiques (stock à part, hors places). */
    champignons: 'Champignons',
    /** La ligne du sac à acheter ({n} = 10) ; le prix est sur le bouton. */
    sac: '{n} granulés',
    /** À la place du prix : le premier sac du jour est offert (deux dernières allures). */
    gratuit: 'Offert',
    fermer: 'Fermer',
    /** Sac acheté ({n} = 10). */
    achete: 'Et hop, +{n} granulés au garde-manger !',
    /** Pas assez de pièces pour un sac ({n} = pièces qui manquent). */
    pasAssez: 'Encore {n} pièces',
    /** Pas la place pour tout le sac ({n} = places libres). Rien n'est payé. */
    pasDePlace: 'Plus que {n} places : fais goûter tes cochons d’Inde !',
  },
  /** Parcelle, pot, arbre ou graine qui n'existe pas (extension ou pot pas achetés). */
  rienIci: 'Rien à faire ici pour l’instant.',
});
