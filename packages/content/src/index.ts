/**
 * Contenu du jeu : toutes les données chiffrées vivent ici, jamais ailleurs.
 * Les noms des héros viennent du fils de Fabio : ne jamais les renommer.
 */

/* J3 : marché du village, achats, niveaux, envies, quêtes (voir marche.ts). */
export * from './marche';
export * from './quetesDuJour';

/* Les jeux de la collection Foliii et leur page de choix (voir jeux.ts). */
export * from './jeux';
export * from './champions';
/* L'album d'autocollants, commun à tous les jeux. */
export * from './autocollants';
/* Le cadeau du jour, commun à tous les jeux. */
export * from './cadeauJour';
export * from './invitation';
export * from './lettres';
export * from './notifications';
export * from './defis';
export * from './statistiques';
export * from './parents';
export * from './plantages';
export * from './accueil';
/* Popcorn Pop : loto du jour et bouquet (voir pop.ts). */
export * from './pop';

/* J4 : comptes, sauvegarde, avis et administration (voir compte.ts). */
export * from './compte';

/* J3 : placement libre des objets sur la grille de la ferme (voir placement.ts). */
export * from './placement';
import { traduire, traduireListe } from '@foliii/langues';
import { TEXTES_COMPTE } from './compte';

/* Maison en modules : chambre, cuisine, salle de jeu, tunnels, étages (voir maison.ts). */
export * from './maison';

/* Extensions de la ferme : des bandes de terrain sur un côté entier (voir extensions.ts). */
export * from './extensions';

/* Coin des aventures : place des cristaux et course déplaçables (voir aventures.ts). */
export * from './aventures';
/* Mini-jeu « La course » (voir course.ts). */
export * from './course';
/* Potager et verger : légumes, arbres, fruits et panier (voir cultures.ts). */
export * from './cultures';

/* J5 : les copains (amis, cadeaux, émojis, classement ; voir amis.ts). */
export * from './amis';
export * from './amisPortail';

/* J7 : le chemin de la Neige (Mont Givre, Givre sauvages, Poupi ; voir neige.ts). */
export * from './neige';
/* L'aventure du Mont Givre : pistes, approche, bon moment, glissade de Poupi. */
export * from './aventureNeige';
export * from './mondes';
export * from './volcan';
export * from './jungle';
export * from './espace';
/* Les hybrides : un par race et par monde, et un par duo de mondes (voir hybrides.ts). */
export * from './hybrides';
import { RECETTES_HYBRIDES, TYPES_HYBRIDES } from './hybrides';
/* Mini-jeu : cache-cache avec Chocolat dans la ferme (voir cacheCache.ts). */
export * from './cacheCache';
/* Tutoriel : premiers pas, cartes « Nouveau ! », guide de Piquou (voir tutoriel.ts). */
export * from './tutoriel';
/* Piquou touché dans la ferme, sa carte « Quoi de neuf ? » et le bouton Courrier (courrier.ts). */
export * from './courrier';

export type MondeId = 'neige' | 'volcan' | 'espace' | 'jungle';

export type SexeId = 'male' | 'femelle';

export interface Heros {
  id: string;
  nom: string;
  monde: MondeId;
  pouvoir: string;
  /** Popcorn mâle et Chocolat femelle (décision de Fabio, contrat J2). */
  sexe: SexeId;
  /** Couleurs du pelage pour le modèle low-poly (hexadécimal). */
  couleurs: { pelage: string; taches: string };
}

export const HEROS: readonly Heros[] = [
  {
    id: 'mimou',
    sexe: 'femelle',
    nom: 'Mimou',
    monde: 'volcan',
    pouvoir: 'feu',
    couleurs: { pelage: '#d9893b', taches: '#fff4e0' },
  },
  {
    id: 'poupi',
    sexe: 'male',
    nom: 'Poupi',
    monde: 'neige',
    pouvoir: 'glace',
    couleurs: { pelage: '#f4f1ea', taches: '#8a5a3c' },
  },
  {
    id: 'popcorn',
    sexe: 'male',
    nom: 'Popcorn',
    monde: 'espace',
    pouvoir: 'vol',
    // D'après la photo du vrai Popcorn : poil court et lisse, corps blanc,
    // taches gris-bleu sur le dessus de la tête et autour des yeux, oreilles rosées.
    couleurs: { pelage: '#fbf8f2', taches: '#8e9aae' },
  },
  {
    id: 'chocolat',
    sexe: 'femelle',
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
  /**
   * Comptée dans le garde-manger (GARDE_MANGER, cultures.ts) : on ne la donne que si on en a,
   * et chaque repas en retire une. Sans ce drapeau (le foin) : gratuite et à volonté.
   */
  comptee?: true;
  /**
   * Retirée du menu du cochon d'Inde (19 décembre 2026) : l'identifiant reste pour les vieilles
   * sauvegardes et pour `TYPES[].nourriturePreferee` (le carnet dit « Légumes »), mais on ne la
   * donne plus. Les vrais légumes du garde-manger (LEGUMES) la remplacent.
   */
  retireeDuMenu?: true;
}

/**
 * Les 4 nourritures choisies par le fils de Fabio. Le foin est leur préféré, et il est gratuit à
 * volonté (décision de Fabio, 19 décembre 2026). Les granulés sont comptés (sac de 10 au
 * garde-manger). « Légumes » n'est plus dans le menu : on donne de vraies carottes, salades et
 * pissenlits du garde-manger (LEGUMES, cultures.ts).
 */
export const NOURRITURES: readonly Nourriture[] = traduireListe([
  { id: 'foin', nom: 'Foin', emoji: '🌾', rassasie: 25, bonheur: 8 },
  { id: 'legumes', nom: 'Légumes', emoji: '🥕', rassasie: 20, bonheur: 6, retireeDuMenu: true },
  { id: 'granules', nom: 'Granulés', emoji: '🥣', rassasie: 35, bonheur: 2, comptee: true },
  {
    id: 'champignons-exotiques',
    nom: 'Champignons exotiques',
    emoji: '🍄',
    rassasie: 15,
    bonheur: 40,
    rare: true,
  },
]);

/** Stock de champignons exotiques : il se recharge tout seul avec le temps. */
export const CHAMPIGNONS = {
  stockDepart: 3,
  stockMax: 3,
  /** Un champignon revient toutes les N heures. */
  rechargeHeures: 2,
} as const;

/**
 * La serre à champignons (achat du niveau 23) : un champignon exotique y pousse toutes les
 * `pousseHeures`, jeu fermé compris, jusqu'à `max` qui attendent. Un toucher les cueille tous ; ils
 * s'ajoutent au stock, même au-delà de CHAMPIGNONS.stockMax. Rien ne se perd si on tarde.
 */
export const SERRE = {
  /** Autant que de places dessinées dans la serre. */
  max: 3,
  pousseHeures: 3,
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
 * Tous les textes du jeu. Public : 10-13 ans (décision de Fabio, 11 décembre 2026).
 * Ton : gentil, vivant, un peu d'humour, phrases courtes (70 caractères au plus).
 * Jamais d'adjectif accordé après {nom} : Popcorn est un mâle, Chocolat une femelle, et les
 * bébés sont des deux sexes.
 * Certains morceaux sont vérifiés par les tests e2e (« Bonjour ! Je suis Piquou le cactus »,
 * « petit creux », « ronronner », « plus faim », « déjà toute propre », « Re-bonjour »...) et par
 * game-core (texte de `boit`) : les changer demande de changer ces tests.
 */
export const TEXTES = traduire({
  /** Piquou, le cactus kawaii mascotte (nom validé par Fabio). */
  nomCactus: 'Piquou',
  cactus: {
    bienvenue: 'Bonjour ! Je suis Piquou le cactus 🌵. Voici Popcorn et Chocolat !',
    retour: 'Re-bonjour ! Popcorn et Chocolat t’attendaient près de la porte 🌵',
    faim: '{nom} a un petit creux. Le foin est servi à volonté 🌾',
    soif: '{nom} a soif. Le bar à eau est ouvert ! 💧',
    sale: 'Ça commence à sentir le vieux foin ici… Un coup de balai ? 🧹',
    triste: '{nom} s’ennuie un peu. Un câlin, peut-être ? 🤗',
    toutVaBien: 'Tout le monde va bien. Belle gestion de ferme !',
    /** Pour ce qui n'existe pas encore (annonces). */
    bientot: 'Bientôt ! Ça se prépare en coulisses 🌵',
  },
  reactions: {
    mange: '{nom} attaque son repas sans perdre une seconde.',
    mangeFoin: 'Du foin frais : le grand classique de {nom} 🌾',
    mangeChampignon: 'Champignon exotique ! {nom} passe en mode turbo ⚡',
    boit: '{nom} vide la moitié du bol d’eau d’un coup.',
    calin: '{nom} se met à ronronner. Traduction : merci.',
    nettoye: 'Cabane propre : litière neuve, odeur réglée ✨',
    plusFaim: '{nom} n’a plus faim pour l’instant. Repasse plus tard.',
    plusSoif: '{nom} n’a plus soif pour l’instant.',
    calinTropTot: '{nom} sort d’un câlin. Laisse-lui un peu d’air.',
    plusDeChampignons: 'Plus de champignons. Le prochain pousse en ce moment 🍄',
    dejaPropre: 'La cabane est déjà toute propre. Rien à faire ici.',
  },
  /**
   * Libellés de l'écran (boutons, jauges, noms accessibles). 30 caractères au plus.
   * Remplace apps/web/src/ui/libelles.ts. Les noms accessibles sont utilisés par les
   * tests e2e : ne pas les changer sans prévenir le testeur.
   * Modèles : {nom} = nom du cochon d'Inde, {n} = un nombre.
   */
  interface: {
    titre: 'Popcorn Farm',
    /** Nom accessible du canvas 3D. */
    scene: 'Prairie de Popcorn et Chocolat',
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
    /* --- J2 : naissances et carnet --- */
    /* --- J2+ : le nid à préparer (menu en cercle au toucher du nid) --- */
    /** Action du menu du nid : lance un mini-défi puis prépare le nid. */
    preparerNid: 'Préparer le nid',
    /** Action du menu du nid préparé : il redevient plat (gratuit). */
    defaireNid: 'Défaire le nid',
    /** Noms accessibles du nid selon son état (en plus de `nid`). */
    etatsNid: {
      plat: 'Nid douillet tout plat',
      prepare: 'Nid douillet préparé',
      dore: 'Nid douillet doré',
      occupe: 'Sieste au nid douillet',
    },
    /** Entrée du « + » et titre de l'écran du carnet. */
    carnet: 'Carnet',
    /** Section du carnet (identifiant de code « recettes », à l'écran « secrets »). */
    recettes: 'Secrets',
    /** Nom d'une page encore jamais obtenue (silhouette). */
    inconnu: '???',
    /** Titre de la petite grille des pages encore cachées du carnet. */
    aDecouvrir: '{n} à découvrir',
    /** Modèle d'un secret découvert, ex. « Américain + Abyssin ». */
    recette: '{a} + {b}',
    completion: '{n} % du carnet',
    /** Nombre d'exemplaires obtenus d'un type. */
    obtenus: 'Obtenus : {n}',
    rarete: 'Rareté',
    monde: 'Monde',
    nourriturePreferee: 'Favori',
    donnerNom: 'Donner un nom',
    nomHasard: 'Nom au hasard',
    /** Champ de saisie du nom (nom accessible). */
    champNom: 'Nom du bébé',
    valider: 'Valider',
    /** Fiche d'un cochon d'Inde (nom accessible). */
    fiche: 'Fiche de {nom}',
    bebe: 'Bébé',
    adulte: 'Adulte',
    /** Nom accessible du nid douillet dans la scène. */
    nid: 'Le nid douillet',
    /** Page spéciale de Popcorn et Chocolat. */
    pageHeros: 'Héros',
    emojis: {
      /* J2 */
      /** J2+ : menu du nid. */
      preparerNid: '✨',
      defaireNid: '🧹',
      carnet: '📖',
      de: '🎲',
      crayon: '✏️',
      nid: '🪺',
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
      construire: '🔨',
      perou: '✈️',
    },
    /** Émojis qui s'envolent au-dessus du cochon d'Inde dans la scène. */
    animations: {
      eau: '💧',
      calin: '💕',
      nettoyer: '✨',
      naissance: '🍼',
      /** J2+ : le duo dort au nid (seule animation du duo pendant la sieste). */
      sieste: '💤',
    },
    /* --- Écran (repris de apps/web/src/ui/textes.ts par l'agent interface, J2) --- */
    /** Bouton des réglages en haut à droite (nom accessible et titre du panneau). */
    reglages: 'Menu',
    mouvementsReduits: 'Calme',
    /** Gros bouton « + » en bas à droite (nom accessible). */
    plus: 'Plus d’actions',
    construire: 'Construire',
    /** Bouton de Piquou en haut à gauche : il ouvre l'aide des gestes. */
    aide: 'Aide de Piquou',
    aideTitre: 'Comment jouer ?',
    fermerAide: 'Fermer l’aide',
    /** Groupe caché (clavier, lecteur d'écran) : la cabane et son ménage. */
    cabane: 'La cabane',
    /* --- J2 : fiche du cochon d'Inde, nom, Pérou --- */
    /** Fiche d'un parent pendant la naissance. */
    auNid: 'Au nid douillet',
    /** Bouton court de la fiche (avion), quand la cabane est pleine. */
    perou: 'Pérou',
    /** Nom accessible du bouton et titre de la confirmation. */
    vacancesPerou: 'Vacances au Pérou',
    perouOui: 'Partir',
    perouNon: 'Rester',
    annuler: 'Annuler',
    /** Sous le champ du nom. */
    nomAide: '2 à 12 lettres',
    /* --- J2 : carnet --- */
    pages: 'Pages',
    fermerCarnet: 'Fermer le carnet',
    retourPages: 'Retour',
    /** Pastille d'une page débloquée depuis la dernière visite du carnet. */
    nouveau: 'Nouveau !',
    /** Nombre obtenu sur une vignette, ex. « ×3 ». */
    compte: '×{n}',
    /** Nom accessible d'une page encore cachée. */
    pageCachee: 'Page cachée ({nom})',
    /** Nom accessible d'un secret du carnet, ex. « Américain + Abyssin = Couronné ». */
    recetteComplete: '{a} + {b} = {c}',
    /* --- J2+ : cartes postales du Pérou, bilan d'absence, sons --- */
    /** Onglet du carnet : les cartes postales reçues. */
    cartes: 'Cartes',
    /** Nombre de cartes reçues sur toutes les cartes possibles. */
    cartesRecues: '{n}/{total} cartes',
    /** Carte reçue (nom accessible), ex. « Machu Picchu, de Pistache ». */
    carteDe: '{lieu}, de {nom}',
    /** Nom accessible du cadenas d'une page (en plus de « Monde Neige, bientôt »). */
    cadenas: 'Verrouillé',
    /** Réglages : la section des sons (volumes, choix de la musique). */
    sons: 'Sons',
    /** Réglage : volume des effets (gestes, cochons d'Inde). */
    effets: 'Son',
    /** Réglage : musique de fond. */
    musique: 'Musique',
    /** Réglage : la liste des morceaux (nom accessible). */
    morceau: 'Morceau',
    /** Carte « Pendant ton absence » (nom accessible et bouton). */
    fermerAbsence: 'Fermer le bilan',
  },
  /**
   * J2+ : la carte « Pendant ton absence », montrée à l'ouverture quand il s'est passé quelque
   * chose (60 caractères au plus par ligne). {duree} = « 3 h » ou « 12 min ».
   */
  absence: {
    titre: 'Pendant ton absence',
    duree: '{duree} sans toi',
    naissanceUn: 'Nouveau bébé : {nom} 🍼',
    naissancePlusieurs: '{n} bébés : {noms} 🍼',
    devientAdulte: '{nom} a grandi',
    devenusAdultes: '{n} bébés ont grandi',
    rareteSurprise: 'Bébé {type} ✨',
    cartePostale: 'Carte de {nom} +1 🍄',
    cartesPostales: '{n} cartes postales +{n} 🍄',
    installation: '{a} et {b} au nid 💤',
    nouvellePage: 'Page : {type} 📖',
    nouvelleRecette: 'Secret : {a} + {b} = {type}',
    complet: 'Prairie complète 🏆',
    /** Bas de la carte. */
    toucher: 'OK',
  },
  /** Aide de Piquou : les gestes du jeu, une ligne chacun (70 caractères au plus). */
  aide: {
    gestes: [
      { emoji: '👆', texte: 'Touche un cochon d’Inde pour t’en occuper' },
      { emoji: '🧹', texte: 'Touche la cabane pour la nettoyer' },
      {
        emoji: '✨',
        texte: 'Touche le nid pour le préparer : tes derniers câlinés y font la sieste',
      },
      { emoji: '🔄', texte: 'Un doigt pour tourner la ferme. Deux doigts pour zoomer' },
    ],
  },
  /**
   * J2 : phrases de Piquou autour des naissances (70 caractères au plus).
   * Modèles : {nom} et {nom2} = noms des parents ou du bébé, {n} = un nombre.
   */
  reproduction: {
    /* --- J2+ : le nid à préparer (voir docs/game-design.md, section 6.5) --- */
    /** Toucher le nid plat (état « vide »). */
    nidPlat: 'Nid tout plat. Prépare-le : tes derniers câlinés y feront la sieste !',
    /**
     * @deprecated Depuis le 12/12, un nid n'est préparé qu'après un mini-défi réussi : il est
     * toujours doré (`nidDore`). Gardé pour les anciennes sauvegardes (nid préparé sans dorure).
     */
    nidPrepare: 'Nid préparé ! Deux copains vont venir y faire la sieste.',
    /** Après le mini-défi réussi : le nid est préparé, et toujours doré (avec le bonus). */
    nidDore: 'Nid doré ! Deux copains vont venir y faire la sieste ✨',
    /** Le joueur sort d'un mini-défi raté avec « Passer » : le nid reste plat. */
    nidPasReussi: 'Le nid attend que tu réussisses le défi. Retente quand tu veux !',
    /** Toucher le nid préparé quand personne ne peut venir : suivi d'une raison. */
    nidAttend: 'Le nid est prêt, mais personne ne vient pour l’instant.',
    /** Raisons de l'attente (une seule, la première qui bloque, dans cet ordre). */
    attenteCabanePleine: 'La cabane est pleine à craquer : plus de place pour des bébés.',
    attentePasAdultes: 'Les petits sont encore des bébés. Patience, ça pousse vite !',
    attentePasContents: 'Il faut des cochons d’Inde bien contents. Un câlin, un bon repas ?',
    attenteEnPause: 'Tout le monde récupère de la dernière portée. Sieste ! 😴',
    attentePasDeCopains: 'Pas de copains possibles pour le nid. Patience, ça viendra !',
    /** Le duo arrive au nid ({a} et {b} = noms). */
    installation: '{a} et {b} font la sieste au nid 💤',
    /** Toucher le nid pendant la sieste. */
    nidSieste: 'Chut, sieste au nid 💤 Bébés dans {n} min',
    nidSiesteBientot: 'Chut, sieste au nid 💤 Bébés dans moins d’une minute !',
    /** Le joueur défait le nid préparé (gratuit). */
    nidDefait: 'Nid défait, tout plat. Tu pourras le repréparer !',
    /** Après une naissance : le nid redevient plat. */
    nidApresNaissance: 'Le nid est tout plat. Prépare-le pour une autre portée !',
    /** Naissance (surprise dans le nid). */
    naissanceUn: 'Surprise dans le nid ! Dis bonjour à {nom} 🍼',
    naissancePlusieurs: 'Surprise dans le nid ! {n} bébés 🍼',
    devientAdulte: 'Le bébé {nom} est maintenant adulte. Que le temps passe vite !',
    nomInvalide: 'Un nom, c’est 2 à 12 lettres, sans chiffres ni signes.',
    nomReserve: 'Ce nom est déjà pris par un héros. Trouve-lui le sien !',
    nomDonne: 'Bienvenue {nom} ! Joli nom, Piquou approuve 🌵',
    /** Vacances au Pérou : seulement par choix du joueur, jamais forcé. */
    perou: '{nom} part au Pérou. Carte postale dans 1 h ✈️',
    /** J2+ : la carte postale arrive ({nom} = le voyageur), avec un champignon. */
    cartePostale: 'Carte postale de {nom} ! +1 champignon 🍄',
    refusPerouHeros: '{nom} reste à la ferme : c’est un héros !',
    refusPerouNid: '{nom} est au nid. Les vacances attendront !',
    nomHeros: '{nom} garde son nom de héros !',
    /** Confirmation du départ au Pérou (jamais par erreur). */
    perouQuestion: '{nom} s’envole pour le Pérou et libère une place. Bon voyage !',
  },
  /** J2 : messages du carnet (70 caractères au plus). {type}, {a}, {b} = noms de types. */
  carnet: {
    nouvellePage: 'Nouvelle page au carnet : {type} ! 📖',
    nouvelleRecette: 'Secret découvert : {a} + {b} = {type} ! 📖',
    rareteSurprise: 'Ooh, un bébé {type} ! Ça n’arrive pas tous les jours ✨',
    complet: 'Toutes les pages de la prairie sont remplies. Bravo ! 🏆',
    /** Page cachée d'un type qui peut naître à la ferme. */
    cacheNaissance: 'Pas encore né à la ferme. Peut-être à la prochaine portée ?',
    /** Page cachée d'un type des mondes ({monde} = nom du monde). */
    cacheMonde: 'Il se cache quelque part dans le monde {monde}.',
    /** J2+ : cadenas sur une page qu'on ne peut pas encore obtenir ({monde} = nom du monde). */
    bientotMonde: 'Monde {monde}, bientôt',
    /** J2+ : carte postale encore en route ({nom} = voyageur, {n} = minutes). */
    carteEnRoute: '✈️ {nom} : carte dans {n} min',
    /** Onglet des cartes postales, vide. */
    aucuneCarte: 'Pas encore de courrier.',
  },
  /** J4 : comptes, sauvegarde, avis et administration (voir compte.ts). */
  compte: TEXTES_COMPTE,
  /** J2 : les deux mini-défis pour préparer le nid (70 caractères au plus). */
  miniDefis: {
    biberon: {
      titre: 'Le biberon',
      consigne: 'Trait au hasard, lait qui accélère : lâche pile au trait !',
      reussi: 'Pile au trait ! Le nid est doré ✨',
      /** Raté : le nid reste plat, l'enfant peut rejouer tout de suite. */
      rate: 'Presque ! Rejoue pour préparer le nid 🍼',
    },
    tri: {
      titre: 'Le tri des légumes',
      consigne: 'Carottes à gauche, salades à droite, pourris à la poubelle !',
      reussi: 'Tri parfait ! Le nid est doré, tu peux ouvrir ton épicerie 🥕',
      /** Raté : le nid reste plat, l'enfant peut rejouer tout de suite. */
      rate: 'Oups, un légume égaré ! Rejoue pour préparer le nid 🥕',
    },
    /** Bouton pour commencer (un seul mot, règle de Fabio). */
    commencer: 'Jouer',
    /** Bouton après un raté : relance le même défi tout de suite (un seul mot). */
    rejouer: 'Rejouer',
    /** Écran des mini-défis (repris de apps/web/src/minigames/textes.ts par l'agent interface). */
    ecran: {
      /**
       * Petit bouton discret pour sortir du défi (compte comme raté) : le nid reste plat,
       * Piquou dit `TEXTES.reproduction.nidPasReussi`. On peut retenter quand on veut.
       */
      passer: 'Passer',
      /** Gros bouton du biberon : on garde le doigt dessus. */
      maintenir: 'Appuie',
      /** Bacs du tri (libellé sous l'icône). */
      gauche: 'Carottes',
      droite: 'Salades',
      /** Poubelle au centre, en bas : pour les légumes pourris. */
      centre: 'Poubelle',
      /** Nom accessible de la zone où arrive le légume (glisser à gauche ou à droite). */
      legume: 'Légume à trier : {nom}. Glisse-le, ou touche un bac.',
      carotte: 'carotte',
      salade: 'salade',
      pourri: 'légume pourri',
      /** Nom accessible de la jauge de temps. */
      temps: 'Temps qui reste',
      /** Nom accessible du compteur de légumes triés. */
      progression: '{n} légumes triés',
      /** Nom accessible de la démonstration. */
      demo: 'Regarde, c’est comme ça !',
      /** Sous le message de fin. */
      continuer: 'Continuer',
      /** Nom accessible du biberon. */
      biberon: 'Biberon rempli à {n} %',
    },
  },
});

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

/* ============================================================================
 * J2 : naissances et carnet (contrat du 11 décembre 2026).
 * Règle pour un enfant : « Deux cochons d'Inde adultes et contents vont au nid :
 * quelques minutes plus tard, des bébés naissent. Certains sont des races nouvelles
 * qui remplissent ton carnet. »
 * ========================================================================== */

/** Le duo de départ (décision de Fabio, 11 décembre 2026) : Popcorn et Chocolat. */
export const DUO_DEPART = ['popcorn', 'chocolat'] as const;

export interface Sexe {
  id: SexeId;
  libelle: string;
  symbole: string;
}

export const SEXES: readonly Sexe[] = traduireListe([
  { id: 'male', libelle: 'Mâle', symbole: '♂' },
  { id: 'femelle', libelle: 'Femelle', symbole: '♀' },
]);

export type RareteId = 'commun' | 'peu-commun' | 'rare' | 'epique' | 'legendaire';

export interface Rarete {
  id: RareteId;
  libelle: string;
  /** Couleur du cadre dans le carnet (palette douce style-foliii). */
  couleur: string;
  /**
   * Chance de base à la naissance, en %. Seules les raretés « surprise » (rare et plus)
   * sont tirées directement ; commun et peu commun = naissance normale (recette ou héritage).
   */
  chance: number;
  /** Tirée au « tirage surprise » avant l'héritage normal. */
  surprise: boolean;
}

/** Du plus courant au plus rare. La somme des chances fait 100. */
export const RARETES: readonly Rarete[] = traduireListe([
  { id: 'commun', libelle: 'Commun', couleur: '#b9ae9f', chance: 75, surprise: false },
  { id: 'peu-commun', libelle: 'Peu commun', couleur: '#8ab933', chance: 20, surprise: false },
  { id: 'rare', libelle: 'Rare', couleur: '#7fb6f5', chance: 3, surprise: true },
  { id: 'epique', libelle: 'Épique', couleur: '#b48ad8', chance: 1.8, surprise: true },
  { id: 'legendaire', libelle: 'Légendaire', couleur: '#e8b84a', chance: 0.2, surprise: true },
]);

/** Monde d'origine affiché dans le carnet. La Prairie est le monde de la ferme du début. */
export type OrigineId = 'prairie' | MondeId;

export const ORIGINES: Readonly<Record<OrigineId, { nom: string; emoji: string }>> = traduireListe({
  prairie: { nom: 'Prairie', emoji: '🌿' },
  neige: { nom: 'Neige', emoji: '❄️' },
  volcan: { nom: 'Volcan', emoji: '🌋' },
  espace: { nom: 'Espace', emoji: '🚀' },
  jungle: { nom: 'Jungle', emoji: '🌴' },
});

export type TypeId =
  | 'americain'
  | 'abyssin'
  | 'couronne'
  | 'teddy'
  | 'rex'
  | 'peruvien'
  | 'sheltie'
  | 'skinny'
  | 'dore'
  | 'popcorn'
  | 'chocolat'
  | 'mimou'
  | 'poupi'
  | 'givre'
  | 'braise'
  | 'comete'
  | 'liane'
  | 'granite'
  | 'bourrasque'
  | 'diademe'
  | 'polaire'
  | 'mammouth'
  | 'avalanche'
  | 'boreal'
  | 'glagla'
  | 'pepite'
  | 'flambeau'
  | 'feufollet'
  | 'bougie'
  | 'bouillotte'
  | 'dragonnet'
  | 'coulee'
  | 'phenix'
  | 'radiateur'
  | 'soleil'
  | 'palmier'
  | 'broussaille'
  | 'nenuphar'
  | 'lichen'
  | 'buisson'
  | 'cascade'
  | 'canopee'
  | 'gecko'
  | 'eldorado'
  | 'satellite'
  | 'nebuleuse'
  | 'jupiter'
  | 'clairdelune'
  | 'asteroide'
  | 'meteore'
  | 'infini'
  | 'martien'
  | 'supernova'
  | 'vapeur'
  | 'edelweiss'
  | 'aurore'
  | 'tropique'
  | 'bolide'
  | 'luciole';

/** Dessins de robe que sait faire scene/variation.ts (pas d'épi pointu : refusé par Fabio). */
export type RobeId =
  'unicolore' | 'bicolore' | 'tricolore' | 'agouti' | 'masque' | 'ceinture' | 'rouan';

/**
 * D'où vient un type :
 * - `naissance` : peut naître à la ferme (héritage, recette ou tirage surprise) ;
 * - `depart` : un héros reçu au début (Popcorn, Chocolat), jamais né d'un croisement ;
 * - `monde` : se trouve dans un monde (plus tard), silhouette dans le carnet en J2 ;
 * - `hybride` : naît à la ferme, mais seulement d'un duo monde × ferme ou de deux mondes
 *   (hybrides.ts), jamais par héritage ni par surprise.
 */
export type SourceType = 'naissance' | 'depart' | 'monde' | 'hybride';

export interface VisuelType {
  /** Robes possibles ; la robe d'un bébé est tirée avec sa graine. */
  robes: readonly RobeId[];
  /** Teintes conseillées (hex), la première est la couleur dominante. Jamais #ffffff. */
  teintes: readonly string[];
  /** Longueur du poil, 0 = presque nu (Skinny), 0,2 = court, 1 = très long. */
  duvet: number;
  /** Poil qui tourne en rosettes rondes et douces (jamais en épi pointu). */
  rosettes?: true;
  /** Une rosette sur le front. */
  couronne?: true;
  /** Étoiles brodées sur le dos, de la deuxième teinte (Comète). */
  etoiles?: true;
  /** Poil frisé ou bouclé. */
  frise?: true;
  /** Consigne courte pour le rendu Gemini puis Meshy (style « jouet en feutrine »). */
  description: string;
}

export interface TypeCochon {
  id: TypeId;
  nom: string;
  rarete: RareteId;
  origine: OrigineId;
  source: SourceType;
  /** Peut-on l'obtenir pendant J2 ? Sinon, silhouette « ??? » dans le carnet. */
  obtenable: boolean;
  /** Une phrase pour le carnet (70 caractères au plus). */
  particularite: string;
  nourriturePreferee: NourritureId;
  /** Au nid, il compte comme cette race (Popcorn = Américain, Poupi = Givre, un hybride = sa race de la ferme). Un mélange de deux mondes n'en a pas. */
  heritage?: TypeId;
  /** Hybride : le ou les mondes dont il porte le manteau (hybrides.ts). */
  mondes?: readonly MondeId[];
  /** Page dorée spéciale dans le carnet. */
  pageDoree?: true;
  visuel: VisuelType;
}

/**
 * Les pages du carnet, dans l'ordre d'affichage. Les vraies races sont de vraies races de
 * cochons d'Inde (un peu éducatif) ; Skinny et Doré sont les surprises de J2.
 */
export const TYPES: readonly TypeCochon[] = traduireListe([
  {
    id: 'americain',
    nom: 'Américain',
    rarete: 'commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Poil court et lisse : le grand classique, toujours bien coiffé.',
    nourriturePreferee: 'foin',
    visuel: {
      robes: ['unicolore', 'bicolore', 'tricolore', 'masque', 'ceinture'],
      teintes: ['#e27a24', '#faf5ee', '#8a5a3c'],
      duvet: 0.2,
      description:
        'Cochon d’Inde rond en feutrine, poil court et lisse, taches orange et blanc cassé.',
    },
  },
  {
    id: 'abyssin',
    nom: 'Abyssin',
    rarete: 'commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Son poil tourne en rosettes : on dirait qu’il sort du lit.',
    nourriturePreferee: 'legumes',
    visuel: {
      robes: ['unicolore', 'bicolore', 'tricolore', 'agouti', 'rouan'],
      teintes: ['#8a5a3c', '#faf5ee', '#2e211b'],
      duvet: 0.4,
      rosettes: true,
      description:
        'Cochon d’Inde rond en feutrine, poil mi-long en rosettes rondes et douces, brun et crème.',
    },
  },
  {
    id: 'couronne',
    nom: 'Couronné',
    rarete: 'commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Une rosette sur le front, comme une petite couronne.',
    nourriturePreferee: 'granules',
    visuel: {
      robes: ['unicolore', 'bicolore', 'ceinture'],
      teintes: ['#f3d9a4', '#faf5ee', '#c8662a'],
      duvet: 0.2,
      couronne: true,
      description:
        'Cochon d’Inde rond en feutrine, poil court crème, une rosette blanche ronde sur le front.',
    },
  },
  {
    id: 'teddy',
    nom: 'Teddy',
    rarete: 'commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Poil court, dense et frisé : une vraie peluche vivante.',
    nourriturePreferee: 'foin',
    visuel: {
      robes: ['unicolore', 'agouti', 'bicolore'],
      teintes: ['#b07a4f', '#d9b48a', '#faf5ee'],
      duvet: 0.3,
      frise: true,
      description:
        'Cochon d’Inde très rond en feutrine bouclette, poil court frisé, agouti caramel.',
    },
  },
  {
    id: 'rex',
    nom: 'Rex',
    rarete: 'peu-commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Poil frisé et rêche, et des oreilles qui tombent un peu.',
    nourriturePreferee: 'granules',
    visuel: {
      robes: ['unicolore', 'agouti', 'rouan'],
      teintes: ['#6b4a3a', '#c9a27e', '#faf5ee'],
      duvet: 0.3,
      frise: true,
      description:
        'Cochon d’Inde rond en feutrine, poil court très frisé brun chocolat, oreilles tombantes.',
    },
  },
  {
    id: 'peruvien',
    nom: 'Péruvien',
    rarete: 'peu-commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'De très longs poils devant les yeux : il voit à travers sa frange.',
    nourriturePreferee: 'legumes',
    visuel: {
      robes: ['unicolore', 'bicolore', 'tricolore'],
      teintes: ['#faf5ee', '#e2b77a', '#8a5a3c'],
      duvet: 1,
      description:
        'Cochon d’Inde en feutrine aux très longs poils lisses qui tombent devant, frange sur les yeux.',
    },
  },
  {
    id: 'sheltie',
    nom: 'Sheltie',
    rarete: 'peu-commun',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Longs poils lisses coiffés vers l’arrière, comme une cape.',
    nourriturePreferee: 'foin',
    visuel: {
      robes: ['unicolore', 'bicolore', 'masque'],
      teintes: ['#4a3b2c', '#e8c89a', '#faf5ee'],
      duvet: 0.8,
      description:
        'Cochon d’Inde en feutrine, longs poils lisses vers l’arrière comme une cape, brun et sable.',
    },
  },
  {
    id: 'skinny',
    nom: 'Skinny',
    rarete: 'rare',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Presque pas de poils : il adore les câlins pour rester au chaud.',
    nourriturePreferee: 'legumes',
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes: ['#f2c2b0', '#8a5a3c'],
      duvet: 0.02,
      description:
        'Cochon d’Inde rond presque sans poils, peau rose pêche toute douce, un peu de duvet sur le nez.',
    },
  },
  {
    id: 'dore',
    nom: 'Doré',
    rarete: 'legendaire',
    origine: 'prairie',
    source: 'naissance',
    obtenable: true,
    particularite: 'Un pelage d’or qui brille au soleil. On dit qu’il porte bonheur.',
    nourriturePreferee: 'champignons-exotiques',
    visuel: {
      robes: ['unicolore'],
      teintes: ['#e8b84a', '#fff1b8'],
      duvet: 0.3,
      description:
        'Cochon d’Inde rond en feutrine dorée qui brille doucement, petites paillettes dans le poil.',
    },
  },
  {
    id: 'popcorn',
    nom: 'Popcorn',
    rarete: 'legendaire',
    origine: 'espace',
    source: 'depart',
    obtenable: true,
    particularite: 'Héros de l’Espace. Il bondit si haut qu’on dirait qu’il vole.',
    nourriturePreferee: 'foin',
    heritage: 'americain',
    pageDoree: true,
    visuel: {
      robes: ['masque'],
      teintes: ['#fbf8f2', '#8e9aae'],
      duvet: 0.2,
      description:
        'Cochon d’Inde blanc en feutrine, poil court, taches gris-bleu sur la tête, oreilles rosées.',
    },
  },
  {
    id: 'chocolat',
    nom: 'Chocolat',
    rarete: 'legendaire',
    origine: 'jungle',
    source: 'depart',
    obtenable: true,
    particularite: 'Héroïne de la Jungle, aux rosettes couleur écaille de tortue.',
    nourriturePreferee: 'legumes',
    heritage: 'abyssin',
    pageDoree: true,
    visuel: {
      robes: ['tricolore'],
      teintes: ['#2e211b', '#c8662a'],
      duvet: 0.4,
      rosettes: true,
      description:
        'Cochon d’Inde abyssin en feutrine, rosettes rondes, brun très foncé et taches roux-orangé.',
    },
  },
  {
    id: 'mimou',
    nom: 'Mimou',
    rarete: 'legendaire',
    origine: 'volcan',
    source: 'monde',
    obtenable: false,
    particularite: 'Héroïne du Volcan, maîtresse du feu. Où se cache-t-elle ?',
    nourriturePreferee: 'granules',
    heritage: 'braise',
    visuel: {
      robes: ['bicolore'],
      teintes: ['#d9893b', '#fff4e0'],
      duvet: 0.2,
      description: 'Cochon d’Inde orange et crème en feutrine, petites flammes douces sur le dos.',
    },
  },
  {
    id: 'poupi',
    nom: 'Poupi',
    rarete: 'legendaire',
    origine: 'neige',
    source: 'monde',
    obtenable: false,
    particularite: 'Héros de la Neige, maître de la glace. Où se cache-t-il ?',
    nourriturePreferee: 'foin',
    heritage: 'givre',
    visuel: {
      robes: ['bicolore'],
      teintes: ['#f4f1ea', '#8a5a3c'],
      duvet: 0.3,
      description:
        'Cochon d’Inde crème et caramel en feutrine, liseré blanc sur le nez, flocons bleus brodés sur le dos.',
    },
  },
  {
    id: 'givre',
    nom: 'Givre',
    rarete: 'epique',
    origine: 'neige',
    source: 'monde',
    obtenable: false,
    particularite: 'Un pelage bleu glacé qui scintille comme la neige au soleil.',
    nourriturePreferee: 'legumes',
    visuel: {
      robes: ['unicolore', 'rouan'],
      teintes: ['#bfe3f7', '#faf5ee'],
      duvet: 0.4,
      description:
        'Cochon d’Inde rond en feutrine bleu glacé, petits flocons blancs brodés sur le dos, ventre plus clair.',
    },
  },
  {
    id: 'braise',
    nom: 'Braise',
    rarete: 'epique',
    origine: 'volcan',
    source: 'monde',
    obtenable: false,
    particularite: 'Un pelage roux flamboyant, toujours bien au chaud.',
    nourriturePreferee: 'granules',
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes: ['#d35b45', '#f2a03d'],
      duvet: 0.3,
      description: 'Cochon d’Inde rond en feutrine rouge-orangé, dégradé doré comme des braises.',
    },
  },
  {
    id: 'comete',
    nom: 'Comète',
    rarete: 'epique',
    origine: 'espace',
    source: 'monde',
    obtenable: false,
    particularite: 'Un pelage étoilé, comme un petit bout de ciel de nuit.',
    nourriturePreferee: 'champignons-exotiques',
    visuel: {
      robes: ['unicolore'],
      teintes: ['#3d4a7a', '#fff1b8'],
      duvet: 0.3,
      etoiles: true,
      description: 'Cochon d’Inde rond en feutrine bleu nuit, petites étoiles jaune pâle brodées.',
    },
  },
  {
    id: 'liane',
    nom: 'Liane',
    rarete: 'epique',
    origine: 'jungle',
    source: 'monde',
    obtenable: false,
    particularite: 'Un pelage vert feuillu, parfait pour jouer à cache-cache.',
    nourriturePreferee: 'legumes',
    visuel: {
      robes: ['bicolore', 'agouti'],
      teintes: ['#8ab933', '#5e8a2b'],
      duvet: 0.5,
      description:
        'Cochon d’Inde rond en feutrine vert tendre, petites feuilles douces dans le poil.',
    },
  },
  ...TYPES_HYBRIDES,
]);

export interface Recette {
  /** Ordre sans importance : A × B = B × A. Un héros compte comme sa race d'héritage. */
  parents: readonly [TypeId, TypeId];
  resultat: TypeId;
  /** Chance par bébé, en %, quand aucune surprise n'a eu lieu. */
  chance: number;
}

/**
 * Les croisements à découvrir. Popcorn × Chocolat = Américain × Abyssin : la première
 * recette marche dès la première portée ; les deux suivantes demandent un bébé Couronné
 * devenu adulte, avec Popcorn ou Chocolat.
 */
export const RECETTES: readonly Recette[] = [
  { parents: ['americain', 'abyssin'], resultat: 'couronne', chance: 30 },
  { parents: ['couronne', 'americain'], resultat: 'sheltie', chance: 40 },
  { parents: ['couronne', 'abyssin'], resultat: 'peruvien', chance: 40 },
  { parents: ['teddy', 'abyssin'], resultat: 'rex', chance: 40 },
  ...RECETTES_HYBRIDES,
];

/**
 * Réglages des naissances. Pourcentages de 0 à 100, durées en minutes de temps réel.
 * Ordre du tirage pour chaque bébé (voir docs/game-design.md, section 6.5) :
 * 1. tirage surprise (rare et plus, chances de RARETES × bonus) ;
 * 2. sinon recette du duo (chance de la recette) ;
 * 3. sinon héritage : `chancePeuCommun` % d'un type peu commun au hasard, sinon
 *    `chanceAutreCommun` % d'un autre type commun, sinon la race d'un parent.
 */
export const REPRODUCTION = {
  /** Un bébé devient adulte au bout de 20 min. */
  adulteMinutes: 20,
  /** Temps passé au nid avant la naissance. */
  gestationMinutes: 3,
  /** Repos des deux parents après une naissance. */
  pauseMinutes: 12,
  /** Nombre de cochons d'Inde au plus dans la cabane (J3 l'agrandira). */
  capaciteCabane: 8,
  /** Une seule naissance à la fois (un seul nid). */
  nids: 1,
  /**
   * J2+ : le nid préparé accueille en priorité le mâle et la femelle câlinés il y a moins
   * de ce temps (le câlin le plus récent gagne) ; sinon le duo le plus content.
   */
  invitationCalinMinutes: 10,
  /** Les deux parents doivent être au moins « contents » (SOINS.humeur.content). */
  seuilSatisfaction: SOINS.humeur.content,
  /** Taille de portée : chances en % (somme 100). Coupée pour ne pas dépasser la cabane. */
  portee: [
    { bebes: 1, chance: 55 },
    { bebes: 2, chance: 35 },
    { bebes: 3, chance: 10 },
  ],
  porteeMax: 3,
  /** Si les deux parents sont « très contents », les chances surprise sont multipliées. */
  tresContent: { seuil: 85, multiplicateurSurprise: 1.25 },
  /**
   * Mini-défi réussi en préparant le nid (nid doré) : chances surprise multipliées, et chance
   * d'un bébé de plus. Depuis le 12/12 (règle de Fabio), raté = on rejoue et le nid reste
   * plat : tout nid préparé a ce bonus (multiplicateur baissé de 1,5 à 1,25 en conséquence).
   */
  miniDefiReussi: { multiplicateurSurprise: 1.25, chanceBebeEnPlus: 50 },
  /** Les chances surprise ne dépassent jamais ce total (en %), bonus compris. */
  plafondSurprise: 25,
  /**
   * Rareté surprise sans type obtenable (épique en J2) : `false` = la surprise n'a pas lieu,
   * naissance normale (recette ou héritage). `true` = on prendrait la rareté du dessous.
   */
  repliRarete: false,
  /** Chance (en %) qu'un bébé soit un mâle. */
  chanceMale: 50,
  /** Type donné à un cochon d'Inde dont le type n'existe plus (vieille sauvegarde). */
  typeRepli: 'americain' as TypeId,
  heritage: {
    /**
     * J2+ : chance (en %) d'un type peu commun obtenable au hasard (Rex, Péruvien, Sheltie),
     * tirée en premier dans l'héritage : le peu commun reste plus fréquent que le rare.
     */
    chancePeuCommun: 10,
    /** Petite chance d'un autre type commun que ceux des parents. */
    chanceAutreCommun: 15,
  },
  /** Taille d'un nouveau-né (1 = adulte) ; il grandit jusqu'à 1 en `adulteMinutes`. */
  tailleBebe: 0.55,
  /**
   * Hors-jeu : la naissance en cours se termine et les bébés grandissent en temps réel,
   * sans plafond utile (tout est plus court que SOINS.plafondHeures). Un nid préparé
   * accueille au plus une portée pendant l'absence, jamais plus que la place de la cabane.
   */
  horsJeu: { naissancesMaxParNid: 1 },
} as const;

/** Règles du nom d'un bébé (bouton crayon). */
export const REGLES_NOM = {
  longueurMin: 2,
  longueurMax: 12,
  /** Lettres seulement (accents compris), pas de chiffre, d'espace ni de signe. */
  motif: /^\p{L}+$/u,
  /** Noms des héros et de Piquou : refusés gentiment (TEXTES.reproduction.nomReserve). */
  reserves: ['Mimou', 'Poupi', 'Popcorn', 'Chocolat', 'Piquou'],
} as const;

/** Noms au hasard du bouton « dé » (et nom par défaut d'un bébé). 100 % originaux. */
export const NOMS_BEBES: readonly string[] = [
  'Biscotte',
  'Noisette',
  'Pistache',
  'Gribouille',
  'Patapouf',
  'Brioche',
  'Crumble',
  'Cacahuète',
  'Pompon',
  'Frimousse',
  'Guimauve',
  'Tartine',
  'Croquette',
  'Bidule',
  'Zigzag',
  'Pirouette',
  'Flocon',
  'Grignote',
  'Plumeau',
  'Radis',
  'Cornichon',
  'Bouboule',
  'Turbo',
  'Paillette',
  'Myrtille',
  'Fripouille',
  'Bretzel',
  'Galipette',
  'Gaufrette',
  'Clafoutis',
  'Praline',
  'Tapioca',
  'Coquillette',
  'Ravioli',
  'Muffin',
  'Wasabi',
  'Kiwi',
  'Vermicelle',
  'Truffe',
  'Moustique',
  'Nougatine',
  'Petitpois',
];

/** J2+ : les deux mini-défis lancés pour préparer le nid (un des deux au hasard). */
export const MINI_DEFIS = {
  /**
   * Biberon (retour de Fabio, 12/12 : plus dur pour les 10-13 ans).
   * Règle : on garde le doigt appuyé, le lait monte de plus en plus vite ; on lâche pile au trait.
   * Un seul biberon, un seul essai : lâcher = verdict.
   */
  biberon: {
    /** Temps pour finir, en secondes (au-delà, on juge le niveau atteint). */
    dureeSecondes: 11,
    /** Le trait est placé au hasard (graine de la partie) entre traitMin et traitMax (fraction du biberon). */
    traitMin: 0.45,
    traitMax: 0.85,
    /**
     * Le lait accélère : vitesse (fraction du biberon par seconde) = vitesseDebut quand le biberon
     * est vide, vitesseFin quand il est plein, en ligne droite entre les deux selon le niveau.
     * Vide → trait à 0,85 en 2,3 s ; vitesse au trait : 0,43/s (trait bas) à 0,63/s (trait haut).
     */
    vitesseDebut: 0.2,
    vitesseFin: 0.7,
    /** Écart accepté autour du trait (fraction du biberon) : fenêtre de 0,16 s à 0,23 s. */
    tolerance: 0.05,
    /** Trait de la démonstration (le trait de la partie vient de traitMin/traitMax). */
    trait: 0.65,
  },
  /**
   * Tri des légumes (retour de Fabio, 12/12 : plus dur).
   * Règle : les légumes descendent sur un tapis qui accélère ; carottes à gauche, salades à droite,
   * légumes pourris dans la poubelle au centre. Un légume qui arrive en bas sans être trié = erreur.
   */
  tri: {
    /** Temps total, en secondes. */
    dureeSecondes: 12,
    /** Légumes de la partie, pourris compris (le reste : moitié carottes, moitié salades). */
    legumes: 12,
    /** Nombre de légumes pourris, tiré avec la graine entre min et max (inclus). */
    pourris: { min: 2, max: 3 },
    /** Aucun pourri parmi les premiers légumes : on comprend le jeu avant la surprise. */
    pourrisPasAvant: 2,
    /**
     * Le tapis accélère : temps (s) pour qu'un légume descende du haut jusqu'en bas.
     * Premier légume : tempsDescenteDebut ; dernier : tempsDescenteFin ; en ligne droite entre les deux.
     * Somme sur 12 légumes = 12 s = dureeSecondes (un enfant qui ne touche à rien finit pile à la fin).
     */
    tempsDescenteDebut: 1.2,
    tempsDescenteFin: 0.8,
    /** Erreurs permises pour réussir : 0, car le bonus récompense un « tri parfait » (retour de Fabio, 12/12). */
    erreursPermises: 0,
  },
} as const;

/* ============================================================================
 * J2+ : vacances au Pérou et cartes postales (revue du game design, changement 2).
 * Règle pour un enfant : « Un cochon d'Inde parti en vacances au Pérou t'envoie une carte
 * postale 1 h plus tard, avec un champignon exotique. Collectionne toutes les cartes ! »
 * ========================================================================== */

export const PEROU = {
  /** La carte postale arrive ce temps après le départ (temps réel, même hors jeu). */
  carteApresMinutes: 60,
  /** Champignons offerts avec chaque carte (ils peuvent dépasser le stock maximal). */
  champignonsParCarte: 1,
} as const;

export type CartePostaleId =
  | 'machu-picchu'
  | 'titicaca'
  | 'arc-en-ciel'
  | 'nazca'
  | 'cusco'
  | 'amazonie'
  | 'huacachina'
  | 'lama';

export interface CartePostale {
  id: CartePostaleId;
  /** Nom du lieu (30 caractères au plus). */
  lieu: string;
  emoji: string;
  /** Teinte du fond de la carte (pastel). */
  couleur: string;
  /** Le mot du voyageur ({nom}), 70 caractères au plus. Lieux réels du Pérou : un peu éducatif. */
  texte: string;
}

/**
 * Les cartes à collectionner, dans l'ordre d'arrivée : le 1er voyage rapporte la 1re carte, et
 * ainsi de suite, puis on recommence (doubles). Pas de hasard : 8 voyages = collection complète.
 */
export const CARTES_POSTALES: readonly CartePostale[] = traduireListe([
  {
    id: 'machu-picchu',
    lieu: 'Machu Picchu',
    emoji: '⛰️',
    couleur: '#cfe8c4',
    texte: '{nom} a vu la cité des Incas !',
  },
  {
    id: 'titicaca',
    lieu: 'Lac Titicaca',
    emoji: '🛶',
    couleur: '#c6e0f5',
    texte: '{nom} vogue vers une île en roseaux.',
  },
  {
    id: 'arc-en-ciel',
    lieu: 'Montagne arc-en-ciel',
    emoji: '🌈',
    couleur: '#f6d6e4',
    texte: 'Une montagne à rayures ! {nom} adore.',
  },
  {
    id: 'nazca',
    lieu: 'Lignes de Nazca',
    emoji: '🦜',
    couleur: '#f3e2c0',
    texte: '{nom} a vu un oiseau géant dans le sable.',
  },
  {
    id: 'cusco',
    lieu: 'Marché de Cusco',
    emoji: '🧺',
    couleur: '#f8dcc4',
    texte: '{nom} a goûté du maïs violet. Miam !',
  },
  {
    id: 'amazonie',
    lieu: 'Forêt amazonienne',
    emoji: '🌳',
    couleur: '#cde6d2',
    texte: '{nom} a salué un paresseux… lentement.',
  },
  {
    id: 'huacachina',
    lieu: 'Oasis de Huacachina',
    emoji: '🏜️',
    couleur: '#f5e6b8',
    texte: '{nom} a glissé sur une dune géante !',
  },
  {
    id: 'lama',
    lieu: 'Les Andes',
    emoji: '🦙',
    couleur: '#e4dcf2',
    texte: '{nom} a un nouvel ami lama 🦙',
  },
]);
/* Appui long sur un objet : bouger, vendre, ranger ; la réserve (voir reserve.ts). */
export * from './reserve';
