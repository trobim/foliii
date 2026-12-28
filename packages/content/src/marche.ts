/**
 * J3 : le marché du village (contrat du 12 décembre 2026).
 * Toutes les données chiffrées et tous les textes du marché, des achats, des niveaux,
 * des envies et des quêtes « premiers pas » de Piquou. Aucun chiffre de jeu ailleurs.
 *
 * Règles pour un enfant :
 * - « Des villageois viennent à la barrière avec une commande. Confie-leur un cochon d'Inde :
 *   tu gagnes des pièces, encore plus si tu remplis la commande. »
 * - « Avec tes pièces, achète une mangeoire, un abreuvoir, un terrain plus grand. »
 *   (19 décembre 2026 : la cabane ne grandit plus, on lui colle des pièces, voir maison.ts.)
 * - « Chaque bonne action donne de l'XP. Assez d'XP, et tu passes au niveau suivant. »
 * - « De temps en temps, un cochon d'Inde a envie d'une nourriture. Si tu en as dans ton
 *   garde-manger, donne-la-lui vite ! »
 * - « Piquou te donne une petite quête à la fois. Finie ? Touche Piquou pour ta récompense. »
 *
 * Équilibrage vérifié par `node tools/simulateur/marche.ts` (voir docs/game-design.md, section 8.1).
 *
 * Ce fichier n'importe que des types de ./index (pas de valeur) : index.ts le réexporte,
 * et un import de valeur créerait une boucle d'import.
 */
import { traduire, traduireListe } from '@foliii/langues';
import type { MondeId, NourritureId, RareteId, SorteStock, TypeId } from './index';

/* ============================================================================
 * Villageois
 * ========================================================================== */

export type VillageoisId = 'mamie-rose' | 'ines' | 'tao' | 'marius';

export interface VisuelVillageois {
  /** Teinte de la peau (hex). */
  peau: string;
  cheveux: { couleur: string; forme: string };
  vetements: { haut: string; bas: string; detail: string };
  accessoire: string;
  /**
   * Consigne courte pour les formes en code (feutrine) puis le rendu Gemini et Meshy :
   * tête ronde, corps en pilule, look « jouet en feutrine » (skill style-foliii).
   */
  description: string;
}

export interface Villageois {
  id: VillageoisId;
  /** Prénom original affiché (« Confier Biscotte à Mamie Rose ? »). */
  prenom: string;
  /** Qui c'est, en quelques mots (fiche, accessibilité). */
  role: string;
  /** Phrase quand on touche le villageois, avant sa commande (70 caractères au plus). */
  accueil: string;
  /**
   * Départ joyeux du cochon d'Inde confié (70 caractères au plus). {nom} = le cochon.
   * Jamais triste : on dit où il va vivre.
   */
  depart: string;
  visuel: VisuelVillageois;
}

/**
 * 4 villageois récurrents, 100 % originaux, variés comme de vraies personnes (idée 9 du fils
 * de Fabio : « tout le monde ») : une mamie jardinière, une fille, un garçon, un homme.
 */
export const VILLAGEOIS: readonly Villageois[] = traduireListe([
  {
    id: 'mamie-rose',
    prenom: 'Mamie Rose',
    role: 'Jardinière du village',
    accueil: 'Bonjour toi ! Mes salades se sentent un peu seules.',
    depart: '{nom} part vivre chez Mamie Rose. Elle a un grand jardin !',
    visuel: {
      peau: '#f1c6a8',
      cheveux: { couleur: '#ece6dc', forme: 'chignon rond tout blanc sur le dessus de la tête' },
      vetements: { haut: '#8ab933', bas: '#7a5c8e', detail: 'tablier vert à grande poche' },
      accessoire: 'chapeau de paille à fleur rose et petit arrosoir bleu ciel',
      description:
        'Mamie ronde en feutrine, joues roses, chignon blanc, tablier vert, chapeau de paille, arrosoir bleu.',
    },
  },
  {
    id: 'ines',
    prenom: 'Inès',
    role: 'Fille du village, 10 ans, fan de dessin',
    accueil: 'Salut ! J’ai préparé un coussin tout doux, regarde !',
    depart: '{nom} part vivre chez Inès. Elle va faire son portrait !',
    visuel: {
      peau: '#6b4430',
      cheveux: { couleur: '#2a1d17', forme: 'deux couettes bouclées toutes rondes' },
      vetements: {
        haut: '#f6c445',
        bas: '#7fb6f5',
        detail: 'salopette bleu ciel sur t-shirt jaune',
      },
      accessoire: 'carnet à dessin et crayon orange glissé derrière l’oreille',
      description:
        'Fille ronde en feutrine, peau brun foncé, deux couettes bouclées, salopette bleue, carnet à dessin.',
    },
  },
  {
    id: 'tao',
    prenom: 'Tao',
    role: 'Garçon du village, collectionneur de tout',
    accueil: 'Coucou ! J’ai des billes, des cailloux… il me manque un ami à poils !',
    depart: '{nom} part vivre chez Tao. Il lui a construit un château !',
    visuel: {
      peau: '#e0b48a',
      cheveux: { couleur: '#1f1a1a', forme: 'cheveux courts en épis, une mèche qui rebique' },
      vetements: { haut: '#d35b45', bas: '#4a5a7a', detail: 'sweat terracotta à capuche' },
      accessoire: 'grosse loupe ronde et sacoche à badges',
      description:
        'Garçon rond en feutrine, peau beige doré, cheveux noirs en épis, sweat terracotta, grosse loupe.',
    },
  },
  {
    id: 'marius',
    prenom: 'Marius',
    role: 'Boulanger du village',
    accueil: 'Bonjour ! J’ai senti l’odeur du foin frais depuis ma boulangerie.',
    depart: '{nom} part chez Marius. Fanes de carottes à volonté !',
    visuel: {
      peau: '#9a6440',
      cheveux: { couleur: '#2e211b', forme: 'cheveux courts frisés et petite barbe ronde' },
      vetements: {
        haut: '#faf5ee',
        bas: '#d19c60',
        detail: 'tablier crème avec trace de farine',
      },
      accessoire: 'baguette sous le bras et foulard rouge au cou',
      description:
        'Homme rond en feutrine, peau brune, barbe courte, tablier crème fariné, baguette sous le bras.',
    },
  },
]);

/* ============================================================================
 * Marché : arrivées, commandes et prix
 * ========================================================================== */

/**
 * Types de commande (bulle dessinée au-dessus du villageois) :
 * - `type` : une race déjà dans le carnet, née à la ferme (`source: 'naissance'`) ;
 * - `bebe` : un cochon d'Inde pas encore adulte ;
 * - `tresContent` : un cochon d'Inde très content (≥ REPRODUCTION.tresContent.seuil) ;
 * - `rarete` : un cochon d'Inde de rareté `MARCHE.rareteMinCommande` ou plus.
 */
export type TypeCommande = 'type' | 'bebe' | 'tresContent' | 'rarete';

/** Icône dessinée de la bulle de commande (pas de texte en 3D, pas de smiley). */
export type IconeCommande = 'race' | 'biberon' | 'coeur' | 'etoile';

export const MARCHE = {
  /** Un villageois arrive toutes les 2 à 3 min (tirage uniforme avec la graine du marché). */
  arriveeMinutes: { min: 2, max: 3 },
  /** Au plus 3 villageois attendent à la barrière, en jeu comme au retour d'une absence. */
  maxQuiAttendent: 3,
  /** Pas servi au bout de 8 min : il repart en disant « À demain ! », sans aucune pénalité. */
  attenteMinutes: 8,
  /** Prix de base (en pièces) par rareté. Un cochon d'Inde peut toujours être confié à ce prix. */
  prix: {
    commun: 10,
    'peu-commun': 25,
    rare: 60,
    epique: 120,
    legendaire: 300,
  } satisfies Record<RareteId, number>,
  /** Bonus en % si le cochon d'Inde remplit la commande. */
  bonusCommandePourcent: 50,
  /**
   * Bonus en % si le cochon d'Inde est très content (≥ REPRODUCTION.tresContent.seuil),
   * cumulé (multiplié) avec le bonus de commande. Prix final arrondi à l'entier le plus proche.
   */
  bonusTresContentPourcent: 20,
  /**
   * Poids du tirage du type de commande. Si la commande tirée n'a pas de sens (« type » sans
   * race née à la ferme dans le carnet), on retire parmi les autres types.
   * Réglés au simulateur : environ 2 commandes sur 3 faisables avec la ferme du moment.
   */
  poidsCommandes: {
    type: 25,
    bebe: 50,
    tresContent: 15,
    rarete: 10,
  } satisfies Record<TypeCommande, number>,
  /** Rareté minimum d'une commande « rareté ». */
  rareteMinCommande: 'peu-commun' as RareteId,
  /** Icône de la bulle de commande pour chaque type. */
  icones: {
    type: 'race',
    bebe: 'biberon',
    tresContent: 'coeur',
    rarete: 'etoile',
  } satisfies Record<TypeCommande, IconeCommande>,
  /**
   * Les villageois qui attendent sont tous différents : le suivant est tiré parmi ceux qui ne
   * sont pas déjà à la barrière.
   */
  villageoisDifferents: true,
  /**
   * Jamais confiés à un villageois : les héros (Popcorn et Chocolat, plus tard Mimou et Poupi).
   * Aussi jamais : un cochon d'Inde gardé (cœur cadenas) ou en sieste au nid.
   */
  jamaisConfies: ['popcorn', 'chocolat', 'mimou', 'poupi'] as readonly TypeId[],
} as const;

/**
 * Après le niveau 50, les commandes sont plus exigeantes (moins de bébés, plus de races précises,
 * et la commande « rareté » veut du rare), mais bien remplies elles paient double. Un cochon d'Inde
 * hors commande se confie toujours au prix habituel : jamais de punition.
 */
export const MARCHE_EXIGEANT = {
  /** Premier niveau concerné. */
  niveau: 51,
  bonusCommandePourcent: 100,
  poidsCommandes: {
    type: 35,
    bebe: 30,
    tresContent: 20,
    rarete: 15,
  } satisfies Record<TypeCommande, number>,
  rareteMinCommande: 'rare' as RareteId,
} as const;

/* ============================================================================
 * Achats (en touchant leur emplacement dans la scène, ou la cabane)
 * ========================================================================== */

export type AchatId =
  | 'mangeoire'
  | 'abreuvoir'
  | 'cabane'
  | 'cachetteMaison'
  | 'cachetteFoin'
  | 'jouets'
  | 'tunnel'
  | 'solDoux'
  | 'aireJeu'
  // Les grands objets (25 décembre 2026) : fontaine, grande roue, serre à champignons.
  | 'fontaine'
  | 'grandeRoue'
  | 'serre'
  | 'enclos'
  | 'cabaneEtage'
  | 'potager'
  | 'cabaneManoir'
  | 'verger'
  // Plantations payantes (19 décembre 2026) : les petits pots 3 à 6, puis le garde-manger agrandi.
  | 'pot3'
  | 'pot4'
  | 'pot5'
  | 'pot6'
  | 'gardeManger2'
  | 'gardeManger3'
  // Améliorations par niveau (28 décembre 2026).
  | 'gardeManger4'
  | 'gardeManger5'
  | 'abreuvoir3'
  | 'abreuvoir4'
  | 'abreuvoir5'
  | 'mangeoire3'
  | 'mangeoire4'
  | 'mangeoire5';

/**
 * Les constructions (J6, choix de Fabio sur les rendus Gemini du 12 décembre 2026) : on les achète
 * dans « + » → Construire, puis on les pose où on veut sur la grille. Chacune donne du confort, sauf
 * la serre, qui fait pousser des champignons exotiques. Les trois dernières (rendus OBJET-17, 20 et
 * 23 choisis par Fabio, 25 décembre 2026) donnent un but aux pièces après le niveau 16.
 */
export const CONSTRUCTIONS = [
  'cachetteMaison',
  'cachetteFoin',
  'jouets',
  'tunnel',
  'solDoux',
  'aireJeu',
  'fontaine',
  'grandeRoue',
  'serre',
] as const satisfies readonly AchatId[];
export type ConstructionId = (typeof CONSTRUCTIONS)[number];

/**
 * Les petits pots qu'on achète (19 décembre 2026), un par un dans l'ordre (chacun requiert le
 * précédent) : « + » → Construire, comme les constructions, puis on les pose où on veut. Chaque
 * achat fait apparaître l'objet déplaçable de même id (OBJETS_DEPLACABLES, placement.ts). Les
 * pots `pot1` et `pot2` sont offerts dès le départ (POTS_OFFERTS).
 */
export const POTS_ACHETABLES = [
  'pot3',
  'pot4',
  'pot5',
  'pot6',
] as const satisfies readonly AchatId[];

/**
 * Les agrandissements du garde-manger, dans l'ordre (le 2e requiert le 1er). On les achète depuis
 * la carte du garde-manger (`ou: 'gardeManger'`). Ils n'ajoutent pas d'objet : le même
 * garde-manger range plus et change d'allure.
 */
export const AGRANDISSEMENTS_GARDE_MANGER = [
  'gardeManger2',
  'gardeManger3',
  'gardeManger4',
  'gardeManger5',
] as const satisfies readonly AchatId[];

/**
 * Les améliorations de l'abreuvoir et de la mangeoire (28 décembre 2026), dans l'ordre, chacune
 * requiert la précédente et la première requiert l'objet. On les achète en touchant l'objet
 * (`ou: 'amelioration'`). Elles n'ajoutent pas d'objet : le même change d'allure et donne un bonus,
 * tant qu'il est posé dans la ferme. Vendre l'objet vend aussi ses améliorations.
 */
export const AMELIORATIONS = {
  abreuvoir: ['abreuvoir3', 'abreuvoir4', 'abreuvoir5'],
  mangeoire: ['mangeoire3', 'mangeoire4', 'mangeoire5'],
} as const satisfies Partial<Record<AchatId, readonly AchatId[]>>;
/** Un objet qui s'améliore en le touchant. */
export type AmeliorableId = keyof typeof AMELIORATIONS;

/**
 * Le confort de la ferme (J6) : somme des points des constructions achetées, au plus `max`.
 * Le bonheur de chaque cochon d'Inde ne descend plus sous SOINS.plancher + confort (40 → 85) ;
 * s'il est plus bas (achat récent, nouveau-né), il remonte de `remonteeParHeure` jusque-là.
 * Avec mangeoire, abreuvoir et tout le confort, la bande reste « très contente » (85).
 */
export const CONFORT = {
  max: 45,
  remonteeParHeure: 30,
} as const;

/** Besoin d'un cochon d'Inde, comme dans game-core (`satiete`, `hydratation`). */
export type BesoinAuto = 'satiete' | 'hydratation';

export type EffetAchat =
  | {
      /** Le besoin de tous les cochons d'Inde reste haut tout seul. */
      genre: 'besoinAuto';
      besoin: BesoinAuto;
      /** La valeur ne descend plus sous ce niveau (sur 100). */
      maintenu: number;
      /** Si elle est en dessous (achat, nouveau-né), elle remonte de tant par heure jusqu'à `maintenu`. */
      remonteeParHeure: number;
    }
  | {
      /** La cabane accueille plus de cochons d'Inde. */
      genre: 'places';
      placesEnPlus: number;
      /**
       * Extensions : nids en plus (chaque extension en donne un : le jardin des copains, le
       * potager et le verger ; plusieurs duos font des bébés en même temps). Chacun est un objet
       * déplaçable de NIDS, posé dans la bande achetée.
       */
      nidsEnPlus?: number;
    }
  | {
      /**
       * J6 : une construction rend la ferme plus douillette. Le confort de la ferme (somme des
       * points, CONFORT.max au plus) relève le plancher du bonheur de tous les cochons d'Inde.
       */
      genre: 'confort';
      points: number;
    }
  | {
      /** La serre : des champignons exotiques y poussent tout seuls (SERRE). */
      genre: 'serre';
    }
  | {
      /** Un petit pot de plus (objet déplaçable de même id, une plante à la fois). */
      genre: 'pot';
    }
  | {
      /** Le garde-manger range plus : `places` au total (remplace la capacité d'avant). */
      genre: 'gardeManger';
      places: number;
      /** Le premier sac de granulés de chaque jour est offert, de cette taille. */
      granulesParJour?: number;
    }
  | {
      /** Les légumes plantés ensuite poussent plus vite, en % de temps en moins (abreuvoir). */
      genre: 'pousseRapide';
      pourcent: number;
    }
  | {
      /** Les bébés nés ensuite sont grands en `minutes` au lieu de REPRODUCTION.adulteMinutes. */
      genre: 'croissanceRapide';
      minutes: number;
    }
  | {
      /** Pas encore construit en J3 : emplacement « Bientôt ». */
      genre: 'bientot';
      jalon: string;
    };

export interface Achat {
  id: AchatId;
  /** Nom court (30 caractères au plus). */
  nom: string;
  /** Prix en pièces (0 pour un achat « bientôt », jamais achetable). */
  prix: number;
  /** Niveau du joueur qui le débloque. */
  niveau: number;
  /**
   * Où on l'achète : son emplacement dans la scène, le menu de la cabane, « + » → Construire
   * (J6 : les constructions, et les petits pots), un panneau sur un côté de la ferme (extensions,
   * voir extensions.ts), la carte du garde-manger (ses agrandissements), ou celle de l'objet qu'on
   * améliore (AMELIORATIONS).
   */
  ou: 'emplacement' | 'cabane' | 'construire' | 'extension' | 'gardeManger' | 'amelioration';
  /** Pitch de la carte d'achat (70 caractères au plus). */
  pitch: string;
  /** Message après l'achat (70 caractères au plus). */
  achete: string;
  effet: EffetAchat;
  /**
   * Achat qu'il faut avoir avant (sinon refus `achats.requiert`). Ex. le terrain géant demande le
   * terrain encore plus grand. Absent : rien à avoir avant.
   */
  requiert?: AchatId;
  /** Consigne visuelle (formes en code feutrine, puis rendu Gemini et Meshy). */
  visuel: { couleurs: readonly string[]; description: string };
}

/** Dans l'ordre des niveaux. Un seul exemplaire de chaque achat. */
export const ACHATS: readonly Achat[] = traduireListe([
  {
    id: 'mangeoire',
    nom: 'Mangeoire',
    prix: 60,
    niveau: 1,
    ou: 'emplacement',
    pitch: 'Plus besoin de donner le foin un par un !',
    achete: 'Mangeoire installée ! Du foin à volonté pour tous',
    effet: { genre: 'besoinAuto', besoin: 'satiete', maintenu: 85, remonteeParHeure: 120 },
    visuel: {
      couleurs: ['#d19c60', '#9dc44d', '#e27a24'],
      description:
        'Mangeoire ronde en bois clair, pleine de foin vert tendre, petites carottes qui dépassent.',
    },
  },
  /*
   * Petits pots (19 décembre 2026) : 2 offerts au départ (POTS_OFFERTS), 4 à acheter un par un
   * dès le niveau 1, à petit prix (un sac de granulés en vaut 5).
   */
  {
    id: 'pot3',
    nom: 'Petit pot 3',
    prix: 20,
    niveau: 1,
    ou: 'construire',
    pitch: 'Un 3e petit pot : encore plus de légumes !',
    achete: 'Un pot de plus ! Touche-le pour planter une graine',
    effet: { genre: 'pot' },
    visuel: {
      couleurs: ['#d9774b', '#b85c38', '#8a5a3c', '#9dc44d'],
      description:
        'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune, une case.',
    },
  },
  {
    id: 'pot4',
    nom: 'Petit pot 4',
    prix: 20,
    niveau: 1,
    ou: 'construire',
    pitch: 'Un 4e petit pot pour ton jardin de poche.',
    achete: 'Un pot de plus ! Touche-le pour planter une graine',
    effet: { genre: 'pot' },
    requiert: 'pot3',
    visuel: {
      couleurs: ['#d9774b', '#b85c38', '#8a5a3c', '#9dc44d'],
      description:
        'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune, une case.',
    },
  },
  {
    id: 'pot5',
    nom: 'Petit pot 5',
    prix: 20,
    niveau: 1,
    ou: 'construire',
    pitch: 'Un 5e petit pot : ta récolte grandit !',
    achete: 'Un pot de plus ! Touche-le pour planter une graine',
    effet: { genre: 'pot' },
    requiert: 'pot4',
    visuel: {
      couleurs: ['#d9774b', '#b85c38', '#8a5a3c', '#9dc44d'],
      description:
        'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune, une case.',
    },
  },
  {
    id: 'pot6',
    nom: 'Petit pot 6',
    prix: 20,
    niveau: 1,
    ou: 'construire',
    pitch: 'Le 6e petit pot : le plus grand des jardins de poche !',
    achete: 'Un pot de plus ! Touche-le pour planter une graine',
    effet: { genre: 'pot' },
    requiert: 'pot5',
    visuel: {
      couleurs: ['#d9774b', '#b85c38', '#8a5a3c', '#9dc44d'],
      description:
        'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune, une case.',
    },
  },
  {
    id: 'abreuvoir',
    nom: 'Abreuvoir',
    prix: 60,
    niveau: 2,
    ou: 'emplacement',
    pitch: 'De l’eau fraîche pour tout le monde, tout le temps.',
    achete: 'Abreuvoir installé ! Le bar à eau ne ferme plus jamais',
    effet: { genre: 'besoinAuto', besoin: 'hydratation', maintenu: 85, remonteeParHeure: 120 },
    visuel: {
      couleurs: ['#7fb6f5', '#d19c60', '#faf5ee'],
      description:
        'Petite bouteille d’eau bleu ciel retournée sur un socle en bois rond, bol en dessous.',
    },
  },
  {
    id: 'cabane',
    nom: 'Agrandir le terrain',
    prix: 150,
    niveau: 3,
    ou: 'cabane',
    pitch: 'La ferme grandit tout autour : 4 places, et ta maison s’étale !',
    achete: 'Terrain agrandi ! De l’herbe neuve et de la place pour construire',
    effet: { genre: 'places', placesEnPlus: 4 },
    visuel: {
      couleurs: ['#9dc44d', '#c9dd8a', '#d19c60'],
      description:
        'La clôture recule d’une case tout autour : un anneau d’herbe neuve en damier de feutrine.',
    },
  },
  /*
   * Garde-manger agrandi (19 décembre 2026) : 40 places au départ (GARDE_MANGER, cultures.ts),
   * puis 80, 120, et plus loin 200 et 300. Achetés depuis la carte du garde-manger.
   */
  {
    id: 'gardeManger2',
    nom: 'Grand garde-manger',
    prix: 100,
    niveau: 3,
    ou: 'gardeManger',
    pitch: '80 places pour tes récoltes et tes granulés !',
    achete: 'Ton garde-manger a grandi : 80 places !',
    effet: { genre: 'gardeManger', places: 80 },
    visuel: {
      couleurs: ['#c98a4b', '#e8c08a', '#9dc44d', '#e27a24'],
      description:
        'Le buffet en bois feutrine gagne une étagère ouverte de plus, petit fronton arrondi.',
    },
  },
  {
    id: 'cachetteMaison',
    nom: 'Cachette',
    prix: 40,
    niveau: 4,
    ou: 'construire',
    pitch: 'Une petite maison à deux portes pour se cacher.',
    achete: 'Cachette posée ! Qui va s’y cacher en premier ?',
    effet: { genre: 'confort', points: 5 },
    visuel: {
      couleurs: ['#e2b46c', '#7da04a', '#d9534a'],
      description:
        'Maisonnette en bois miel, porte ronde devant et derrière, toit de mousse, champignon rouge.',
    },
  },
  {
    id: 'cachetteFoin',
    nom: 'Hutte de foin',
    prix: 50,
    niveau: 4,
    ou: 'construire',
    pitch: 'Une cachette qui se grignote. Miam !',
    achete: 'Hutte de foin posée ! Attention, elle se mange',
    effet: { genre: 'confort', points: 5 },
    visuel: {
      couleurs: ['#c9b860', '#9dc44d', '#f08a7a'],
      description: 'Dôme de foin tressé, grande entrée ronde devant, nœud corail sur le dessus.',
    },
  },
  {
    id: 'jouets',
    nom: 'Jouets à ronger',
    prix: 50,
    niveau: 4,
    ou: 'construire',
    pitch: 'Des dents qui poussent toujours ? Il faut ronger !',
    achete: 'Jouets posés ! Ça va grignoter sec',
    effet: { genre: 'confort', points: 8 },
    visuel: {
      couleurs: ['#e8c9a0', '#9a6a3c', '#e0443a'],
      description:
        'Caisse basse en bois clair : balle en rotin, anneau de saule, fraise en bois, bâtons.',
    },
  },
  {
    id: 'tunnel',
    nom: 'Tunnel étoilé',
    prix: 60,
    niveau: 5,
    ou: 'construire',
    pitch: 'Un tunnel tout doux pour filer d’un bout à l’autre.',
    achete: 'Tunnel posé ! Premier arrivé de l’autre côté',
    effet: { genre: 'confort', points: 5 },
    visuel: {
      couleurs: ['#c3a8e0', '#faf0d8'],
      description: 'Tube de feutre lilas à étoiles crème, ouvert aux deux bouts, un peu courbé.',
    },
  },
  {
    id: 'solDoux',
    nom: 'Sol tout doux',
    prix: 80,
    niveau: 5,
    ou: 'construire',
    pitch: 'Un tapis moelleux et un petit sac pour la sieste.',
    achete: 'Sol tout doux posé ! C’est l’heure de la sieste',
    effet: { genre: 'confort', points: 8 },
    visuel: {
      couleurs: ['#f5b8c8', '#faf0d8', '#a8c8f0', '#a8e0d0'],
      description:
        'Tapis matelassé en damier rose et crème, deux coussins ronds, petit sac douillet.',
    },
  },
  {
    id: 'aireJeu',
    nom: 'Aire de jeu',
    prix: 120,
    niveau: 5,
    ou: 'construire',
    pitch: 'Pont, tunnel et rampe : le grand terrain de jeu !',
    achete: 'Aire de jeu ouverte ! On grimpe, on court, on roule',
    effet: { genre: 'confort', points: 14 },
    visuel: {
      couleurs: ['#e8b060', '#a8e0d0', '#f08a7a'],
      description: 'Pont arqué, tunnel menthe, rampe à taquets vers une plateforme ronde basse.',
    },
  },
  /*
   * Extensions (Fabio, 13 décembre 2026) : le jardin des copains est une bande de terrain ajoutée
   * sur tout un côté de la ferme, choisi en touchant un panneau (EXTENSIONS, extensions.ts). La
   * clôture fait le tour de l'ensemble. Il garde l'id `enclos` (sauvegardes en production).
   */
  {
    id: 'enclos',
    nom: 'Jardin des copains',
    prix: 200,
    niveau: 5,
    ou: 'extension',
    pitch: 'Un jardin en plus : 4 places et un 2e nid pour un autre duo !',
    achete: 'Le jardin des copains est à toi ! Un 2e nid t’y attend',
    effet: { genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 },
    visuel: {
      couleurs: ['#f0d8c0', '#9dc44d', '#f5b8c8', '#a8c8f0'],
      description:
        'Bande d’herbe en damier qui prolonge la ferme sur tout un côté, la même clôture autour.',
    },
  },
  {
    id: 'cabaneEtage',
    nom: 'Terrain encore plus grand',
    prix: 300,
    niveau: 6,
    ou: 'cabane',
    pitch: 'Encore un tour d’herbe : 4 places et de la place pour construire.',
    achete: 'Ça s’agrandit encore ! La bande a de quoi courir',
    effet: { genre: 'places', placesEnPlus: 4 },
    requiert: 'cabane',
    visuel: {
      couleurs: ['#9dc44d', '#c9dd8a', '#d19c60', '#f6c445'],
      description:
        'Encore un anneau d’herbe autour de la ferme, la clôture recule, des fleurs de feutre au bord.',
    },
  },
  /*
   * Potager (15 décembre 2026) : 2e extension, même modèle que le jardin des copains. On y plante
   * des légumes (LEGUMES, cultures.ts) sur 6 parcelles fixes.
   */
  {
    id: 'potager',
    nom: 'Potager',
    prix: 350,
    niveau: 6,
    ou: 'extension',
    pitch: 'Un potager : carottes, salades, pissenlits. Et un 3e nid !',
    achete: 'Le potager est à toi ! Touche une parcelle pour planter',
    effet: { genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 },
    visuel: {
      couleurs: ['#9a6a3c', '#9dc44d', '#e27a24', '#f6c445'],
      description:
        'Bande de terre brune en feutrine, six carrés de culture bordés de bois, même clôture autour.',
    },
  },
  {
    id: 'gardeManger3',
    nom: 'Énorme garde-manger',
    prix: 250,
    niveau: 6,
    ou: 'gardeManger',
    pitch: '120 places : de quoi régaler toute ta ferme !',
    achete: 'Énorme garde-manger : 120 places, quel festin !',
    effet: { genre: 'gardeManger', places: 120 },
    requiert: 'gardeManger2',
    visuel: {
      couleurs: ['#c98a4b', '#e8c08a', '#f6c445', '#e0443a'],
      description:
        'Grand buffet en bois feutrine à trois étagères, portes ouvertes, petit cœur sculpté en haut.',
    },
  },
  {
    id: 'cabaneManoir',
    nom: 'Terrain géant',
    prix: 500,
    niveau: 7,
    ou: 'cabane',
    pitch: 'La plus grande ferme : 4 places et de quoi bâtir une grande maison !',
    achete: 'Terrain géant ! Ta maison peut s’étaler comme jamais',
    effet: { genre: 'places', placesEnPlus: 4 },
    requiert: 'cabaneEtage',
    visuel: {
      couleurs: ['#9dc44d', '#c9dd8a', '#d19c60', '#f5b8c8'],
      description:
        'Le dernier anneau d’herbe : la plus grande ferme, clôture au loin, touffes de trèfle en feutrine.',
    },
  },
  /*
   * Verger (15 décembre 2026) : 3e extension. On y plante des arbres fruitiers (ARBRES,
   * cultures.ts) sur 3 emplacements fixes.
   */
  {
    id: 'verger',
    nom: 'Verger',
    prix: 600,
    niveau: 8,
    ou: 'extension',
    pitch: 'Un verger : plante des arbres à fruits. Et un 4e nid !',
    achete: 'Le verger est à toi ! Plante ton premier arbre',
    effet: { genre: 'places', placesEnPlus: 4, nidsEnPlus: 1 },
    visuel: {
      couleurs: ['#8ab933', '#d19c60', '#e0443a', '#f6c445'],
      description:
        'Bande d’herbe tendre en feutrine, trois places d’arbres rondes, même clôture autour.',
    },
  },
  /*
   * Améliorations par niveau (choix de Fabio sur les dessins, 28 décembre 2026) : 5 allures pour le
   * garde-manger, l'abreuvoir et la mangeoire. On les achète en touchant l'objet. Formes en code.
   */
  {
    id: 'abreuvoir3',
    nom: 'Double abreuvoir',
    prix: 400,
    niveau: 9,
    ou: 'amelioration',
    pitch: 'Deux bouteilles, un toit, et des légumes qui poussent plus vite !',
    achete: 'Double abreuvoir ! Tes légumes adorent l’eau fraîche',
    effet: { genre: 'pousseRapide', pourcent: 10 },
    requiert: 'abreuvoir',
    visuel: {
      couleurs: ['#7fb6f5', '#d19c60', '#faf5ee'],
      description: 'Deux bouteilles bleu ciel sous un toit rond en bois miel, une auge pour deux.',
    },
  },
  {
    id: 'mangeoire3',
    nom: 'Mangeoire à toit',
    prix: 400,
    niveau: 11,
    ou: 'amelioration',
    pitch: 'Du foin bien au sec : les bébés grandissent plus vite !',
    achete: 'Quel beau toit ! Tes bébés vont grandir plus vite',
    effet: { genre: 'croissanceRapide', minutes: 15 },
    requiert: 'mangeoire',
    visuel: {
      couleurs: ['#d19c60', '#9dc44d', '#d9774b'],
      description: 'Auge en bois miel, râtelier plein de foin, petit toit arrondi en terre cuite.',
    },
  },
  {
    id: 'gardeManger4',
    nom: 'Kiosque gourmand',
    prix: 800,
    niveau: 13,
    ou: 'gardeManger',
    pitch: '200 places, et 10 granulés offerts chaque jour !',
    achete: 'Kiosque ouvert : 200 places et des granulés offerts !',
    effet: { genre: 'gardeManger', places: 200, granulesParJour: 10 },
    requiert: 'gardeManger3',
    visuel: {
      couleurs: ['#c98a4b', '#6fae5c', '#faf5ee', '#e27a24'],
      description:
        'Kiosque en bois miel, store à rayures vertes et crème, tiroirs, tonneau, paniers de fruits.',
    },
  },
  /*
   * Les grands objets (Fabio, 25 décembre 2026) : à acheter après le niveau 16, quand tout le reste
   * est déjà là. Formes en code (pas de Meshy), d'après les rendus OBJET-17, OBJET-20 et OBJET-23.
   */
  {
    id: 'fontaine',
    nom: 'Fontaine carotte',
    prix: 1000,
    niveau: 17,
    ou: 'construire',
    pitch: 'On y boit, on y saute, on éclabousse les copains.',
    achete: 'Fontaine posée ! Le premier à l’eau a gagné',
    effet: { genre: 'confort', points: 14 },
    visuel: {
      couleurs: ['#f0e2cf', '#4fc4bd', '#b9ab9a'],
      description:
        'Bassin rond en pierre crème à bord dodu, eau turquoise, carotte de pierre et quatre jets.',
    },
  },
  {
    id: 'abreuvoir4',
    nom: 'Moulin à eau',
    prix: 1200,
    niveau: 18,
    ou: 'amelioration',
    pitch: 'La roue tourne, l’eau coule et tes légumes foncent !',
    achete: 'Le moulin tourne ! Tes légumes poussent à toute vitesse',
    effet: { genre: 'pousseRapide', pourcent: 20 },
    requiert: 'abreuvoir3',
    visuel: {
      couleurs: ['#c98a4b', '#7fb6f5', '#b9ab9a'],
      description: 'Petite roue à eau en bois, rigole, bassin rond en pierre crème.',
    },
  },
  {
    id: 'mangeoire4',
    nom: 'Distributeur',
    prix: 1200,
    niveau: 19,
    ou: 'amelioration',
    pitch: 'Les granulés tombent tout seuls : les bébés grandissent vite !',
    achete: 'Distributeur en marche ! À table, les petits',
    effet: { genre: 'croissanceRapide', minutes: 12 },
    requiert: 'mangeoire3',
    visuel: {
      couleurs: ['#d19c60', '#f29b4b', '#faf5ee', '#9dc44d'],
      description:
        'Réservoir à granulés avec hublot, goulotte, store à rayures orange et crème, râtelier.',
    },
  },
  {
    id: 'grandeRoue',
    nom: 'Grande roue',
    prix: 1500,
    niveau: 20,
    ou: 'construire',
    pitch: 'Cours, cours, cours… et reste sur place !',
    achete: 'Grande roue posée ! Prêts pour le marathon ?',
    effet: { genre: 'confort', points: 14 },
    visuel: {
      couleurs: ['#dca552', '#e0566a', '#f2cf4a', '#6fb7ea'],
      description:
        'Gros tambour en bois miel ouvert devant, socle arrondi, trois fanions rouge, jaune et bleu.',
    },
  },
  {
    id: 'serre',
    nom: 'Serre à champignons',
    prix: 2000,
    niveau: 23,
    ou: 'construire',
    pitch: 'Des champignons exotiques y poussent tout seuls !',
    achete: 'Serre posée ! Touche-la quand la bulle champignon apparaît',
    effet: { genre: 'serre' },
    visuel: {
      couleurs: ['#d99a48', '#f4efe6', '#5a3a2c', '#e8626a', '#8a5fd0'],
      description:
        'Serre en berceau, arches de bois miel, vitres laiteuses, trois champignons corail et violet.',
    },
  },
  {
    id: 'gardeManger5',
    nom: 'Tour des récoltes',
    prix: 2500,
    niveau: 25,
    ou: 'gardeManger',
    pitch: '300 places, et 20 granulés offerts chaque jour !',
    achete: 'La tour est à toi : 300 places, vue sur toute la ferme !',
    effet: { genre: 'gardeManger', places: 300, granulesParJour: 20 },
    requiert: 'gardeManger4',
    visuel: {
      couleurs: ['#d19c60', '#d9774b', '#f6c445', '#faf5ee'],
      description:
        'Tour ronde en bois miel, toit pointu en terre cuite, carotte dorée, balcon, échelle.',
    },
  },
  {
    id: 'abreuvoir5',
    nom: 'Château d’eau',
    prix: 3000,
    niveau: 28,
    ou: 'amelioration',
    pitch: 'Le roi des abreuvoirs, avec un toboggan à eau !',
    achete: 'Château d’eau rempli ! Tes légumes n’ont plus jamais soif',
    effet: { genre: 'pousseRapide', pourcent: 30 },
    requiert: 'abreuvoir4',
    visuel: {
      couleurs: ['#8cc8f2', '#d9774b', '#f6c445', '#4a90d9'],
      description:
        'Grand réservoir bleu ciel sur pattes, toit en terre cuite, goutte dorée, toboggan bleu.',
    },
  },
  {
    id: 'mangeoire5',
    nom: 'Grand moulin',
    prix: 3000,
    niveau: 30,
    ou: 'amelioration',
    pitch: 'Ses ailes tournent, et un festin de foin arrive à table !',
    achete: 'Grand moulin construit ! Le banquet est servi',
    effet: { genre: 'croissanceRapide', minutes: 10 },
    requiert: 'mangeoire4',
    visuel: {
      couleurs: ['#faf5ee', '#d9774b', '#d19c60', '#9dc44d'],
      description:
        'Moulin crème à quatre ailes de toile, porte ronde d’où sort le foin, auge de banquet.',
    },
  },
]);

/**
 * Les 4 tailles du terrain. Avant le 19 décembre 2026, c'était la cabane qui grandissait ; depuis
 * la maison en modules (maison.ts, décision de Fabio), ces achats gardent leurs ids, prix, niveaux
 * et +4 places, mais ils agrandissent le terrain (un anneau de cases) : la cabane de base reste en
 * 2 × 2 et la place au sol de la maison suit la taille (EMPRISE_SOL_PAR_TAILLE).
 * « Niveau de la cabane » (game-core) = 1 + nombre de ces achats faits (chacun requiert le
 * précédent) : c'est en fait le niveau du terrain.
 */
export const CABANE_NIVEAUX: readonly AchatId[] = ['cabane', 'cabaneEtage', 'cabaneManoir'];

/**
 * La grille de la ferme (règle de Fabio) : chaque achat « Agrandir le terrain » ajoute une rangée
 * de cases tout autour (un anneau). Taille du côté = tailleDepart + 2 × rangeesParEvolution ×
 * (niveau du terrain − 1) : 8×8, 10×10, 12×12, 14×14.
 */
export const FERME_GRILLE = {
  /** Côté de la grille au départ (terrain de niveau 1), en cases. */
  tailleDepart: 8,
  /** Rangées ajoutées de chaque côté à chaque évolution. */
  rangeesParEvolution: 1,
} as const;

/* ============================================================================
 * XP et niveaux 1 à 50, puis sans fin
 * ========================================================================== */

export type SourceXp = 'vente' | 'envie' | 'quete' | 'naissance' | 'plantation' | 'recolte';

/**
 * XP gagnée par action. `naissance` : par bébé né (une portée de 2 = 10 XP). `plantation` : une
 * graine ou un arbre planté ; `recolte` : par légume récolté ou par fruit cueilli (cultures.ts).
 */
export const XP = {
  vente: 10,
  envie: 5,
  quete: 15,
  naissance: 5,
  plantation: 1,
  recolte: 2,
} as const satisfies Record<SourceXp, number>;

export interface Niveau {
  niveau: number;
  /** XP cumulée pour atteindre ce niveau (0 pour le niveau 1). */
  xp: number;
  /**
   * Achat « vedette » débloqué en atteignant ce niveau (annoncé par Piquou). Les achats gardent
   * leur propre `niveau` : un niveau peut en débloquer plusieurs, ou aucun (cadeau seul).
   */
  debloque?: AchatId;
  /** Monde dont le chemin s'ouvre à ce niveau (le voyage lui-même vit dans le fil du monde). */
  monde?: MondeId;
  /** Cadeau de Piquou en pièces, donné en passant le niveau. */
  cadeau?: number;
  /** Champignons exotiques offerts en plus (2 au moins ; ils peuvent dépasser le stock maximal). */
  champignons?: number;
  /**
   * La renommée de la ferme, en % : à partir de ce niveau, les villageois paient tant de plus
   * (valeur totale, pas un ajout : le dernier palier atteint remplace le précédent).
   */
  renommee?: number;
}

/**
 * Cibles (revue de game design, changement 7) : niveau 2 vers 10 min, niveau 5 vers 2 h de jeu.
 * Niveaux 6 et 7 (terrains de 12 et 14 ; le 6 ouvre aussi l'étage 2 de la maison) : vers 3 h et
 * 5 h de jeu (simulateur). Le niveau 8 ouvre l'étage 3 (ETAGES_MAISON, maison.ts).
 * Niveaux 8 à 10 (15 décembre 2026) : chaque marche un peu plus haute (+300, +350, +400 XP), vers
 * 6 h, 7 h 50 et 10 h de jeu (simulateur, sans les quêtes du jour) ; les quêtes du jour (50 XP par jour) aident ceux qui jouent un peu
 * chaque jour. Chacun donne un cadeau de pièces ; le niveau 10 ouvre le chemin de la Neige.
 * Niveaux 11 à 50 (25 décembre 2026) : la marche monte encore jusqu'au 16 (+450 à +700 XP), puis
 * reste à 700 XP : environ 4 h de jeu par niveau (simulateur), pour ne jamais s'essouffler.
 * Chaque niveau donne des pièces, souvent des champignons, et tous les 5 niveaux dès le 15 la
 * renommée monte de 5 % (40 % au niveau 50).
 * Le 12 ouvre le Volcan, le 14 la Jungle, le 16 l'Espace.
 * Après le niveau 50 : voir NIVEAUX_SUIVANTS, les niveaux ne s'arrêtent plus.
 */
export const NIVEAUX: readonly Niveau[] = [
  { niveau: 1, xp: 0, debloque: 'mangeoire' },
  { niveau: 2, xp: 75, debloque: 'abreuvoir' },
  { niveau: 3, xp: 185, debloque: 'cabane' },
  { niveau: 4, xp: 300, debloque: 'cachetteMaison' },
  { niveau: 5, xp: 420, debloque: 'tunnel' },
  { niveau: 6, xp: 600, debloque: 'cabaneEtage' },
  { niveau: 7, xp: 850, debloque: 'cabaneManoir' },
  { niveau: 8, xp: 1150, debloque: 'verger', cadeau: 100 },
  { niveau: 9, xp: 1500, debloque: 'abreuvoir3', cadeau: 150 },
  { niveau: 10, xp: 1900, cadeau: 200, monde: 'neige' },
  { niveau: 11, xp: 2350, debloque: 'mangeoire3', cadeau: 250 },
  { niveau: 12, xp: 2850, cadeau: 300, monde: 'volcan' },
  { niveau: 13, xp: 3400, debloque: 'gardeManger4', cadeau: 300, champignons: 2 },
  { niveau: 14, xp: 4000, cadeau: 350, monde: 'jungle' },
  { niveau: 15, xp: 4650, cadeau: 350, renommee: 5 },
  { niveau: 16, xp: 5350, cadeau: 400, monde: 'espace' },
  { niveau: 17, xp: 6050, debloque: 'fontaine', cadeau: 400, champignons: 2 },
  { niveau: 18, xp: 6750, debloque: 'abreuvoir4', cadeau: 400 },
  { niveau: 19, xp: 7450, debloque: 'mangeoire4', cadeau: 400, champignons: 2 },
  { niveau: 20, xp: 8150, debloque: 'grandeRoue', cadeau: 500, renommee: 10 },
  { niveau: 21, xp: 8850, cadeau: 450 },
  { niveau: 22, xp: 9550, cadeau: 450, champignons: 2 },
  { niveau: 23, xp: 10250, debloque: 'serre', cadeau: 450 },
  { niveau: 24, xp: 10950, cadeau: 450, champignons: 2 },
  { niveau: 25, xp: 11650, debloque: 'gardeManger5', cadeau: 650, renommee: 15 },
  { niveau: 26, xp: 12350, cadeau: 500 },
  { niveau: 27, xp: 13050, cadeau: 500, champignons: 2 },
  { niveau: 28, xp: 13750, debloque: 'abreuvoir5', cadeau: 500 },
  { niveau: 29, xp: 14450, cadeau: 500, champignons: 2 },
  { niveau: 30, xp: 15150, debloque: 'mangeoire5', cadeau: 800, renommee: 20 },
  { niveau: 31, xp: 15850, cadeau: 550 },
  { niveau: 32, xp: 16550, cadeau: 550, champignons: 3 },
  { niveau: 33, xp: 17250, cadeau: 550 },
  { niveau: 34, xp: 17950, cadeau: 550, champignons: 3 },
  { niveau: 35, xp: 18650, cadeau: 950, renommee: 25 },
  { niveau: 36, xp: 19350, cadeau: 600 },
  { niveau: 37, xp: 20050, cadeau: 600, champignons: 3 },
  { niveau: 38, xp: 20750, cadeau: 600 },
  { niveau: 39, xp: 21450, cadeau: 600, champignons: 3 },
  { niveau: 40, xp: 22150, cadeau: 1100, renommee: 30 },
  { niveau: 41, xp: 22850, cadeau: 650 },
  { niveau: 42, xp: 23550, cadeau: 650, champignons: 3 },
  { niveau: 43, xp: 24250, cadeau: 650 },
  { niveau: 44, xp: 24950, cadeau: 650, champignons: 3 },
  { niveau: 45, xp: 25650, cadeau: 1250, renommee: 35 },
  { niveau: 46, xp: 26350, cadeau: 700 },
  { niveau: 47, xp: 27050, cadeau: 700, champignons: 3 },
  { niveau: 48, xp: 27750, cadeau: 700 },
  { niveau: 49, xp: 28450, cadeau: 700, champignons: 3 },
  { niveau: 50, xp: 29150, cadeau: 1500, champignons: 5, renommee: 40 },
];

/**
 * Après le dernier niveau de NIVEAUX, ils continuent (décision de Fabio, 11 décembre 2026) :
 * `xpParNiveau` à chaque fois, et un cadeau surprise tiré parmi `cadeaux` (le numéro du niveau sert
 * de graine : le même pour tout le monde). Tous les `grandCadeau.tousLes` niveaux, un gros cadeau.
 */
export const NIVEAUX_SUIVANTS = {
  xpParNiveau: 700,
  cadeaux: [
    { cadeau: 500 },
    { cadeau: 800 },
    { cadeau: 400, champignons: 3 },
    { cadeau: 250, champignons: 5 },
  ],
  grandCadeau: { tousLes: 10, cadeau: 1500, champignons: 5 },
  /** Borne technique (plus de 690 000 XP) : un compteur trafiqué ne fait pas tourner le jeu en rond. */
  niveauMax: 999,
} as const satisfies {
  xpParNiveau: number;
  cadeaux: readonly Pick<Niveau, 'cadeau' | 'champignons'>[];
  grandCadeau: { tousLes: number; cadeau: number; champignons: number };
  niveauMax: number;
};

/* ============================================================================
 * Envies : un cochon d'Inde montre l'icône d'une nourriture
 * ========================================================================== */

/** Ce dont un cochon d'Inde peut avoir envie : le foin (gratuit) ou une sorte du garde-manger. */
export type SorteEnvie = Extract<NourritureId, 'foin'> | SorteStock;

/**
 * Envies (garde-manger, 19 décembre 2026). Règle pour un enfant : « Un cochon d'Inde a envie de
 * quelque chose ? Si tu en as dans ton garde-manger, donne-le-lui vite ! Sinon, plante-en : il
 * attend un peu plus longtemps. »
 * - La sorte est tirée avec la graine, chacune le même poids, parmi `sortes` (toujours) et
 *   `sortesVerger` (seulement si le verger est acheté). Les champignons exotiques n'en font pas.
 * - Durée : `dureeSecondesEnStock` si la sorte est en stock au moment où l'envie naît (le foin
 *   l'est toujours), sinon `dureeSecondesSansStock` (le temps d'acheter un sac, ou de récolter un
 *   pot déjà presque prêt). Puis elle s'efface sans rien enlever.
 * - La satisfaire retire une unité du stock (sauf le foin), comme un repas.
 */
export const ENVIES = {
  /** Une nouvelle envie toutes les 2 à 4 min (tirage avec la graine). */
  intervalleMinutes: { min: 2, max: 4 },
  /** L'icône reste 90 s si l'aliment est en stock quand l'envie naît. */
  dureeSecondesEnStock: 90,
  /** Sinon, 5 min : de quoi aller en chercher. */
  dureeSecondesSansStock: 300,
  /** Bonheur en plus (sur 100) quand on donne la bonne nourriture pendant l'envie. */
  bonheur: 15,
  /** Une seule envie à la fois dans la ferme. */
  maxEnMeme: 1,
  /** Sortes toujours possibles. */
  sortes: ['foin', 'granules', 'carotte', 'salade', 'pissenlit'] as readonly SorteEnvie[],
  /** Sortes en plus quand le verger est acheté. */
  sortesVerger: ['pomme', 'poire', 'cerise'] as readonly SorteEnvie[],
} as const;

/* ============================================================================
 * Quêtes « premiers pas » de Piquou (une à la fois, dans l'ordre)
 * ========================================================================== */

export type QueteId = 'nourrir' | 'naissance' | 'vente' | 'achat' | 'envie';

/** Ce qui fait avancer une quête (compté par game-core). */
export type ObjectifQuete =
  'nourrir' | 'voirNaissance' | 'confierVillageois' | 'acheter' | 'satisfaireEnvie';

export interface Quete {
  id: QueteId;
  objectif: ObjectifQuete;
  /** Nombre de fois à faire. */
  nombre: number;
  /** Récompense en pièces (10 à 30) ; l'XP est XP.quete pour toutes. */
  pieces: number;
  /** Consigne affichée sur la carte de Piquou (70 caractères au plus). */
  consigne: string;
}

export const QUETES: readonly Quete[] = traduireListe([
  {
    id: 'nourrir',
    objectif: 'nourrir',
    nombre: 3,
    pieces: 10,
    consigne: 'Donne à manger 3 fois à tes cochons d’Inde.',
  },
  {
    id: 'naissance',
    objectif: 'voirNaissance',
    nombre: 1,
    pieces: 10,
    consigne: 'Prépare le nid et attends une naissance.',
  },
  {
    id: 'vente',
    objectif: 'confierVillageois',
    nombre: 1,
    pieces: 10,
    consigne: 'Confie un cochon d’Inde à un villageois de la barrière.',
  },
  {
    id: 'achat',
    objectif: 'acheter',
    nombre: 1,
    pieces: 20,
    consigne: 'Achète ta première amélioration. La mangeoire, peut-être ?',
  },
  {
    id: 'envie',
    objectif: 'satisfaireEnvie',
    nombre: 1,
    pieces: 25,
    consigne: 'Un cochon d’Inde a une envie ? Donne-lui ce dont il rêve !',
  },
]);

/* ============================================================================
 * Textes du marché. Public 10-13 ans : courts, vivants, jamais de punition.
 * Messages : 70 caractères au plus. Libellés : 30 caractères au plus.
 * Modèles : {nom} = cochon d'Inde (ou achat), {nom2} = villageois, {n} = nombre,
 * {type} = nom de race ou de rareté.
 * Jamais d'adjectif accordé après {nom} (mâles, femelles, bébés).
 * Jamais le mot « vendre » à l'écran : on « confie » un cochon d'Inde.
 * ========================================================================== */

export const TEXTES_MARCHE = traduire({
  /** Libellés d'interface (boutons, noms accessibles), 30 caractères au plus. */
  libelles: {
    /** Nom accessible de la pastille de pièces (role="status"). */
    pieces: '{n} pièces',
    /** Nom accessible de la barrière dans la scène. */
    barriere: 'La barrière du village',
    /** Nom accessible d'un villageois dans la scène. */
    villageois: '{nom2} à la barrière',
    /** Carte de Piquou. */
    carteCactus: 'Carte de Piquou',
    niveau: 'Niveau {n}',
    /** Barre d'XP, ex. « 40 / 120 XP » est construit par l'interface : ici l'unité seule. */
    xp: '{n} XP',
    /** Compteur de la barre du haut ; l'interface construit {n}, ex. « 6 sur 8 » (places). */
    cochons: 'Cochons d’Inde : {n}',
    queteEnCours: 'Quête en cours',
    queteFinie: 'Quête finie !',
    recupererRecompense: 'Ma récompense !',
    toutesQuetesFinies: 'Premiers pas réussis !',
    /** Quêtes du jour (quetesDuJour.ts), sur la carte de Piquou. */
    quetesDuJour: 'Quêtes du jour',
    /** Petite ligne sous les quêtes du jour : le bonus des 3. */
    bonusDuJour: 'Les 3 : bonus +{n}',
    recue: 'Reçue',
    /** Carte de confirmation. */
    confier: 'Confier',
    oui: 'Oui',
    non: 'Non',
    prix: '{n} pièces',
    bonusCommande: 'Commande remplie +{n} %',
    bonusTresContent: 'Très content +{n} %',
    /** Bonus de la renommée de la ferme (NIVEAUX[].renommee). */
    bonusRenommee: 'Renommée +{n} %',
    /** Carte d'achat. */
    acheter: 'Acheter',
    manque: 'Encore {n} pièces',
    cadenasNiveau: 'Niveau {n}',
    bientot: 'Bientôt !',
    dejaAchete: 'Déjà installé',
    /** J6 : construction sans case libre pour la poser. */
    pasDePlace: 'Plus de place',
    /** Nom accessible d'un emplacement d'achat dans la scène. */
    emplacement: 'Emplacement : {nom}',
    /** Menu du cochon d'Inde (cœur cadenas). */
    garder: 'Garder',
    nePlusGarder: 'Ne plus garder',
    /** Nom accessible du cœur cadenas au-dessus d'un cochon d'Inde gardé. */
    gardeIcone: '{nom} reste à la ferme',
    /** Menu de la cabane. */
    agrandir: 'Agrandir',
    /** Nom accessible de l'icône d'envie au-dessus d'un cochon d'Inde. */
    envieIcone: '{nom} a envie de {type}',
  },
  /** Commande, en haut de l'écran quand on touche le villageois. */
  commandes: {
    type: 'Un {type}, s’il te plaît !',
    bebe: 'Un bébé tout neuf, s’il te plaît !',
    tresContent: 'Un cochon d’Inde très très content, s’il te plaît !',
    rarete: 'Un cochon d’Inde {type}, ou encore plus rare !',
    /** Juste après la commande. {n} = récompense si la commande est remplie. */
    recompense: 'Je te donne {n} pièces pour lui. Promis !',
    aide: 'Touche le cochon d’Inde à lui confier.',
  },
  /** Carte de confirmation, puis départ. */
  confier: {
    question: 'Confier {nom} à {nom2} ?',
    /** Sous-titre si le cochon d'Inde ne remplit pas la commande (prix de base). */
    pasLaCommande: 'Pas tout à fait la commande, mais {nom2} dit merci quand même.',
    gagne: '+{n} pièces ! Merci, à bientôt !',
    non: 'Pas de souci, {nom} reste ici.',
  },
  /** Refus gentils (la raison, toujours). */
  refus: {
    heros: 'Les héros restent toujours à la ferme. {nom} aussi !',
    garde: 'Tu gardes {nom} à la ferme pour toujours.',
    nid: '{nom} fait la sieste au nid. On ne réveille pas !',
  },
  /** Villageois pas servi à temps : il repart, sans pénalité. */
  aDemain: '{nom2} : « À demain ! »',
  /** Un villageois arrive (petit message, sans bloquer). */
  arrivee: '{nom2} attend à la barrière.',
  /** Achats. */
  achats: {
    pasAssez: 'Encore {n} pièces. Les villageois passent souvent !',
    niveauRequis: 'Il faut le niveau {n}. Piquou te montre comment !',
    /** Achat dont le `requiert` n'est pas encore fait. {nom} = nom de l'achat requis. */
    requiert: 'D’abord : {nom}. Une étape à la fois !',
    bientot: 'Bientôt ! Les ouvriers de Piquou y travaillent',
    /** J6 : aucune case libre pour poser la construction. */
    pasDePlace: 'Plus de place ! Agrandis le terrain pour gagner des cases.',
    /** Extension sur un côté déjà pris (ou qui n'existe pas). */
    coteRefuse: 'Ce côté est déjà pris ! Choisis un autre panneau.',
    /** Le menu du cochon d'Inde perd le Foin (les granulés et les récoltes restent). */
    mangeoireAide: 'La mangeoire sert le foin. Garde tes récoltes pour les envies !',
    abreuvoirAide: 'L’abreuvoir abreuve tout le monde. Plus besoin d’eau à la main.',
  },
  /** Extensions : les panneaux posés sur les côtés libres de la ferme. */
  extensions: {
    /** Bulle de Piquou quand les panneaux apparaissent. */
    choisirCote: 'Où va ton jardin ? Touche un panneau !',
    /** Nom accessible de chaque panneau. */
    cotes: {
      gauche: 'Agrandir à gauche',
      arriere: 'Agrandir au fond',
      droite: 'Agrandir à droite',
      avant: 'Agrandir devant',
    },
  },
  /** J6 : catalogue « Construire » et carte d'une construction posée. */
  constructions: {
    confort: '+{n} confort',
    deplacer: 'Déplacer',
    /** Les trois onglets (rayons) de « Construire », et le titre de ce qu'on a déjà. */
    rayons: { jouets: 'Jouets', utile: 'Utile', terrain: 'Terrain' },
    dejaLa: 'Déjà dans ta ferme',
    toutAchete: 'Tu as tout ici. Bravo !',
    /** Ce qu'un achat apporte, en deux ou trois mots. */
    avantages: {
      places: '+{n} places',
      nid: '+1 nid',
      gardeManger: '{n} places',
      pot: '+1 pot',
      satiete: 'Foin à volonté',
      hydratation: 'Eau à volonté',
      serre: 'À cueillir',
      potager: 'Légumes',
      verger: 'Fruits',
      /** Un jouet de plus quand le confort de la ferme est déjà au maximum. */
      amuser: 'Pour s’amuser',
      /** Garde-manger des niveaux 4 et 5 : le sac offert de chaque jour. */
      granulesParJour: '{n} granulés par jour',
      /** Améliorations de l'abreuvoir ({n} = %) et de la mangeoire ({n} = minutes). */
      pousseRapide: 'Légumes {n} % plus rapides',
      croissanceRapide: 'Bébés grands en {n} min',
    },
  },
  /** Garder ou ne plus garder (menu du cochon d'Inde). */
  garder: {
    garde: '{nom} reste à la ferme pour toujours.',
    libre: '{nom} peut de nouveau partir avec un villageois.',
  },
  /** Passage de niveau, annoncé par Piquou. {n} = niveau, {nom} = achat débloqué. */
  niveaux: {
    gagne: 'Niveau {n} ! Tu débloques : {nom}',
    bientot: 'Niveau {n} ! {nom} arrive bientôt, patience',
    /** Niveau sans achat à débloquer : le cadeau de Piquou. {nom} = nombre de pièces. */
    cadeau: 'Niveau {n} ! Cadeau de Piquou : +{nom} pièces !',
    /** Le cadeau, après l'annonce d'un monde ou d'un achat. */
    cadeauEnPlus: 'Cadeau de Piquou : +{nom} pièces !',
    /**
     * De nouveaux niveaux sont arrivés dans le jeu et l'XP les dépassait déjà : un seul message
     * pour tous. {n} = le niveau maintenant, {nom} = total des pièces.
     */
    rattrapage: 'Nouveaux niveaux ! Te voilà au niveau {n} : +{nom} pièces !',
    /** Les champignons offerts, après les pièces. {nom} = nombre (2 au moins). */
    champignons: 'Et {nom} champignons exotiques !',
    /** La renommée monte. {nom} = le nouveau % en plus chez les villageois. */
    renommee: 'Ta ferme est connue ! Les villageois paient {nom} % de plus !',
    /** Au premier niveau de MARCHE_EXIGEANT. */
    exigeants: 'Les commandes se corsent, mais elles paient double !',
    /** Le chemin d'un monde s'ouvre. {nom} = nom du monde. */
    monde: 'Niveau {n} ! Le chemin du monde {nom} s’ouvre !',
  },
  /** Quêtes de Piquou (les consignes sont dans QUETES). */
  quetes: {
    finie: 'Quête finie ! Viens me voir pour ta récompense',
    bravo: 'Bravo ! +{n} pièces',
    suivante: 'Prochaine quête : on continue ?',
    toutesFinies: 'Premiers pas réussis ! Ta ferme tourne comme une horloge',
  },
  /** Quêtes du jour (consignes dans QUETES_DU_JOUR). */
  quetesDuJour: {
    /** Les quêtes du jour arrivent (premiers pas finis, ou nouveau jour). */
    nouvelles: 'Nouvelles quêtes du jour ! Touche-moi pour les voir',
    finie: 'Quête du jour finie ! Viens chercher ta récompense',
    bravo: 'Bravo ! +{n} pièces',
    bonus: 'Les 3 quêtes du jour ! Bonus +{n} pièces',
    /** Toutes les récompenses du jour sont prises. */
    demain: 'Tout est fait ! Trois nouvelles quêtes demain',
    /** Récompense demandée pour une quête pas finie ou déjà reçue. */
    pasFinie: 'Pas encore ! Regarde la consigne sur ma carte',
    /** Récompense déjà prise (double toucher). */
    dejaRecue: 'Déjà dans ta tirelire !',
    /** Nouveau jour : les quêtes finies d'hier pas encore prises sont payées d'office. */
    hier: 'Tes quêtes finies d’hier : +{n} pièces, rien ne se perd !',
  },
  /** Envies (icône de la nourriture préférée). {type} = nom de la nourriture, en minuscules. */
  envies: {
    propose: '{nom} rêve de {type}…',
    satisfaite: 'Pile ce qu’il fallait ! {nom} fait un saut de joie !',
    /** L'envie s'efface sans rien enlever. */
    passee: '{nom} a oublié son envie. Ce sera pour la prochaine fois !',
  },
});

/** « Du nouveau ! » à la ferme : la phrase sous les trois images (garde-manger, abreuvoir, mangeoire). */
export const NOUVEAUTE_FERME = traduire({
  texte: 'Touche-les pour les améliorer. Plus de place, et tout pousse plus vite !',
});
