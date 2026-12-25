/* ============================================================================
 * Le monde Espace : la Baie des Comètes (plan et rendus validés par Fabio, 25 décembre 2026).
 * Des Comète s'y promènent, bleu nuit, une étoile sur le dos. On y joue avec Popcorn, qui vit déjà
 * à la ferme : dans sa fusée, il ne se fait pas adopter, il gagne son pouvoir (voler, à la ferme).
 *
 * Trois mini-jeux (règles pures et robots dans apps/web/src/minigames/espace) :
 * 1. DE PLANÈTE EN PLANÈTE : tirer Popcorn en arrière comme un lance-pierre, puis lâcher. Les
 *    planètes courbent son vol ; il faut viser autour pour rejoindre la lune de la Comète.
 * 2. LA CONSTELLATION : un dessin brille un moment dans le ciel ; relier les mêmes étoiles, de
 *    mémoire, d'un seul trait.
 * 3. POPCORN S'ENVOLE : le guider du doigt dans les anneaux dorés pour rattraper la grande comète.
 *
 * `[a, b]` : valeur au niveau 0, puis au niveau `niveauMax` (chaque Comète adoptée durcit le jeu).
 * Distances en cases, temps en secondes, angles en radians.
 * ========================================================================== */
import { traduire, traduireListe } from '@foliii/langues';
import type { Progression } from './aventureNeige';
import type { ReglageMonde, TextesMonde } from './mondes';

const HEURE = 3_600_000;

export const ESPACE: ReglageMonde = {
  monde: 'espace',
  niveauDeblocage: 16,
  sauvages: 4,
  typeSauvage: 'comete',
  confiance: 5,
  champignon: 3,
  adoptions: { stockMax: 2, rechargeMs: 12 * HEURE },
  heros: { type: 'popcorn', adoptesAvant: 2, rejoint: false },
  recompenses: { sauvage: { xp: 35, pieces: 0 }, heros: { xp: 150, pieces: 200 } },
  noms: [
    'Orion',
    'Lune',
    'Galaxie',
    'Pluton',
    'Nova',
    'Astro',
    'Saturne',
    'Éclipse',
    'Cosmos',
    'Véga',
    'Titan',
    'Stella',
  ],
};

export const PLANETES = {
  /** Comète adoptées à partir desquelles les jeux de l'Espace ne deviennent plus plus durs. */
  niveauMax: 6,
  /** Le ciel de jeu : x de −largeur à largeur, y de 0 (Popcorn) à hauteur (la lune). */
  largeur: 3.1,
  hauteur: 9.4,
  /** On sort du ciel au-delà de cette marge : raté. */
  marge: 1.6,
  /** Lunes à rejoindre avant la constellation, par niveau (le dernier vaut pour la suite). */
  lunes: [1, 2, 2, 3],
  /** Une seule quand la Comète a filé pendant la constellation. */
  lunesRetour: 1,
  /** Planètes en travers du chemin. */
  planetes: [1, 3] as Progression,
  rayon: [0.62, 1],
  /** Force d'une planète : `attraction` × rayon² ÷ distance² (jamais plus que `attractionMax`). */
  attraction: 16,
  attractionMax: 30,
  rayonLune: 0.9,
  /** Elle attire comme une planète de ce rayon. */
  poidsLune: 1,
  rayonPopcorn: 0.3,
  /** Vitesse au départ : au plus court et au plus long de l'élastique. */
  vitesse: [4.2, 8.5],
  /** Longueur de l'élastique tiré à fond, et angle le plus penché (depuis la verticale). */
  elastique: 2.4,
  angleMax: 1.15,
  /** En dessous de cette part de l'élastique, rien ne part. */
  forceMin: 0.05,
  /** Durée la plus longue d'un vol. */
  volMax: 4.5,
  /** Part du vol que montre le pointillé ; chaque raté en montre un peu plus. */
  visee: [0.55, 0.26] as Progression,
  viseeAide: 0.12,
  /** Part minimum des tirs qui réussissent (vérifiée au tirage : il existe toujours un chemin). */
  reussite: [0.04, 0.02] as Progression,
  /** Un tir tout droit ne doit pas suffire (au-delà de ce niveau). */
  toutDroitDes: 1,
  /** Pauses : sur la lune, et après un raté. */
  arrivee: 1.2,
  rate: 0.9,
  /** Écart entre deux planètes, et avec le départ et la lune (bord à bord). */
  ecart: 0.7,
  /** Un pas au clavier : angle, et part de l'élastique. */
  pasAngle: 0.08,
  pasForce: 0.08,
} as const;

/** Un dessin d'un seul trait : ses étoiles dans l'ordre (x et y de −1 à 1), fermé ou non. */
export interface Constellation {
  nom: string;
  points: readonly (readonly [number, number])[];
  ferme: boolean;
}

/** Du plus simple au plus long. */
export const CONSTELLATIONS: readonly Constellation[] = traduireListe([
  {
    nom: 'la montagne',
    ferme: true,
    points: [
      [-0.85, -0.6],
      [0, 0.75],
      [0.85, -0.6],
    ],
  },
  {
    nom: 'l’éclair',
    ferme: false,
    points: [
      [0.3, 0.9],
      [-0.45, 0.05],
      [0.4, -0.05],
      [-0.3, -0.9],
    ],
  },
  {
    nom: 'le cerf-volant',
    ferme: true,
    points: [
      [0, 0.9],
      [0.7, 0.25],
      [0, -0.9],
      [-0.7, 0.25],
    ],
  },
  {
    nom: 'la maison',
    ferme: true,
    points: [
      [-0.65, -0.75],
      [-0.65, 0.2],
      [0, 0.85],
      [0.65, 0.2],
      [0.65, -0.75],
    ],
  },
  {
    nom: 'la couronne',
    ferme: true,
    points: [
      [-0.8, -0.6],
      [-0.85, 0.55],
      [-0.35, -0.05],
      [0, 0.8],
      [0.35, -0.05],
      [0.85, 0.55],
      [0.8, -0.6],
    ],
  },
  {
    nom: 'la carotte',
    ferme: true,
    points: [
      [0, -0.95],
      [-0.42, 0.3],
      [-0.6, 0.9],
      [0, 0.55],
      [0.6, 0.9],
      [0.42, 0.3],
    ],
  },
  {
    nom: 'le cœur',
    ferme: true,
    points: [
      [0, -0.9],
      [-0.85, 0.05],
      [-0.55, 0.75],
      [0, 0.35],
      [0.55, 0.75],
      [0.85, 0.05],
    ],
  },
  {
    nom: 'le poisson',
    ferme: true,
    points: [
      [-0.95, 0],
      [-0.25, 0.6],
      [0.4, 0.2],
      [0.95, 0.65],
      [0.95, -0.65],
      [0.4, -0.2],
      [-0.25, -0.6],
    ],
  },
  {
    nom: 'la fusée',
    ferme: true,
    points: [
      [0, 0.95],
      [0.4, 0.35],
      [0.4, -0.3],
      [0.85, -0.85],
      [0, -0.5],
      [-0.85, -0.85],
      [-0.4, -0.3],
      [-0.4, 0.35],
    ],
  },
  {
    nom: 'le cochon d’Inde',
    ferme: true,
    points: [
      [-0.95, -0.1],
      [-0.6, 0.45],
      [-0.4, 0.85],
      [-0.1, 0.55],
      [0.55, 0.6],
      [0.95, 0.05],
      [0.75, -0.6],
      [0.05, -0.5],
      [-0.6, -0.6],
    ],
  },
]);

export const CONSTELLATION = {
  /** Les dessins possibles : ceux dont le nombre d'étoiles est dans cette fourchette, par niveau. */
  etoiles: [
    [3, 4],
    [4, 5],
    [4, 6],
    [5, 7],
    [6, 8],
    [7, 9],
  ],
  /** Le dessin se trace, étoile par étoile, puis reste entier un moment. */
  trace: [0.42, 0.3] as Progression,
  reste: [1.6, 0.7] as Progression,
  /** Étoiles en plus, qui n'en font pas partie. */
  leurres: [1, 5] as Progression,
  /** Distance la plus courte entre deux étoiles (dans le repère du dessin). */
  ecart: 0.36,
  /** Et aucune à moins de ça d'un trait dont elle n'est pas le bout (le doigt y passe). */
  ecartTrait: 0.24,
  /** Un doigt qui glisse accroche une étoile s'il y reste ce temps. */
  accroche: 0.06,
  /** Les étoiles en plus vont jusque-là (en x et en y). */
  bord: [1.1, 1.15],
  /** Une mauvaise étoile : le dessin se montre encore, moins longtemps. */
  rappel: 0.6,
  erreurs: 3,
  /** Pauses : après une erreur, et quand le dessin est fini. */
  erreur: 0.8,
  fini: 1.3,
} as const;

export const VOL = {
  /** Popcorn se déplace dans ce cadre (demi-largeur, demi-hauteur), à cette vitesse au plus. */
  cadre: [2.1, 1.9],
  vitesse: 6.5,
  /** Il rejoint le doigt en douceur (par s). */
  suivi: 7,
  /** Vitesse des anneaux vers lui : au départ, puis à la fin. */
  avance: [6.5, 10.5],
  /** Écart entre deux anneaux, et place du premier. */
  ecart: 6.2,
  premier: 14,
  anneaux: 26,
  /** On passe dans l'anneau si on est à moins de ça de son centre. */
  rayon: 0.95,
  /** Déport le plus grand d'un anneau au suivant (toujours possible à suivre). */
  deport: [1.4, 2.5],
  /** Un caillou de l'espace sur cette part des intervalles, dès le quatrième. */
  cailloux: 0.45,
  rayonCaillou: 0.62,
  /** Aucun caillou avant cet anneau, et sa distance à la ligne droite entre deux anneaux. */
  premierCaillou: 4,
  margeCaillou: 0.75,
  /** L'avance de la comète : elle diminue à chaque anneau, augmente un peu à chaque raté. */
  retard: 12,
  gagne: 1,
  rate: 0.5,
  cogne: 0.8,
  /** Après un choc, il tournoie un instant. */
  tourne: 0.6,
  /** Et avance moins vite sur les côtés pendant ce temps. */
  ralenti: 0.35,
  /** Un pas au clavier. */
  pas: 0.7,
} as const;

/** Le pouvoir de Popcorn à la ferme : il flotte au-dessus de l'herbe, une traînée d'étoiles. */
export const VOL_POPCORN = { hauteur: 0.75, balance: 0.12, etoiles: 14, vie: 1.4 } as const;

export const TEXTES_ESPACE: TextesMonde = traduire({
  libelles: {
    lieu: 'Baie des Comètes',
    scene: 'Baie des Comètes, monde Espace',
    portail: 'Portail de l’Espace',
    partir: 'Partir',
    rentrer: 'Rentrer',
    confiance: 'Confiance de la Comète',
    sauvage: 'Comète sauvage',
    repaire: 'Fusée',
    heros: 'Popcorn sait voler !',
    origineAdopte: 'Adopté à la Baie des Comètes',
    adoptionsRestantes: 'Comète aujourd’hui : {n}',
  },
  porte: {
    verrouillee: 'Le portail de l’Espace s’ouvre au niveau {n}. Prépare ton casque !',
    depart: 'Cap sur la Baie des Comètes ! Popcorn a mis son casque.',
    retour: 'Retour sur Terre. La gravité, quelle drôle d’idée !',
  },
  reactions: {
    moment: 'Quel beau dessin ! La Comète en a des étoiles dans les yeux.',
    champignon: 'Un champignon en apesanteur ! La Comète le gobe au vol.',
    parti: 'Cette Comète a déjà filé.',
    pasEncore: 'Cette Comète ne te connaît pas encore assez.',
  },
  adoption: {
    reussie: 'La Comète te fait confiance ! Voici {nom}.',
    fermePleine: 'Plus de place à la ferme ! Cette Comète t’attend ici.',
    plusAujourdhui: 'La Terre est loin. Cette Comète viendra dans {n} h.',
    plusAujourdhuiBientot: 'La Terre est loin. Cette Comète viendra très vite.',
    pret: 'Cette Comète est prête à te suivre. Touche-la !',
  },
  heros: {
    repaireFerme: 'La fusée est au garage : il lui manque un équipage.',
    indice: 'Adopte encore {n} Comète pour préparer la fusée.',
    repaireOuvert: 'La fusée est prête ! La grande comète passe bientôt…',
    defi: 'Popcorn veut rejoindre la grande comète. Décollage !',
    gagne: 'Popcorn vole maintenant au-dessus de ta ferme !',
    fermePleine: 'Popcorn t’attend près de la fusée.',
    repaireVide: 'La fusée se repose. Popcorn vole sans elle maintenant !',
  },
  carnet: {
    cadenasNiveau: 'Monde Espace, niveau {n}',
    indiceSauvage: 'Des Comète filent dans l’Espace, à la Baie des Comètes.',
    indiceHeros: 'La fusée de la Baie des Comètes garde le pouvoir de Popcorn.',
  },
});

/** Les textes des trois jeux (consignes : 50 caractères au plus). */
export const TEXTES_JEUX_ESPACE = traduire({
  nom: 'L’aventure de la Baie des Comètes',
  quitter: 'Quitter',
  planetes: {
    consigne: 'Tire Popcorn en arrière, puis lâche !',
    aide: 'Les planètes courbent son vol.',
    vol: 'Décollage !',
    planete: 'Boing ! Cette planète est en mousse.',
    perdu: 'Trop loin ! La fusée-taxi le ramène.',
    arrivee: 'Sur la lune ! La Comète saute plus loin.',
    suivre: 'Te voilà ! Elle lève la tête vers le ciel…',
    /** Au clavier. */
    gauche: 'Viser à gauche',
    droite: 'Viser à droite',
    fort: 'Tirer plus',
    doux: 'Tirer moins',
    lancer: 'Lancer',
    /** Le même bouton quand le vol réglé au clavier arrive (le pointillé, pour qui ne le voit pas). */
    lancerBon: 'Lancer, droit sur la lune',
  },
  constellation: {
    regarde: 'Regarde bien le dessin…',
    consigne: 'Relie les mêmes étoiles !',
    aide: 'D’un seul trait, de mémoire.',
    erreur: 'Pas celle-là ! Regarde encore.',
    /** {nom} : la montagne, le cœur… */
    reussi: 'C’est {nom} ! Une étoile de plus.',
    gagne: 'La Comète te fait confiance !',
    fuite: 'La Comète file vers une autre lune !',
    champignon: 'Champignon',
    essais: 'Essais : {n}',
    /** Une étoile au clavier : {n} = son numéro ; `brille` pendant la démonstration. */
    etoile: 'Étoile {n}',
    ordre: 'Le dessin : {liste}',
  },
  vol: {
    titre: 'La grande comète',
    regles: [
      'Popcorn suit ton doigt.',
      'Chaque anneau doré le rapproche de la comète.',
      'Évite les cailloux de l’espace !',
    ],
    jouer: 'Décoller',
    encore: 'Encore',
    sortir: 'Rentrer',
    consigne: 'Passe dans les anneaux !',
    anneau: 'Zoum !',
    cogne: 'Oups ! Un caillou tout mou.',
    presque: 'Tu la touches presque !',
    gagne: 'Rejointe ! Popcorn sait voler !',
    rate: 'À côté ! Le prochain arrive.',
    perdu: 'La comète est passée !',
    repasse: 'Elle refait un tour. On y retourne ?',
    distance: 'Chemin jusqu’à la comète',
    haut: 'Monter',
    bas: 'Descendre',
    gauche: 'À gauche',
    droite: 'À droite',
  },
});
