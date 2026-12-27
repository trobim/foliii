/* ============================================================================
 * J5 : les copains (contrat J5, sections « Ce que voit l'enfant » et « Règles pures »).
 * Règle pour un enfant : « Ajoute un copain avec son pseudo. Tu peux visiter sa ferme, lui
 * envoyer un petit dessin, et lui offrir un bébé ou un champignon une fois par jour. »
 * Pas de chat libre : 6 émojis dessinés. Le seul texte tapé est le pseudo exact d'un copain.
 * Ton 10-13 ans, pas d'émoji système, tous les boutons en un seul mot (règle de Fabio).
 * Modèles : {pseudo} = pseudo d'un copain, {nom} = nom d'un cochon d'Inde, {n} = un nombre.
 * ========================================================================== */
import { traduire } from '@foliii/langues';

/** Les 6 émojis dessinés qu'on s'envoie entre copains (dessins maison, jamais système). */
export const EMOJIS_AMIS = ['coeur', 'bravo', 'rire', 'waouh', 'cochon', 'champignon'] as const;

export type EmojiAmiId = (typeof EMOJIS_AMIS)[number];

/**
 * Réglages chiffrés des copains (l'API, game-core et le jeu les lisent ici, jamais ailleurs).
 * Les jours se comptent à l'heure de Zurich : le « cadeau du jour » revient à minuit là-bas.
 */
export const AMIS = {
  /** Nombre d'amis au plus : assez pour plusieurs groupes. */
  maxAmis: 100,
  /** Joueurs dans un groupe au plus : tout le monde y est ami avec tout le monde. */
  groupeMax: 30,
  /** Le numéro qu'on dit à un ami marche N minutes. */
  numeroMinutes: 10,
  /** Pendant qu'il est montré, on regarde toutes les N secondes si l'ami l'a tapé. */
  numeroReleveSecondes: 5,
  /** « Tu les connais ? » : amis d'amis proposés au plus. */
  suggestionsMax: 5,
  /** Demandes d'ami envoyées par jour au plus. */
  demandesParJour: 10,
  /**
   * Recherches de pseudo par jour au plus (chaque « Ajouter », pseudo connu ou non) : on ne
   * peut pas deviner les pseudos des autres en rafale. Au-delà : `tropDeDemandes`.
   */
  recherchesParJour: 20,
  /** Cadeaux offerts par jour au plus (tous amis confondus). */
  cadeauxParJour: 1,
  /** Émojis envoyés par jour au plus (tous amis confondus). */
  emojisParJour: 30,
  /** Fuseau qui définit « aujourd'hui » pour les limites du jour. */
  fuseau: 'Europe/Zurich',
  /**
   * Un dessin déjà vu reste N heures dans la boîte aux lettres, puis part tout seul (choix de
   * Fabio, 12/12) ; « Vider » les enlève tout de suite. Seuls les pas-encore-vus lèvent le
   * drapeau, et ils restent jusqu'à ce qu'on les voie.
   */
  dessinsGardesHeures: 24,
  /** Le jeu relève la boîte aux lettres toutes les N secondes quand il est visible. */
  releveSecondes: 60,
  /**
   * Plafonds du classement entre amis, jamais de la sauvegarde (un enfant ne perd jamais sa
   * partie). À chaque sauvegarde :
   * `retenue = min(valeurFerme, retenuePrecedente + parHeure × heuresEcoulées)` ; à la création
   * de la ligne du classement : `min(valeurFerme, depart)`.
   * Les heures écoulées sont celles de l'horloge (absence comprise) : un retard se rattrape
   * même ferme fermée.
   *
   * Réglage (node tools/simulateur/amis.ts, 2 000 parties de 8 h, 12 décembre 2026) :
   * - XP : le « champion » (réagit en 15 s, réussit tous les mini-défis, confie un cochon d'Inde
   *   à chaque villageois, satisfait toutes les envies, ne garde rien) gagne sur sa meilleure
   *   heure 270 XP en médiane, 320 pour 99 % des parties, 340 au plus (un enfant normal :
   *   ~235 la 1re heure, puis ~165/h). Le hors ligne ne fait jamais mieux que le jeu continu
   *   (une portée par nid, 3 villageois qui attendent au plus), et l'absence compte dans les
   *   heures écoulées. Borne théorique où tout arrive au plus vite (villageois et envie toutes
   *   les 2 min, portée de 3 toutes les 3 min, les 5 quêtes dans l'heure) : 825 XP/h,
   *   inatteignable. 1 000 XP/h = ×2,9 le meilleur champion et au-dessus de la borne
   *   théorique : un enfant honnête n'est jamais freiné, même en rafale (retour d'absence,
   *   cadeaux reçus puis confiés aux villageois).
   * - Carnet : le champion remplit au plus 7 pages en une heure par les naissances (médiane 4).
   *   Mais ouvrir d'un coup les cadeaux de 30 copains ou plus peut remplir toutes les pages obtenables
   *   (51 nouvelles avec les hybrides : 53 obtenables moins Popcorn et Chocolat). 110 pages/h =
   *   ×2,2 cette borne.
   * - Départ (ferme jouée sans compte, parfois des jours, avant d'en créer un) : 2 000 XP, soit
   *   7 h de champion (1 645 XP en 8 h en médiane) et plus de 10 h de jeu normal (565 XP en
   *   3 h) ; 65 pages, plus que tout le carnet (59 pages). Au-delà, la ligne rattrape la ferme
   *   en 1 000 XP par heure d'horloge.
   * Garde-fou à prévoir dans game-core (`scoreClassement`) : ne compter que les pages qui
   * existent dans TYPES, pour qu'une sauvegarde trafiquée ne dépasse jamais 59.
   * À relancer quand les chiffres du marché, des naissances ou du carnet changent (J6 :
   * niveaux 6 à 10, nouveaux mondes) : un test de content vérifie la marge.
   */
  plafonds: {
    xpParHeure: 1000,
    carnetParHeure: 110,
    xpDepart: 2000,
    carnetDepart: 65,
  },
} as const;

/** Tous les textes des copains. 70 caractères au plus, boutons et onglets d'un seul mot. */
export const TEXTES_AMIS = traduire({
  /** Boutons (un seul mot chacun, règle de Fabio). */
  boutons: {
    visiter: 'Visiter',
    offrir: 'Offrir',
    ouvrir: 'Ouvrir',
    ajouter: 'Ajouter',
    oui: 'Oui',
    non: 'Non',
    retirer: 'Retirer',
    retour: 'Retour',
    /** Sans compte : ouvre Réglages, Compte. */
    compte: 'Compte',
    fermer: 'Fermer',
    /** Boîte : enlève les dessins déjà vus. */
    vider: 'Vider',
  },
  /** Onglets de la carte Copains (un mot). */
  onglets: { amis: 'Amis', boite: 'Boîte', top: 'Top' },
  /** Les deux tris du classement (un mot). */
  tris: { niveau: 'Niveau', carnet: 'Carnet' },
  /** La boîte aux lettres dans la scène (on la touche pour ouvrir la carte Copains). */
  boiteAuxLettres: {
    /** Nom accessible de l'objet. */
    nom: 'La boîte aux lettres',
    /** Nom accessible quand le drapeau est levé. */
    nouveau: 'Du nouveau dans la boîte aux lettres !',
    /** Sans compte : petite carte. */
    sansCompte: 'Crée un compte pour jouer avec tes copains !',
  },
  /** La carte « Copains » (titre et nom accessible). */
  carte: {
    titre: 'Copains',
    chargement: 'Piquou relève le courrier…',
  },
  /** Onglet Amis. */
  amis: {
    aucun: 'Pas encore de copains. Touche « Ajouter » !',
    niveau: 'Niveau {n}',
    pages: '{n} pages',
    /** Demande envoyée, pas encore acceptée. */
    enAttente: '{pseudo} n’a pas encore répondu',
    devenusAmis: '{pseudo} et toi, vous êtes amis !',
    retirerQuestion: 'Retirer {pseudo} de tes amis ?',
    retire: '{pseudo} n’est plus dans ta liste.',
    /** Nom accessible de la rangée d'émojis d'un ami. */
    emojis: 'Envoyer un dessin à {pseudo}',
    emojiEnvoye: 'Dessin envoyé à {pseudo} !',
  },
  /** Onglet Boîte : cadeaux, dessins et demandes reçus. */
  boite: {
    vide: 'Boîte vide. Piquou guette le facteur.',
    cadeau: '{pseudo} t’offre {nom} !',
    cadeauChampignon: '{pseudo} t’offre un champignon !',
    /** Suivi du dessin reçu, ex. « Lulu : » + cœur. */
    emoji: '{pseudo} :',
    /** Nom accessible d'un dessin reçu, ex. « Lulu t'envoie Cœur ». */
    emojiAccessible: '{pseudo} t’envoie {nom}',
    /** Après « Vider ». */
    videe: 'Dessins déjà vus rangés !',
    demande: '{pseudo} veut être ton ami',
    demandeAcceptee: '{pseudo} et toi, vous êtes amis !',
    demandeRefusee: 'Demande refusée. Pas de souci !',
    /** Après « Ouvrir » : le bébé arrive dans la cabane. */
    ouvert: '{nom} arrive dans ta cabane !',
    ouvertChampignon: '+1 champignon. Merci {pseudo} !',
  },
  /** Offrir un cadeau à un ami (un par jour, jour de Zurich). */
  offrir: {
    titre: 'Offrir à {pseudo}',
    /** Libellé du champignon dans la liste des cadeaux possibles. */
    champignon: 'Champignon',
    aucunBebe: 'Pas de bébé à offrir. Un champignon, peut-être ?',
    aucunChampignon: 'Plus de champignon en stock pour l’instant.',
    question: 'Offrir {nom} à {pseudo} ?',
    questionChampignon: 'Offrir un champignon à {pseudo} ?',
    parti: '{nom} part chez {pseudo} !',
    partiChampignon: 'Un champignon file chez {pseudo} !',
    dejaFait: 'Un cadeau par jour : reviens demain !',
    /** Pourquoi ce cochon d'Inde ne peut pas partir (réponses de `peutOffrir`). */
    refus: {
      heros: '{nom} ne quitte jamais la ferme : c’est un héros !',
      adulte: '{nom} est adulte. On n’offre que des bébés.',
      garde: '{nom} reste à la ferme pour toujours.',
      nid: '{nom} est au nid. Le voyage attendra !',
      absent: '{nom} n’est plus à la ferme.',
    },
  },
  /** Fiche d'un cochon d'Inde reçu en cadeau. */
  fiche: { cadeauDe: 'Cadeau de {pseudo}' },
  /** Visite de la ferme d'un ami (lecture seule). */
  visite: {
    /** Bandeau en haut. */
    bandeau: 'Chez {pseudo}',
    chargement: 'On toque chez {pseudo}…',
    /** Toucher un cochon d'Inde de l'ami : juste son nom. */
    nomCochon: '{nom}, de chez {pseudo}',
    /** Au-dessus des dessins, en bas de l'écran. */
    dessins: 'Laisse un dessin',
    /** Nom accessible de la rangée d'émojis. */
    laisserUnMot: 'Laisser un dessin à {pseudo}',
    motLaisse: '{pseudo} trouvera ton dessin !',
  },
  /** Onglet Top : classement entre amis (moi compris). */
  classement: {
    titre: 'Top des copains',
    rang: '{n}',
    moi: 'Toi',
    niveau: 'Niv. {n}',
    pages: '{n} pages',
    seul: 'Ajoute des copains pour lancer le classement !',
  },
  /** Noms accessibles des 6 dessins (EMOJIS_AMIS). */
  emojis: {
    coeur: 'Cœur',
    bravo: 'Bravo',
    rire: 'Rire',
    waouh: 'Waouh',
    cochon: 'Cochon d’Inde',
    champignon: 'Champignon',
  } satisfies Record<EmojiAmiId, string>,
  /** Messages d'erreur (codes de packages/protocol). */
  erreurs: {
    pasAmis: 'Vous n’êtes pas (encore) amis.',
    dejaAmis: 'Vous êtes déjà amis !',
    joueurInconnu: 'Pseudo inconnu. Vérifie chaque lettre !',
    soiMeme: 'C’est ton pseudo ! Tu es déjà ton meilleur ami.',
    tropDAmis: 'Déjà 100 amis ! Retire-en un pour en ajouter un autre.',
    tropDeDemandes: 'Assez de demandes pour aujourd’hui. La suite demain !',
    cadeauDejaFait: 'Un cadeau par jour : reviens demain !',
    cadeauImpossible: 'Ce cadeau ne peut pas partir. Choisis un bébé ou un champignon.',
    cabanePleine: 'Fais de la place dans la cabane d’abord !',
    tropDEmojis: '30 dessins aujourd’hui, c’est le max. À demain !',
    reseau: 'Pas de réseau. Le facteur repassera !',
  },
});
