/**
 * Contenu du jeu : toutes les données chiffrées vivent ici, jamais ailleurs.
 * Les noms des héros viennent du fils de Fabio : ne jamais les renommer.
 */

export type MondeId = 'neige' | 'volcan' | 'espace' | 'jungle';

export interface Heros {
  id: string;
  nom: string;
  monde: MondeId;
  pouvoir: string;
  /** Couleurs du pelage pour le modèle low-poly (hexadécimal). */
  couleurs: { pelage: string; taches: string };
}

export const HEROS: readonly Heros[] = [
  {
    id: 'mimou',
    nom: 'Mimou',
    monde: 'volcan',
    pouvoir: 'feu',
    couleurs: { pelage: '#d9893b', taches: '#fff4e0' },
  },
  {
    id: 'poupi',
    nom: 'Poupi',
    monde: 'neige',
    pouvoir: 'glace',
    couleurs: { pelage: '#f4f1ea', taches: '#8a5a3c' },
  },
  {
    id: 'popcorn',
    nom: 'Popcorn',
    monde: 'espace',
    pouvoir: 'vol',
    // D'après la photo du vrai Popcorn : poil court et lisse, corps blanc,
    // taches gris-bleu sur le dessus de la tête et autour des yeux, oreilles rosées.
    couleurs: { pelage: '#fbf8f2', taches: '#8e9aae' },
  },
  {
    id: 'chocolat',
    nom: 'Chocolat',
    monde: 'jungle',
    pouvoir: 'nature',
    // Chocolat est une femelle abyssine (poil en rosettes), écaille de tortue :
    // surtout noir/brun foncé, avec des taches roux-orangé (précision de Fabio).
    couleurs: { pelage: '#2e211b', taches: '#c8662a' },
  },
];

export type NourritureId = 'foin' | 'legumes' | 'granules' | 'champignons-exotiques';

export interface Nourriture {
  id: NourritureId;
  nom: string;
  emoji: string;
  /** Points de satiété rendus (sur 100). */
  rassasie: number;
  /** Bonus de bonheur (sur 100). */
  bonheur: number;
  /** Nourriture rare : en stock limité (voir CHAMPIGNONS). */
  rare?: true;
}

/** Les 4 nourritures choisies par le fils de Fabio. Le foin est leur préféré. */
export const NOURRITURES: readonly Nourriture[] = [
  { id: 'foin', nom: 'Foin', emoji: '🌾', rassasie: 25, bonheur: 8 },
  { id: 'legumes', nom: 'Légumes', emoji: '🥕', rassasie: 20, bonheur: 6 },
  { id: 'granules', nom: 'Granulés', emoji: '🥣', rassasie: 35, bonheur: 2 },
  {
    id: 'champignons-exotiques',
    nom: 'Champignons exotiques',
    emoji: '🍄',
    rassasie: 15,
    bonheur: 40,
    rare: true,
  },
];

/** Stock de champignons exotiques : il se recharge tout seul avec le temps. */
export const CHAMPIGNONS = {
  stockDepart: 3,
  stockMax: 3,
  /** Un champignon revient toutes les N heures. */
  rechargeHeures: 2,
} as const;

/** Réglages des soins et du temps qui passe (valeurs sur 100). */
export const SOINS = {
  /** Valeur de départ des besoins d'un nouveau cochon d'Inde (la cabane, elle, part à 100). */
  depart: 80,
  /** Pertes par heure de jeu. */
  satieteParHeure: 15,
  hydratationParHeure: 12,
  propreteParHeure: 10,
  bonheurParHeure: 3,
  /** Le bonheur baisse plus vite si un besoin est sous le seuil. */
  bonheurParHeureSiBesoin: 10,
  seuilBesoin: 30,
  /** Le temps hors-jeu est plafonné : la ferme ne s'effondre pas pendant les vacances. */
  plafondHeures: 8,
  /**
   * Le temps ne fait jamais descendre une valeur sous ce plancher (jamais de punition dure).
   * À 40 partout, la satisfaction reste à 40 : le temps seul ne rend jamais triste (😐 au pire).
   */
  plancher: 40,
  /** Au-dessus de ce niveau, le cochon d'Inde n'a plus faim (ou plus soif). */
  seuilRassasie: 95,
  eau: { hydratation: 40, bonheur: 2 },
  calin: { bonheur: 8, attenteSecondes: 15 },
  nettoyage: { bonheur: 5 },
  /** En dessous, la cabane est sale. */
  seuilSale: 50,
  /** À partir de ce niveau, la cabane est déjà propre : nettoyer ne sert à rien. */
  seuilPropre: 95,
  /** Poids de chaque besoin dans la satisfaction (total = 1). */
  poids: { satiete: 0.3, hydratation: 0.25, bonheur: 0.3, proprete: 0.15 },
  /** Humeur : content à partir de `content`, bof à partir de `bof`, sinon triste. */
  humeur: { content: 65, bof: 40 },
} as const;

export const VISAGES = { content: '😊', bof: '😐', triste: '😟' } as const;

/**
 * Règle d'écriture : jamais d'adjectif accordé après `{nom}` (on ne connaît pas le genre).
 * Textes de Piquou, le cactus kawaii mascotte (nom validé par Fabio), et des réactions. Courts, gentils, lisibles par un enfant.
 * `{nom}` est remplacé par le nom du cochon d'Inde.
 */
/**
 * Tous les textes du jeu. Public : 10-13 ans (décision de Fabio, 11 décembre 2026).
 * Ton : gentil, vivant, un peu d'humour, phrases courtes (70 caractères au plus).
 * Jamais d'adjectif accordé après {nom} (Mimou et Poupi n'ont pas forcément le même genre).
 * Certains morceaux sont vérifiés par les tests e2e (« Bonjour ! Je suis Piquou le cactus »,
 * « petit creux », « couic couic », « ventre plein », « déjà toute propre »...) et par
 * game-core (« Glou glou ! {nom} a bien bu. ») : les changer demande de changer ces tests.
 */
export const TEXTES = {
  /** Piquou, le cactus kawaii mascotte (nom validé par Fabio). */
  nomCactus: 'Piquou',
  cactus: {
    bienvenue: 'Bonjour ! Je suis Piquou le cactus 🌵 Mimou et Poupi t’attendaient !',
    retour: 'Bonjour, te revoilà ! Mimou et Poupi guettaient la porte 🌵',
    faim: '{nom} a un petit creux. Le foin, c’est le plat du jour ! 🌾',
    soif: '{nom} a soif. Le bar à eau est ouvert ! 💧',
    sale: 'Ça commence à sentir le vieux foin ici… Un coup de balai ? 🧹',
    triste: '{nom} a le moral en baisse. Un câlin, ça répare tout 🤗',
    toutVaBien: 'Ferme au top, tout le monde est heureux. Bien joué ! 🎉',
  },
  reactions: {
    mange: 'Crunch crunch ! {nom} se régale.',
    mangeFoin: 'Du foin ! {nom} en mangerait matin, midi et soir 🌾',
    mangeChampignon: '{nom} fait des bonds de kangourou ! Magique ✨',
    boit: 'Glou glou ! {nom} a bien bu.',
    calin: '{nom} fait « couic couic » : c’est son merci 💕',
    nettoye: 'Tout propre ! La cabane brille comme un sou neuf ✨',
    plusFaim: '{nom} a le ventre plein. Plus une miette ne rentre ! 😊',
    plusSoif: '{nom} n’a plus soif. Merci quand même ! 😊',
    calinTropTot: '{nom} a adoré ce câlin 💕 Encore un dans un petit moment !',
    plusDeChampignons: 'Plus de champignons ! Le prochain pousse en cachette 🍄',
    dejaPropre: 'La cabane est déjà toute propre ! Ton balai peut souffler.',
  },
  /**
   * Libellés de l'écran (boutons, jauges, noms accessibles). 30 caractères au plus.
   * Remplace apps/web/src/ui/libelles.ts. Les noms accessibles sont utilisés par les
   * tests e2e : ne pas les changer sans prévenir le testeur.
   * Modèles : {nom} = nom du cochon d'Inde, {n} = un nombre.
   */
  interface: {
    titre: 'Guinea Pig Foliii',
    /** Nom accessible du canvas 3D. */
    scene: 'La prairie de Mimou et Poupi',
    /** Nom accessible de la bulle de Piquou (role="status"). */
    cactus: 'Le cactus',
    /** Bouton rond (avatar) qui rouvre la bulle de Piquou. */
    boutonCactus: 'Piquou',
    /** Nom accessible du message de réaction (role="status"). */
    reaction: 'Réaction',
    choixCochon: 'Choisis un cochon d’Inde',
    panneau: 'Soins',
    /** Nom accessible du menu en cercle autour d'un cochon d'Inde. */
    menuCochon: 'Soins de {nom}',
    nourritures: 'À manger',
    soins: 'Soigner',
    eau: 'Eau',
    calin: 'Câlin',
    nettoyer: 'Nettoyer',
    fermer: 'Fermer',
    recentrer: 'Recentrer',
    /** Texte visible (court) du bouton des champignons exotiques. */
    champis: 'Champignons',
    /** Description du stock (aria-describedby), ex. « 3 en stock ». */
    enStock: '{n} en stock',
    /** Noms accessibles des jauges (role="meter"). */
    jauges: {
      sante: 'Santé de {nom}',
      satiete: 'Satiété de {nom}',
      eau: 'Eau de {nom}',
      bonheur: 'Bonheur de {nom}',
      cabane: 'Propreté de la cabane',
    },
    /** Titres visibles des jauges (mots d'enfant). */
    titresJauges: {
      sante: 'Santé',
      satiete: 'Ventre',
      eau: 'Eau',
      bonheur: 'Bonheur',
      cabane: 'Cabane',
    },
    emojis: {
      cactus: '🌵',
      satiete: '🥕',
      eau: '💧',
      bonheur: '❤️',
      cabane: '🏠',
      calin: '🤗',
      nettoyer: '🧹',
      fermer: '✖️',
      recentrer: '🎯',
      /** Action conseillée par Piquou. */
      conseil: '✨',
      /** Cochon d'Inde choisi. */
      choisi: '✓',
      /** Jauge basse (signe doux, en plus de la couleur). */
      bas: '!',
      champiPlein: '🍄',
    },
    /** Émojis qui s'envolent au-dessus du cochon d'Inde dans la scène. */
    animations: { eau: '💧', calin: '💕', nettoyer: '✨' },
  },
} as const;

/**
 * Popcorn et Chocolat sont les vrais cochons d'Inde du fils de Fabio : les plus rares et
 * les plus importants du jeu (héros, soin du détail, portraits spéciaux).
 */
export const HEROS_PREFERES = ['popcorn', 'chocolat'] as const;

/**
 * @deprecated Ancien réglage de la Phase 0, remplacé par SOINS. Retiré par la tâche gameplay J1.
 */
export const TEMPS = {
  faimParHeure: 6,
  plafondHeures: 8,
  seuilFaim: 30,
} as const;
