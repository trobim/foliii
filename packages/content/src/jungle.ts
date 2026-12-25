/* ============================================================================
 * Le monde Jungle : le Val Liane (plan et rendus validés par Fabio, 25 décembre 2026).
 * Des Liane sauvages s'y promènent, vertes comme les feuilles. On y joue avec Chocolat, qui vit
 * déjà à la ferme : au pied du grand arbre, elle ne se fait pas adopter, elle gagne son pouvoir
 * de la nature (des fleurs poussent où elle marche, à la ferme).
 *
 * Trois mini-jeux (règles pures et robots dans apps/web/src/minigames/jungle) :
 * 1. QUI SE CACHE ? La Liane se cache dans les feuilles. Deux yeux qui clignent ou une feuille qui
 *    bouge toute seule la trahissent ; des fruits et des papillons essaient de tromper.
 * 2. DE LIANE EN LIANE : Chocolat se balance ; lâcher au bon moment pour attraper la suivante.
 * 3. LE GRAND ARBRE : tourner les morceaux de liane pour amener l'eau à la fleur géante.
 *
 * `[a, b]` : valeur au niveau 0, puis au niveau `niveauMax` (chaque Liane adoptée durcit le jeu).
 * Distances en cases, temps en secondes, angles en radians.
 * ========================================================================== */
import { traduire } from '@foliii/langues';
import type { Progression } from './aventureNeige';
import type { ReglageMonde, TextesMonde } from './mondes';

const HEURE = 3_600_000;

export const JUNGLE: ReglageMonde = {
  monde: 'jungle',
  niveauDeblocage: 14,
  sauvages: 4,
  typeSauvage: 'liane',
  confiance: 5,
  champignon: 3,
  adoptions: { stockMax: 2, rechargeMs: 12 * HEURE },
  heros: { type: 'chocolat', adoptesAvant: 2, rejoint: false },
  recompenses: { sauvage: { xp: 30, pieces: 0 }, heros: { xp: 120, pieces: 150 } },
  noms: [
    'Bambou',
    'Fougère',
    'Mangue',
    'Kiwi',
    'Litchi',
    'Orchidée',
    'Basilic',
    'Papaye',
    'Mousse',
    'Goyave',
    'Hibiscus',
    'Menthe',
  ],
};

/** Ce qui trahit la Liane : ses yeux, ou une feuille qui bouge toute seule. */
export type GenreSigne = 'yeux' | 'feuille';
/** Ce qui essaie de tromper : un fruit à pépins, ou un papillon. */
export type GenreLeurre = 'fruit' | 'papillon';

export const CACHETTES = {
  /** Lianes adoptées à partir desquelles les jeux de la Jungle ne deviennent plus plus durs. */
  niveauMax: 6,
  colonnes: 3,
  rangees: 4,
  ecartX: 1.75,
  ecartY: 1.5,
  /** Fois où il faut la trouver, par niveau (le dernier vaut pour la suite). */
  trouver: [2, 2, 3, 3, 3, 4],
  /** Une seule fois quand elle a filé pendant les lianes. */
  trouverRetour: 1,
  /** Un tour : l'indice et les leurres se montrent, chacun à son moment. */
  tour: [3.4, 2.5] as Progression,
  /** Temps pendant lequel un indice (ou un leurre) reste visible. */
  montre: [2.1, 1.05] as Progression,
  /** Avant le premier indice d'un tour. */
  avant: 0.25,
  /** Chance que ses yeux la trahissent (sinon : une feuille qui bouge). */
  yeux: 0.65,
  /** Chance qu'un leurre soit un fruit (sinon : un papillon). */
  fruit: 0.5,
  /** Un leurre touché juste après avoir disparu compte encore. */
  tolerance: 0.3,
  /** Leurres par tour. */
  leurres: [1, 3.4] as Progression,
  /** Elle est trouvée : elle file dans une autre cachette. */
  file: 1.1,
  /** Une cachette vide touchée : on attend un peu, et elle change de place. */
  erreur: 1.2,
} as const;

export const LIANES = {
  /** Lianes à attraper avant la grande feuille, par niveau (le dernier vaut pour la suite). */
  prises: [2, 2, 3, 3, 4],
  longueur: 3,
  /** Balancement : angle le plus grand, et vitesse (radians de phase par s). */
  amplitude: 0.85,
  rythme: [1.75, 2.35] as Progression,
  /** Chute : cases par s². */
  gravite: 8.5,
  /** L'élan en plus au moment de lâcher (vers l'avant, et vers le haut). */
  elan: 1.15,
  hop: 1.6,
  /** Distance à laquelle Chocolat attrape la liane suivante, ou la grande feuille. */
  prise: [0.95, 0.68] as Progression,
  priseFeuille: 1.25,
  /** Écart entre deux points d'attache, et leur différence de hauteur. */
  ecart: [5.9, 7],
  hauteur: 0.55,
  /** Trop dur à attraper : l'écart se réduit de `reduire`, jamais sous `ecartMin`. */
  reduire: 0.15,
  ecartMin: 4,
  /** La grande feuille, par rapport au bout de la liane qui serait là. */
  feuille: { x: -0.9, y: -0.2 },
  /** Temps minimum pour lâcher au bon moment, à chaque balancement (vérifié au tirage). */
  fenetre: [0.42, 0.24] as Progression,
  /** Longueur du pointillé qui montre le saut (0 à 1 : jusqu'au bout). */
  visee: [1, 0.4] as Progression,
  /** Elle tombe sous cette hauteur : plouf, un nénuphar la renvoie à sa liane. */
  eau: -6.4,
  plouf: 1.2,
  erreurs: 3,
  /** Pause sur la grande feuille avant le parcours suivant. */
  pause: 1.1,
} as const;

export const GRAND_ARBRE = {
  /** Les trois tableaux : colonnes et rangées. */
  tableaux: [
    { colonnes: 3, rangees: 4 },
    { colonnes: 4, rangees: 5 },
    { colonnes: 5, rangees: 6 },
  ],
  /** Détours du chemin : chance de partir sur le côté plutôt que de descendre. */
  detour: 0.55,
  /** Cases hors du chemin laissées vides (de la mousse). */
  mousse: 0.12,
  /** Hors du chemin : chance qu'un morceau soit droit (sinon : un coude). */
  droit: 0.4,
  /** Temps que met l'eau à traverser une case, et pause quand la fleur a bu. */
  goutte: 0.12,
  pause: 1.4,
} as const;

/** Le pouvoir de Chocolat à la ferme : des fleurs poussent où elle marche, puis s'effacent. */
export const FLEURS_CHOCOLAT = { ecart: 0.55, vie: 14, max: 26 } as const;

export const TEXTES_JUNGLE: TextesMonde = traduire({
  libelles: {
    lieu: 'Val Liane',
    scene: 'Val Liane, monde Jungle',
    portail: 'Portail de la Jungle',
    partir: 'Partir',
    rentrer: 'Rentrer',
    confiance: 'Confiance de la Liane',
    sauvage: 'Liane sauvage',
    repaire: 'Grand arbre',
    heros: 'Chocolat a son pouvoir !',
    origineAdopte: 'Adopté au Val Liane',
    adoptionsRestantes: 'Liane aujourd’hui : {n}',
  },
  porte: {
    verrouillee: 'Le portail de la Jungle s’ouvre au niveau {n}. Ça pousse !',
    depart: 'En route pour le Val Liane ! Chocolat passe devant.',
    retour: 'Retour à la ferme. Tu as une feuille dans les cheveux !',
  },
  reactions: {
    moment: 'Quel vol plané ! La Liane applaudit avec ses oreilles.',
    champignon: 'Un champignon tout frais ! La Liane se régale.',
    parti: 'Cette Liane est déjà repartie dans les feuilles.',
    pasEncore: 'Cette Liane ne te connaît pas encore assez.',
  },
  adoption: {
    reussie: 'La Liane te fait confiance ! Voici {nom}.',
    fermePleine: 'Plus de place à la ferme ! Cette Liane t’attend ici.',
    plusAujourdhui: 'Les Liane voyagent doucement. Celle-ci viendra dans {n} h.',
    plusAujourdhuiBientot: 'Les Liane voyagent doucement. Celle-ci viendra très vite.',
    pret: 'Cette Liane est prête à te suivre. Touche-la !',
  },
  heros: {
    repaireFerme: 'Le grand arbre dort, sa fleur géante aussi.',
    indice: 'Adopte encore {n} Liane pour réveiller le grand arbre.',
    repaireOuvert: 'Le grand arbre se réveille ! Sa fleur a soif…',
    defi: 'Chocolat sent la magie ! Amène l’eau à la fleur géante.',
    gagne: 'Des fleurs poussent maintenant où Chocolat marche !',
    fermePleine: 'Chocolat t’attend au pied du grand arbre.',
    repaireVide: 'La fleur géante est ouverte. Merci, Chocolat !',
  },
  carnet: {
    cadenasNiveau: 'Monde Jungle, niveau {n}',
    indiceSauvage: 'Des Liane sauvages se cachent au Val Liane.',
    indiceHeros: 'Le grand arbre du Val Liane garde le pouvoir de Chocolat.',
  },
});

/** Les textes des trois jeux (consignes : 50 caractères au plus). */
export const TEXTES_JEUX_JUNGLE = traduire({
  nom: 'L’aventure du Val Liane',
  quitter: 'Quitter',
  cachettes: {
    consigne: 'Où se cache la Liane ?',
    aide: 'Cherche ses yeux, ou une feuille qui bouge.',
    trouvee: 'Trouvée ! Elle file se cacher ailleurs.',
    suivre: 'Trouvée ! Vite, suis-la !',
    vide: 'Personne ici ! Elle change de cachette.',
    fruit: 'Un fruit à pépins ! Bien imité.',
    papillon: 'C’était un papillon ! Il s’envole.',
    /** Une cachette au clavier : {r} = rangée, {c} = place. */
    place: 'Rangée {r}, place {c}',
    signes: {
      yeux: 'deux yeux',
      feuille: 'une feuille bouge',
      fruit: 'un fruit',
      papillon: 'un papillon',
    },
  },
  lianes: {
    consigne: 'Lâche au bon moment !',
    aide: 'Vise l’anneau clair.',
    attrapee: 'Attrapée !',
    derniere: 'Dernier saut : la grande feuille !',
    plouf: 'Plouf ! Le nénuphar te renvoie.',
    reussi: 'Une feuille de plus !',
    gagne: 'La Liane te fait confiance !',
    fuite: 'La Liane file se cacher !',
    sauter: 'Lâcher',
    champignon: 'Champignon',
    essais: 'Essais : {n}',
  },
  arbre: {
    titre: 'Le grand arbre',
    regles: [
      'Touche un morceau de liane pour le tourner.',
      'Relie la source à la fleur géante.',
      'Trois jardins, et Chocolat gagne son pouvoir !',
    ],
    jouer: 'Jouer',
    consigne: 'Amène l’eau à la fleur !',
    aide: 'Touche les cases pour les tourner.',
    coule: 'L’eau arrive !',
    suivant: 'La fleur s’ouvre un peu plus !',
    gagne: 'La fleur géante est ouverte !',
    tableau: 'Jardins',
    /** Clavier et lecteurs d'écran : la place, puis les deux côtés que le morceau relie. */
    case: 'Case {r}, {c} : {a} et {b}',
    mouillee: 'avec de l’eau',
    cotes: ['haut', 'droite', 'bas', 'gauche'],
  },
});
