/* ============================================================================
 * J7 : le chemin de la Neige (premier monde). Pas de deuxième ferme en V1 : on part en
 * visite au Mont Givre et on ramène ses nouveaux copains à la ferme de la Prairie.
 *
 * Règles pour un enfant :
 * - « Au niveau 10, la porte de glace de ta ferme s'ouvre : pars au Mont Givre ! »
 * - « Des Givre sauvages s'y promènent. Touche-en un : il file dans la forêt. Suis sa piste,
 *   approche-toi de sapin en sapin, et offre-lui à manger au bon moment. » (aventureNeige.ts ;
 *   depuis le 25 décembre 2026, les gestes Parler et Attendre n'ont plus de bouton.)
 * - « Quand ses 5 flocons de confiance sont remplis, le Givre vient vivre à ta ferme. »
 * - « Un champignon exotique, et le Givre fond tout de suite (mais les champignons sont rares). »
 * - « Après 2 Givre adoptés, la grotte de glace s'ouvre : Poupi, le héros de la Neige, s'y
 *   cache. Bats-le à la glissade pour qu'il te suive. »
 *
 * Jamais de punition : un geste raté ne fait rien, ou le Givre recule d'un flocon au plus ; la
 * confiance gagnée ne fond jamais avec le temps ; un Givre prêt attend sur l'île (ferme pleine,
 * plus d'adoption pour aujourd'hui) aussi longtemps qu'il faut.
 *
 * Équilibrage vérifié par `node tools/simulateur/neige.ts` (voir docs/game-design.md, 11.4).
 * Durées en millisecondes : game-core reçoit l'heure en paramètre.
 *
 * Ce fichier n'importe que des types de ./index (pas de valeur) : index.ts le réexporte,
 * et un import de valeur créerait une boucle d'import.
 * ========================================================================== */
import type { MondeId, NourritureId, TypeId } from './index';

const SECONDE = 1000;
const HEURE = 3_600_000;

/** Les 3 gestes de gentillesse (boutons « Parler », « Offrir », « Attendre »). */
export const GESTES = ['parler', 'offrir', 'attendre'] as const;

export type GesteId = (typeof GESTES)[number];

/** Le caractère d'un Givre sauvage, tiré avec la graine quand il arrive sur l'île. */
export const HUMEURS_GIVRE = ['timide', 'curieux', 'gourmand'] as const;

export type HumeurGivreId = (typeof HUMEURS_GIVRE)[number];

/**
 * Ce qu'a donné un geste (choisit la réaction affichée, voir TEXTES_NEIGE.reactions) :
 * - `adore` : +2 flocons ou plus ; `aime` : +1 ; `bof` : rien ;
 * - `recule` : −1 flocon (jamais plus, jamais sous 0) ;
 * - `dejaFait` : même geste que le précédent, rien ;
 * - `pasSonTruc` : Offrir une nourriture qui n'est pas sa préférée et qui ne donne rien ;
 * - `champignon` : Offrir un champignon exotique, le bonus.
 */
export type ResultatGeste =
  'adore' | 'aime' | 'bof' | 'recule' | 'dejaFait' | 'pasSonTruc' | 'champignon';

/** Flocons gagnés (ou perdus, au plus 1) par geste, avant les règles communes. */
export type GainsGestes = Readonly<Record<GesteId, number>>;

export interface HumeurGivre {
  id: HumeurGivreId;
  /** Gain de chaque geste (Offrir : avec sa nourriture préférée, `TYPES[].nourriturePreferee`). */
  gains: GainsGestes;
  /**
   * Ce que montre le modèle 3D pour qu'on devine son caractère (consigne pour artiste-3d) :
   * pas de smiley ni de bulle, seulement la posture et l'animation.
   */
  signe: string;
}

/**
 * Le petit jeu de lecture : chaque caractère a un geste qu'il adore (+2), un qu'il aime (+1)
 * et un qui ne marche pas (0, ou −1 pour le timide à qui on parle trop fort).
 */
export const HUMEURS: readonly HumeurGivre[] = [
  {
    id: 'timide',
    gains: { parler: -1, offrir: 1, attendre: 2 },
    signe: 'Oreilles plaquées, à moitié caché derrière un sapin, petit frisson de temps en temps.',
  },
  {
    id: 'curieux',
    gains: { parler: 2, offrir: 1, attendre: 0 },
    signe: 'Tête penchée, oreilles dressées qui bougent, petits bonds sur place vers toi.',
  },
  {
    id: 'gourmand',
    gains: { parler: 1, offrir: 2, attendre: 0 },
    signe: 'Museau qui renifle le sol et tes poches, se lèche les babines.',
  },
];

/**
 * Comment game-core calcule un geste sur un Givre ou sur Poupi (dans cet ordre) :
 * 1. Offrir un champignon exotique (il en faut un en stock, il est consommé) :
 *    + `confiance.champignon`, quel que soit le geste d'avant ; résultat `champignon`.
 * 2. Même geste que le précédent sur ce cochon d'Inde (Offrir compte comme Offrir, champignon
 *    compris) : + `confiance.repete` ; résultat `dejaFait`.
 * 3. Sinon le gain de sa table (`HUMEURS[].gains` pour un Givre, `NEIGE.poupi.gains` pour Poupi).
 *    Offrir une nourriture qui n'est pas sa préférée : gain + `confiance.autreNourriture`,
 *    jamais sous 0 (résultat `pasSonTruc` s'il tombe à 0).
 * 4. Résultat selon le gain : ≥ 2 `adore`, 1 `aime`, 0 `bof`, < 0 `recule`.
 * La perte est bornée à `confiance.reculeMax` ; la confiance reste entre 0 et le nombre de
 * flocons de la jauge. Le geste devient le « geste précédent » de ce cochon d'Inde.
 */
export const NEIGE = {
  /** Le monde de cette île (ORIGINES.neige). */
  monde: 'neige' as MondeId,
  /** Niveau du joueur qui ouvre la porte de glace. */
  niveauDeblocage: 10,
  /** Givre sauvages qui se promènent sur l'île ; un Givre adopté est remplacé aussitôt. */
  givreSurIle: 4,
  /** Le type des sauvages de l'île (TYPES, rareté épique). */
  typeSauvage: 'givre' as TypeId,
  /** Flocons de la jauge de confiance d'un Givre. */
  flocons: 5,
  confiance: {
    /** Gain d'un champignon exotique offert (le bonus, « méthode du piège » version gentille). */
    champignon: 3,
    /** Gain du même geste deux fois de suite : rien (« il connaît déjà ce tour »). */
    repete: 0,
    /** Offrir une autre nourriture que sa préférée : ce malus, jamais sous 0. */
    autreNourriture: -1,
    /** Un geste ne fait jamais perdre plus d'un flocon. */
    reculeMax: 1,
  },
  /**
   * Adoptions de Givre : un stock qui se recharge (comme les champignons). Le premier passage
   * de la porte trouve le stock plein. Stock vide : la confiance monte quand même, et le Givre
   * prêt attend sur l'île la prochaine recharge.
   */
  adoptions: {
    stockDepart: 2,
    stockMax: 2,
    /** Une adoption revient toutes les 12 h (2 Givre par jour au plus, en régime normal). */
    rechargeMs: 12 * HEURE,
  },
  /** Poupi, le héros de la Neige, caché dans la grotte de glace. Une seule fois par partie. */
  poupi: {
    type: 'poupi' as TypeId,
    /** Givre adoptés (au total) avant que le mur de glace de la grotte fonde. */
    givreAvant: 2,
    /** Jauge plus longue que celle d'un Givre. */
    flocons: 7,
    /**
     * Pas de caractère tiré : Poupi est toujours le même. Offrir avec sa nourriture préférée
     * (le foin) est son geste favori ; il ne recule jamais.
     */
    gains: { parler: 1, offrir: 2, attendre: 1 } as GainsGestes,
    /** Poupi n'utilise pas le stock d'adoptions des Givre. */
    utiliseStockAdoptions: false,
  },
  /** Récompenses d'une adoption (en plus du cochon d'Inde et de sa page du carnet). */
  recompenses: {
    givre: { xp: 25, pieces: 0 },
    poupi: { xp: 100, pieces: 100 },
  },
  /** Rythme des gestes (le menu se rouvre après), pour que chaque geste se voie. */
  tempo: {
    /** Parler et Offrir : petite animation, puis la jauge bouge. */
    gesteMs: 1.5 * SECONDE,
    /** Attendre : le sablier tourne, le Givre s'approche (ou pas). */
    attendreMs: 3 * SECONDE,
  },
  /** Ce que propose le bouton « Offrir » (sous-menu) ; le champignon prend un du stock. */
  nourrituresOffertes: [
    'foin',
    'legumes',
    'granules',
    'champignons-exotiques',
  ] as readonly NourritureId[],
} as const;

/**
 * Un Givre adopté : adulte (sans parents, comme Popcorn et Chocolat), mâle ou femelle selon
 * REPRODUCTION.chanceMale, robe tirée parmi TYPES.givre.visuel.robes, nom tiré dans NOMS_GIVRE
 * (renommable ensuite, REGLES_NOM), besoins à SOINS.depart. Il ne naît jamais à la ferme (source
 * « monde ») : avec un cochon d'Inde de la ferme, ses bébés sont des hybrides (hybrides.ts) ou
 * de la race de l'autre parent ; deux parents Givre donnent un type commun.
 * Noms d'hiver, 100 % originaux.
 */
export const NOMS_GIVRE: readonly string[] = [
  'Glaçon',
  'Frimas',
  'Banquise',
  'Sorbet',
  'Igloo',
  'Grésil',
  'Blizzard',
  'Cristal',
  'Verglas',
  'Moufle',
  'Frisquet',
  'Raclette',
];

/** Éléments du décor de la Neige : consignes pour le rendu Gemini, puis Meshy (`style-foliii`). */
export type DecorNeigeId =
  'porte' | 'ile' | 'grotte' | 'mare' | 'toboggan' | 'sapin' | 'igloo' | 'chemin' | 'pont';

export const DECOR_NEIGE: Readonly<Record<DecorNeigeId, { nom: string; description: string }>> = {
  porte: {
    nom: 'Porte de glace',
    description:
      'Arche ronde en blocs de glace bleu pâle, neige dodue sur le dessus, petits glaçons, ' +
      'tourbillon bleu et blanc au centre, flocon brodé en haut. Posée au bord de la ferme, ' +
      'avec une pancarte en bois et un cadenas « 10 » tant qu’elle est fermée.',
  },
  ile: {
    nom: 'Mont Givre',
    description:
      'Île carrée flottante en dalles de neige feutrée bleu-blanc aux bords arrondis, tranche ' +
      'de glace bleu clair dessous, petits glaçons sur le bord. Même grille que la ferme.',
  },
  grotte: {
    nom: 'Grotte de glace',
    description:
      'Grosse voûte de glace bleu ciel scintillante, entrée ronde et sombre, rochers enneigés ' +
      'autour. Fermée au début par un mur de glace givré qui fond quand elle s’ouvre.',
  },
  mare: {
    nom: 'Mare gelée',
    description: 'Mare ronde en glace bleu lisse et brillante, bord de neige dodu.',
  },
  toboggan: {
    nom: 'Toboggan de glace',
    description:
      'Pente de glace bleu translucide en forme de toboggan doux, paillettes de givre, née de la ' +
      'mare quand Poupi utilise son pouvoir. Les Givre y glissent.',
  },
  sapin: {
    nom: 'Sapin enneigé',
    description: 'Sapin rond en feutrine vert sapin, trois étages dodus couverts de neige.',
  },
  igloo: {
    nom: 'Igloo',
    description: 'Petit igloo en blocs de neige arrondis, entrée en tunnel, joints bleutés.',
  },
  chemin: {
    nom: 'Chemin de neige',
    description:
      'Galets de neige ronds et dodus qui flottent en file entre la ferme et l’île, petits nuages.',
  },
  pont: {
    nom: 'Pont de bois',
    description: 'Petit pont arrondi en bois clair, rambardes rondes, neige sur les poteaux.',
  },
};

/* ============================================================================
 * Textes. Public 10-13 ans : courts, vivants, jamais de punition, pas d'émoji système.
 * Messages : 70 caractères au plus. Libellés : 30 au plus. Boutons : UN seul mot.
 * Modèles : {nom} = « Le Givre » ou « Poupi » en début de phrase (masculins tous les deux),
 * ou le nom d'un Givre adopté ; {n} = un nombre.
 * Vocabulaire : on « apprivoise » et on « adopte », jamais on n'attrape ni on ne capture.
 * ========================================================================== */

export const TEXTES_NEIGE = {
  /** Libellés d'écran et noms accessibles (30 caractères au plus). */
  libelles: {
    /** Nom de l'île (voir rendu NEIGE-B2). */
    ile: 'Mont Givre',
    monde: 'Monde Neige',
    /** Nom accessible du canvas 3D de l'île. */
    scene: 'Mont Givre, monde Neige',
    porte: 'Porte de glace',
    /** Pancarte de la porte fermée. */
    porteVerrouillee: 'Niveau {n}',
    /** Boutons (un seul mot). */
    partir: 'Partir',
    rentrer: 'Rentrer',
    parler: 'Parler',
    offrir: 'Offrir',
    attendre: 'Attendre',
    /** Nom accessible du menu en cercle autour d'un Givre sauvage ou de Poupi. */
    menuGivre: 'Apprivoiser le Givre',
    menuPoupi: 'Apprivoiser Poupi',
    /** Noms accessibles de la jauge de flocons (role="meter"). */
    confianceGivre: 'Confiance du Givre',
    confiancePoupi: 'Confiance de Poupi',
    grotte: 'Grotte de glace',
    /** Nom d'un Givre sauvage (pas encore adopté). */
    givreSauvage: 'Givre sauvage',
    /** Carte plein écran quand Poupi rejoint la ferme (rendu NEIGE-D). */
    poupiConfiance: 'Poupi te fait confiance !',
    /** Fiche d'un Givre adopté (comme « Cadeau de Lulu »). */
    origineAdopte: 'Adopté au Mont Givre',
    /** Adoptions encore possibles maintenant (pastille près de la porte, sur l'île). */
    adoptionsRestantes: 'Givre aujourd’hui : {n}',
  },
  /** La porte de glace, sur la ferme. */
  porte: {
    /** Toucher la porte fermée. */
    verrouillee: 'La porte de glace s’ouvre au niveau {n}. Encore un effort !',
    /** Annonce de Piquou au passage du niveau de déblocage. */
    ouverte: 'Niveau {n} ! La porte de glace s’ouvre sur le Mont Givre !',
    depart: 'En route pour le Mont Givre ! Mets ton écharpe.',
    retour: 'Retour à la ferme. Ah, l’odeur du foin chaud !',
  },
  /** Ce qu'on lit en touchant un Givre la première fois (pour deviner son caractère). */
  humeurs: {
    timide: 'Ce Givre se fait tout petit derrière le sapin. Un timide !',
    curieux: 'Ce Givre penche la tête vers toi. Un curieux !',
    gourmand: 'Ce Givre renifle tes poches. Un gourmand !',
  },
  /** Réactions aux gestes. {nom} = « Le Givre » ou « Poupi ». */
  reactions: {
    parler: {
      adore: '{nom} dresse les oreilles. Ta voix lui plaît beaucoup !',
      aime: '{nom} t’écoute en clignant des yeux.',
      bof: '{nom} regarde ailleurs. Pas d’humeur à papoter.',
      recule: 'Trop de bruit ! {nom} recule d’un petit pas.',
    },
    offrir: {
      adore: 'Crunch crunch ! {nom} adore ce que tu lui offres.',
      aime: '{nom} grignote un bout, poliment.',
      bof: '{nom} renifle et laisse tomber.',
      recule: '{nom} n’a pas faim et recule un peu.',
    },
    attendre: {
      adore: 'Tu ne bouges plus… {nom} s’approche tout seul !',
      aime: '{nom} fait trois pas vers toi. Puis un quatrième.',
      bof: '{nom} bâille. Il attendait autre chose.',
      recule: '{nom} s’impatiente et recule un peu.',
    },
    /** Même geste deux fois de suite. */
    /** Le Givre touché n'est plus sur l'île (déjà adopté, ou ferme mise à jour entre-temps). */
    parti: 'Ce Givre est déjà reparti se promener.',
    dejaFait: '{nom} connaît déjà ce tour. Essaie autre chose !',
    /** Offrir une nourriture qui n'est pas sa préférée (et qui ne donne rien). */
    pasSonTruc: '{nom} renifle… Pas trop son truc. Il préfère autre chose.',
    /** Le bonus du champignon exotique. */
    champignon: 'Un champignon exotique ! {nom} fond comme neige au soleil.',
  },
  /** Adoption d'un Givre. {nom} = son nom tiré dans NOMS_GIVRE. */
  adoption: {
    /** La jauge est pleine et il peut venir. */
    reussie: 'Le Givre te fait confiance ! Il s’appelle {nom}.',
    /** Arrivée à la ferme (Piquou, au retour). */
    bienvenue: 'Bienvenue à la ferme, {nom} ! On te garde un coin au frais.',
    /** Jauge pleine, ferme pleine : il attend sur l'île, sa confiance ne bouge pas. */
    fermePleine: 'Plus de place à la ferme ! Ce Givre t’attend ici, promis.',
    /** Jauge pleine, plus d'adoption pour l'instant ({n} = heures, arrondi au-dessus). */
    plusAujourdhui: 'Les Givre voyagent doucement. Celui-ci viendra dans {n} h.',
    plusAujourdhuiBientot: 'Les Givre voyagent doucement. Celui-ci viendra très vite.',
    /** Toucher un Givre dont la jauge est pleine, quand il peut enfin venir. */
    pret: 'Ce Givre est prêt à te suivre. Touche-le pour l’emmener !',
  },
  /** Poupi et la grotte de glace. */
  poupi: {
    /** Toucher la grotte fermée. */
    grotteFermee: 'Un mur de glace bouche la grotte. On entend grignoter du foin…',
    /** Juste après, combien de Givre il manque ({n}). */
    indiceGivre: 'Adopte encore {n} Givre : ils connaissent le chemin de la grotte.',
    /** Le mur fond (annonce, au moment où le dernier Givre requis est adopté). */
    grotteOuverte: 'Le mur de glace fond ! Quelqu’un bouge dans la grotte…',
    /** Premier toucher de Poupi. */
    apparait: 'C’est Poupi, le héros de la Neige ! Il a l’air méfiant.',
    /** Indice sur son geste favori (Piquou, au premier toucher de Poupi). */
    indiceFoin: 'Psst… Poupi adore le foin. Tout le monde le sait !',
    /** Jauge pleine et place libre : il rejoint la ferme (carte « Poupi te fait confiance ! »). */
    retrouve: 'Poupi te fait confiance ! Il vient vivre à la ferme.',
    /** Son pouvoir de glace, juste après (la mare devient un toboggan). */
    pouvoir: 'Poupi gèle la mare d’un coup : un toboggan pour les Givre !',
    /** Jauge pleine, ferme pleine. */
    fermePleine: 'Poupi te suivrait bien, mais la ferme est pleine.',
    /** Toucher la grotte vide après. */
    grotteVide: 'La grotte est toute calme. Poupi fait la sieste à la ferme.',
  },
  /** Lignes de Piquou. */
  piquou: {
    arrivee: 'Bienvenue au Mont Givre ! Ici, on apprivoise en douceur.',
    conseil: 'Touche un Givre : il file en forêt. À toi de suivre ses traces !',
    conseilRepete: 'Change de geste : le même deux fois de suite, ça ne marche pas.',
    conseilChampignon: 'Un champignon exotique ? Aucun Givre n’y résiste.',
    premierGivre: 'Ton premier Givre ! Une page toute bleue dans le carnet.',
    poupiFerme: 'Poupi est là ! Popcorn et Chocolat lui font une fête.',
  },
  /** Pages du carnet des types de la Neige. */
  carnet: {
    /** Cadenas tant que la porte de glace est fermée ({n} = niveau de déblocage). */
    cadenasNiveau: 'Monde Neige, niveau {n}',
    /** Page cachée, porte ouverte : où chercher. */
    indiceGivre: 'Des Givre sauvages se promènent au Mont Givre.',
    indicePoupi: 'Poupi se cache dans la grotte de glace du Mont Givre.',
  },
} as const;
