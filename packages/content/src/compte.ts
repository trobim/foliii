/* ============================================================================
 * J4 : comptes, sauvegarde sur le serveur, avis et page d'administration
 * (contrat J4, section « Ce que voit l'enfant »).
 * Règle pour un enfant : « Pour jouer, il faut un compte. Avec le code d'invitation donné par
 * un adulte, tu crées ton compte (un pseudo inventé + un code secret) et ta ferme te suit sur
 * tous tes appareils. » (décision de Fabio, 12 décembre 2026 : plus de jeu sans compte).
 * Pas de données réelles : ni vrai nom, ni adresse e-mail, ni école.
 * Ton 10-13 ans, pas d'émoji système, tous les boutons en un seul mot (règle de Fabio).
 * Modèles : {pseudo}, {n}, {code}, {cochons}, {pieces}, {niveau}, {quand}.
 * ========================================================================== */
import { traduire } from '@foliii/langues';

/** Réglages chiffrés des comptes (l'API et le jeu les lisent ici, jamais ailleurs). */
export const COMPTE = {
  pseudo: {
    min: 3,
    max: 16,
    /** Lettres (accents compris), chiffres et tiret. */
    motif: /^[\p{L}0-9-]{3,16}$/u,
    /** Changer de pseudo : essais par jour, ratés compris. */
    essaisParJour: 5,
  },
  codeSecret: { min: 6 },
  avis: { maxCaracteres: 300, parJour: 5 },
  /** Un code d'invitation expire au bout de N jours (sauf le code fondateur). */
  invitationJours: 30,
  /** Ce que l'admin choisit pour une invitation : jours, personnes, pièces offertes. */
  invitationDurees: [7, 30, 90],
  invitationPlaces: [1, 2, 5, 10],
  /** Le lien d'un groupe, sans rien choisir (l'une d'invitationPlaces). */
  invitationPlacesGroupe: 10,
  invitationPieces: [100, 300],
  /** Amis dès le départ, au plus. */
  invitationAmisMax: 10,
} as const;

/**
 * Pseudos refusés (erreur `pseudoInvalide`). En minuscules, sans accents.
 * Usage conseillé côté API : mettre le pseudo en minuscules, retirer les accents et les
 * tirets, puis refuser s'il est égal à un mot de la liste ou s'il contient un mot de
 * 4 lettres ou plus (les mots courts comme « con » ou « pd » seulement à l'égalité, pour
 * ne pas bloquer « Conan » ou « Spdx »).
 * Les noms réservés (héros, Piquou, admin, Fabio, foliii) ne sont jamais donnés à un joueur.
 */
/**
 * Pseudos refusés quand la clé du pseudo (minuscules, sans accents ni tirets, chiffres « leet »
 * ramenés en lettres : 0→o, 1→i, 3→e, 4→a, 5→s, 7→t) est ÉGALE à un de ces mots.
 */
export const PSEUDOS_INTERDITS: readonly string[] = [
  // Noms réservés.
  'popcorn',
  'chocolat',
  'mimou',
  'poupi',
  'piquou',
  'admin',
  'fabio',
  'foliii',
  // Mots courts ou ambigus : seulement à l'égalité (« Unique », « Computer », « Dickens » passent).
  'con',
  'conne',
  'pute',
  'nique',
  'bite',
  'pd',
  'fdp',
  'dick',
  'sexe',
  'sex',
  'zizi',
  'cul',
  'abruti',
  'debile',
  'cretin',
  'idiot',
  'stupid',
  'loser',
  'bordel',
  'chier',
  'gueule',
];

/** Pseudos refusés quand la clé (même calcul) CONTIENT un de ces mots, n'importe où. */
export const PSEUDOS_INTERDITS_PARTOUT: readonly string[] = [
  'merde',
  'putain',
  'salope',
  'salaud',
  'connard',
  'connasse',
  'encule',
  'batard',
  'couille',
  'niquer',
  'niquetamere',
  'pede',
  'tapette',
  'gouine',
  'negre',
  'bougnoul',
  'porno',
  'nichon',
  'nazi',
  'hitler',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'cunt',
  'bastard',
  'slut',
  'whore',
  'nigger',
  'nigga',
  'faggot',
  'pussy',
  'penis',
  'vagin',
];

/** Codes secrets trop faciles à deviner (comparés en minuscules), refusés à la création. */
export const CODES_SECRETS_FACILES: readonly string[] = [
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '654321',
  '111111',
  '000000',
  '121212',
  '123123',
  'azerty',
  'azertyuiop',
  'qwerty',
  'qwertz',
  'password',
  'motdepasse',
  'abcdef',
  'abc123',
  'soleil',
  'cochon',
  'foliii',
  'popcorn',
  'chocolat',
  'piquou',
];

export const TEXTES_COMPTE = traduire({
  /** Tous les boutons : un seul mot chacun (vérifié par les tests). */
  boutons: {
    /** Bouton des Réglages qui ouvre la carte du compte. */
    compte: 'Compte',
    creer: 'Créer',
    entrer: 'Entrer',
    avis: 'Avis',
    admin: 'Admin',
    envoyer: 'Envoyer',
    /** Carte « Quelle ferme garder ? » : garder la ferme du compte. */
    garderCompte: 'Compte',
    /** Carte « Quelle ferme garder ? » : garder la ferme de l'appareil. */
    garderAppareil: 'Appareil',
    copier: 'Copier',
    fermer: 'Fermer',
  },
  /** Onglets de la carte du compte (un mot chacun). */
  onglets: { creer: 'Créer', entrer: 'Entrer' },
  /** Titre de la carte du compte (nom accessible). */
  titre: 'Ton compte',
  /** Réglages, une fois connecté. */
  connecte: 'Ferme de {pseudo}',
  /** Libellés des champs (30 caractères au plus). */
  champs: {
    pseudo: 'Pseudo',
    codeSecret: 'Code secret',
    confirmation: 'Encore une fois',
    invitation: 'Code d’invitation',
  },
  /** Lignes d'aide sous les champs (70 caractères au plus). */
  aides: {
    pseudo: 'Pas ton vrai nom : invente un pseudo !',
    reglesPseudo: '3 à 16 lettres, chiffres ou tirets',
    codeSecret: '6 caractères au moins. Garde-le pour toi !',
    invitation: 'Le code donné par l’adulte qui t’a invité',
    codeOublie: 'Code oublié ? Demande à l’adulte qui t’a invité.',
    /** Sous le bouton Créer : la ferme de l'appareil n'est jamais perdue. */
    rienPerdu: 'Ta ferme actuelle part avec toi dans le compte. Rien n’est perdu !',
  },
  /** Le profil (page des jeux) : choisir son avatar, changer de pseudo. */
  profil: {
    titre: 'Profil',
    retour: 'Retour',
    /** Nom accessible du bouton qui montre les avatars. */
    choisir: 'Choisir ton avatar',
    changerPseudo: 'Changer de pseudo',
    /** Les onglets, un style d'avatars chacun. */
    styles: { feutrine: 'Feutrine', dessin: 'Dessin', peinture: 'Peinture' },
    personnages: {
      popcorn: 'Popcorn',
      chocolat: 'Chocolat',
      flamme: 'Foulard flamme',
      bonnet: 'Bonnet d’hiver',
      astronaute: 'Astronaute',
      pirate: 'Pirate',
      magie: 'Chapeau magique',
      rock: 'Star du rock',
      casque: 'Casque audio',
      ninja: 'Ninja',
      reine: 'Couronne',
      lunettes: 'Lunettes d’aviateur',
      jungle: 'Chapeau de feuilles',
      chef: 'Toque de chef',
      meche: 'Longue mèche',
      cactus: 'Cactus',
    },
    /** Sous le nouveau pseudo : ce qui change, ce qui reste. */
    aide: 'Tu entreras avec ce pseudo. Tes amis et tes jeux te suivent.',
    ok: 'OK',
    reseau: 'Pas de réseau. Réessaie un peu plus tard !',
  },
  /** Pastille de sauvegarde (Réglages), un mot ou deux. */
  sauvegarde: {
    /** Nom accessible de la pastille (role="status"). */
    titre: 'Sauvegarde',
    sauve: 'Sauvé',
    enAttente: 'En attente…',
    horsLigne: 'Hors ligne',
  },
  /** Messages de Piquou (70 caractères au plus). */
  bienvenue: {
    /** Après la création du compte. */
    creation: 'Bienvenue {pseudo} ! Ta ferme est rangée au chaud dans ton compte.',
    /** Après l'entrée dans le compte. */
    entree: 'Re-bonjour {pseudo} ! Ta ferme t’attendait, foin compris.',
  },
  /**
   * Écran d'accueil (titre, héros, chargement de la 3D) puis page de connexion, avant le jeu.
   * Compte obligatoire (décision de Fabio, 12 décembre 2026).
   */
  accueil: {
    /** Sous la barre de chargement, pendant le chargement. */
    chargement: 'Chargement…',
    /** Nom accessible de la barre de chargement. */
    barre: 'Chargement de la ferme',
    /** Titre (nom accessible) de la page de connexion. */
    connexion: 'Connexion',
    /** Sous la carte de connexion : pas de compte sans invitation. */
    sansInvitation: 'Pas encore de code ? Demande-le à l’adulte qui t’invite.',
  },
  /** Deux fermes en conflit : on choisit, l'autre reste en copie sur l'appareil. */
  choixFerme: {
    titre: 'Quelle ferme garder ?',
    compte: 'Ferme du compte',
    appareil: 'Ferme de cet appareil',
    /** Résumé d'une ferme. */
    resume: '{cochons} cochons d’Inde, {pieces} pièces, niveau {niveau}',
    /** Dernière visite, ex. « Vue il y a 2 jours ». */
    quand: 'Vue {quand}',
    /** Valeur de `{quand}` : « il y a 2 jours » ({duree} = TEXTES.absence durée). */
    ilYA: 'il y a {duree}',
    rassure: 'L’autre ferme reste en copie sur cet appareil : rien n’est effacé.',
  },
  /** Un texte par code d'erreur de l'API (et `codesDifferents`, vérifié dans le jeu). */
  erreurs: {
    pseudoPris: 'Ce pseudo est déjà pris. Invente-en un autre !',
    pseudoInvalide: 'Ce pseudo ne passe pas : 3 à 16 lettres, chiffres ou tirets.',
    pseudoRefuse: 'Ce pseudo n’est pas possible. Invente-en un autre !',
    tropDePseudos: 'Assez de pseudos pour aujourd’hui ! Reviens demain.',
    codeSecretCourt: 'Code secret trop court : 6 caractères au moins.',
    codeSecretFacile: 'Ce code secret se devine trop vite. Mélange lettres et chiffres !',
    codesDifferents: 'Les deux codes secrets ne sont pas pareils.',
    invitationInvalide: 'Ce code d’invitation ne marche pas.',
    identifiantsFaux: 'Pseudo ou code secret faux.',
    nonConnecte: 'Ta session a filé. Entre à nouveau dans ton compte.',
    fermeInvalide: 'Ta ferme n’a pas pu être sauvée. Elle reste sur cet appareil.',
    conflit: 'Ta ferme a bougé sur un autre appareil. On reprend la plus récente.',
    tropDAvis: 'Déjà 5 avis aujourd’hui ! Garde les suivants pour demain.',
    pasAdmin: 'Cette page est réservée à l’équipe de la ferme.',
    enPause: 'Ton compte fait une pause. Tout est bien gardé !',
    placesPrises: 'Ses places dans Popcorn Metal sont toutes prises.',
    reseau: 'Pas de réseau : ta ferme reste sur cet appareil.',
    interne: 'Petit souci de notre côté. Réessaie dans un moment !',
  },
  /** Carte Avis (menu de la ferme et page des jeux, compte requis). */
  avis: {
    titre: 'Ton avis',
    /** Nom accessible du groupe des 3 humeurs. */
    humeur: 'Ton humeur',
    /** Libellés des 3 humeurs dessinées (un mot chacun). */
    humeurs: { adore: 'J’adore', bof: 'Bof', bug: 'Bug' },
    champ: 'Raconte-nous',
    /** Texte gris dans le champ vide. */
    exemple: 'Une idée, un souci, un truc génial ?',
    avertissement: 'N’écris pas ton nom, ton adresse ni ton école.',
    compteur: '{n}/300',
    /** Page des jeux seulement : de quel jeu parle l'avis (facultatif). */
    jeu: 'Un jeu en particulier ?',
    reseau: 'Pas de réseau. Réessaie un peu plus tard !',
    /** Page des jeux : la petite fenêtre après l'envoi. */
    merciTitre: 'Merci !',
    merciTexte: 'Ton avis est bien arrivé.',
    merci: 'Merci ! Piquou a glissé ton avis dans la boîte aux lettres.',
  },
  /** Page d'administration (compte admin seulement). */
  admin: {
    titre: 'Admin',
    inviter: 'Inviter',
    avis: 'Avis',
    joueurs: 'Joueurs',
    retour: 'Retour',
    chercher: 'Chercher',
    /** `{quand}` : « hier », « il y a 3 jours »… */
    vu: 'Dernière partie : {quand}',
    jamaisVu: 'Pas encore joué',
    depuis: 'Joueur depuis le {date}',
    niveaux: 'Niveau dans chaque jeu',
    aucunJoueur: 'Aucun joueur trouvé.',
    nouveauCode: 'Nouveau code',
    copie: 'Copié !',
    aucuneInvitation: 'Aucune invitation pour l’instant.',
    aucunAvis: 'Aucun avis ici.',
    nonLu: 'Nouveau',
    /** Les trois onglets des avis. */
    onglets: { nouveaux: 'Nouveaux', lus: 'Répondus', faits: 'Faits' },
    repondre: 'Répondre',
    fait: 'Fait',
    taReponse: 'Ta réponse',
    /** Cadeaux : à qui, quoi, un mot, Envoyer. */
    cadeaux: 'Cadeaux',
    offrir: 'Offrir un cadeau',
    pour: 'Pour',
    unJoueur: 'Un joueur',
    tous: 'Tous',
    choisir: 'Choisis un joueur',
    quoi: 'Quoi',
    sortes: { pieces: 'Pièces', indices: 'Indices', objet: 'Objet' },
    /** Sous le choix : où arrive le cadeau. */
    ou: {
      pieces: 'Pour Popcorn Farm.',
      indices: 'Pour Popcorn Machine.',
      objet: 'Pour Popcorn Farm. Déjà acheté ? Il devient des pièces.',
    },
    mot: 'Un petit mot',
    envoyerA: 'Envoyer à {pseudo}',
    envoyerTous: 'Envoyer à tous',
    /** Deuxième appui, seulement pour « Tous ». */
    sur: 'Sûr ? Envoyer à tous',
    envoye: 'C’est parti ! {n} {n|joueur|joueurs}.',
    /** Les boutons de la fiche d'un joueur (« Nouveau code » : `nouveauCode`). */
    faire: 'Faire quelque chose',
    cadeau: 'Cadeau',
    testeur: 'Testeur',
    testeurAide: 'Voit les jeux ouverts aux testeurs',
    amis: {
      bouton: 'Amis',
      titre: 'Amis de {pseudo}',
      relier: 'Relier',
      separer: 'Séparer',
      sur: 'Sûr ?',
      attend: 'Demande en attente',
      aucun: 'Pas encore d’ami.',
    },
    pause: { bouton: 'Pause', reprendre: 'Reprendre', enPause: 'En pause' },
    retourArriere: {
      bouton: 'Revenir',
      titre: 'Revenir en arrière',
      maintenant: 'Maintenant : niveau {n}',
      niveau: 'Niveau {n}',
      rendre: 'Rendre',
      aucunJour: 'Les jours joués s’ajouteront ici, un par un.',
      gardee: 'La ferme d’aujourd’hui est gardée aussi : on peut changer d’avis.',
      fait: 'C’est fait !',
      effacees: 'Parties effacées',
      aucuneEffacee: 'Aucune partie effacée.',
      autres: 'Dans les autres jeux, un niveau gagné ne se perd jamais.',
    },
    effacer: {
      bouton: 'Effacer',
      titre: 'Effacer {pseudo} ?',
      quoi: 'Son compte, ses progrès, ses amis et ses messages s’effacent.',
      definitif: 'On ne pourra pas revenir en arrière.',
      confirmer: 'Pour confirmer, écris son pseudo :',
      pourDeBon: 'Effacer pour de bon',
      annuler: 'Annuler',
    },
    nouvelles: {
      titre: 'Nouvelles',
      message: 'Ton message',
      duree: 'Affiché pendant',
      jours: '{n} {n|jour|jours}',
      apercu: 'Ce que voient les joueurs',
      publier: 'Publier pour tous',
      enLigne: 'En ligne jusqu’au {date}',
      retirer: 'Retirer',
    },
    jeux: {
      titre: 'Jeux',
      acces: { tous: 'Tous', testeurs: 'Testeurs', ferme: 'Fermé' },
      aide: 'Testeurs : toi et ceux choisis dans leur fiche. Fermé : personne.',
    },
    /** Les jeux qui ont planté sur l'appareil d'un joueur. */
    plantages: {
      titre: 'Plantages',
      onglets: { nouveaux: 'Nouveaux', repares: 'Réparés' },
      aucun: 'Aucun plantage. Tout va bien !',
      moments: { ouverture: 'A planté en s’ouvrant', partie: 'A planté en pleine partie' },
      combien: '{n} fois, sur {total} {total|appareil|appareils}',
      derniere: 'Dernière fois : {quand}',
      depuis: 'Depuis le {date}',
      revenu: 'Revenu',
      appareils: 'Sur quels appareils',
      noms: {
        iphone: 'iPhone',
        ipad: 'iPad',
        telephoneAndroid: 'Téléphone Android',
        tabletteAndroid: 'Tablette Android',
        ordinateur: 'Ordinateur',
      },
      autreNavigateur: 'autre navigateur',
      reparer: 'Pour réparer',
      version: 'Version {version}',
      rienSurLui: 'Aucun nom, rien sur le joueur n’est gardé.',
      copier: 'Copier pour Claude',
      repare: 'Réparé',
    },
    statistiques: {
      titre: 'Statistiques',
      jours: '{n} jours',
      /** Sous un grand nombre. */
      venus: '{n|joueur venu|joueurs venus}',
      gagnes: '{n|niveau gagné|niveaux gagnés}',
      parJeu: 'Joueurs dans chaque jeu',
      bloques: 'Où les joueurs bloquent',
      personne: 'Personne n’est bloqué pour l’instant.',
      niveau: 'Niveau {n}',
      mondeNiveau: 'Monde {monde}, niveau {n}',
      rate: '{n} sur {total} {n|l’a|l’ont} raté {fois} fois ou plus',
      pasGagne: '{n} {n|ne l’a|ne l’ont} pas encore gagné',
    },
    codeTemporaireAide: 'À donner à {pseudo} en main propre. Montré une seule fois.',
  },
});
