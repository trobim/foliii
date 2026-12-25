/* ============================================================================
 * Le monde Volcan : le Mont Braise (plan et rendus validés par Fabio, 25 décembre 2026).
 * Des Braise sauvages s'y promènent ; Mimou, l'héroïne du feu, attend dans son petit cratère.
 *
 * Trois mini-jeux (règles pures et robots dans apps/web/src/minigames/volcan) :
 * 1. LES PIERRES CHAUDES : la Braise file de l'autre côté de la rivière de lave. Popcorn saute de
 *    pierre en pierre : les grises tiennent un moment, les orange coulent vite, d'autres plongent.
 * 2. SOUFFLER SUR LES BRAISES : tenir le bouton pour souffler, garder la flamme dans le vert.
 * 3. LA GRIMPE DE MIMOU : monter dans la cheminée du volcan, de corniche en corniche, avant elle.
 *
 * La lave est « de la mousse chaude » : on y rebondit, on ne se brûle jamais.
 * `[a, b]` : valeur au niveau 0, puis au niveau `niveauMax` (chaque Braise adoptée durcit le jeu).
 * Distances en cases, temps en secondes.
 * ========================================================================== */
import { traduire } from '@foliii/langues';
import type { Progression } from './aventureNeige';
import type { ReglageMonde, TextesMonde } from './mondes';

const HEURE = 3_600_000;

export const VOLCAN: ReglageMonde = {
  monde: 'volcan',
  niveauDeblocage: 12,
  sauvages: 4,
  typeSauvage: 'braise',
  confiance: 5,
  champignon: 3,
  adoptions: { stockMax: 2, rechargeMs: 12 * HEURE },
  heros: { type: 'mimou', adoptesAvant: 2, rejoint: true },
  recompenses: { sauvage: { xp: 25, pieces: 0 }, heros: { xp: 100, pieces: 100 } },
  noms: [
    'Tison',
    'Flammèche',
    'Piment',
    'Paprika',
    'Lava',
    'Brasero',
    'Étincelle',
    'Magma',
    'Fumerolle',
    'Allumette',
    'Harissa',
    'Chaudron',
  ],
};

/**
 * Les pierres : `grise` tient `tientGrise` secondes, `orange` coule après `tientOrange`,
 * `plongeuse` disparaît sous la lave à intervalles réguliers (des bulles la trahissent).
 */
export type GenrePierre = 'grise' | 'orange' | 'plongeuse';

export const PIERRES_CHAUDES = {
  /** Braise adoptées à partir desquelles les jeux du Volcan ne deviennent plus plus durs. */
  niveauMax: 6,
  /** Rangées de pierres à traverser, par niveau (le dernier vaut pour la suite). */
  rangees: [5, 6, 7, 7, 8, 8, 9],
  /** Rangées quand la Braise a filé (rivière plus courte). */
  rangeesRetour: 4,
  colonnes: 3,
  ecartX: 1.9,
  ecartZ: 1.55,
  /** Durée d'un saut. */
  saut: 0.42,
  /** Toujours plus long qu'un cycle de plongeuse : on a le temps de l'attendre. */
  tientGrise: [4.4, 3.4] as Progression,
  tientOrange: [1.7, 1.05] as Progression,
  /** Une plongeuse : durée d'un cycle, et part du cycle passée dehors. */
  cycle: [3.6, 2.7] as Progression,
  dehors: [0.68, 0.55] as Progression,
  /** Elle fait des bulles ce temps avant de plonger. */
  alerte: 0.6,
  /** Chances des genres (le reste : grise), et d'une pierre en plus du chemin sûr. */
  chanceOrange: [0.25, 0.45] as Progression,
  chancePlongeuse: [0.1, 0.32] as Progression,
  chanceEnPlus: [0.65, 0.45] as Progression,
  /** Durée du plouf avant de repartir de la rive. */
  plouf: 1.3,
} as const;

export const SOUFFLE = {
  /** La flamme : montée en soufflant, descente en relâchant (hauteurs par s², 0 à 1). */
  monte: [1.5, 2.1] as Progression,
  descend: [1.1, 1.7] as Progression,
  vitesseMax: 0.75,
  /** Hauteur du vert, puis facteur après chaque réussite. */
  vert: [0.3, 0.2] as Progression,
  retrecit: 0.94,
  /** Le milieu du vert est tiré entre ces hauteurs. */
  milieu: [0.35, 0.72],
  /** Temps à tenir dans le vert pour gagner une flamme. */
  tenir: [1.5, 2.2] as Progression,
  /** Hors du vert, le temps gagné redescend à cette vitesse. */
  oubli: 0.6,
  /** Hauteur au départ, et répit avant que la flamme bouge (jusqu'au premier souffle). */
  depart: 0.3,
  /** Trop haut ou tout en bas pendant ce temps : une erreur. */
  tolerance: 0.55,
  erreurs: 3,
  /** Pause après une réussite ou une erreur. */
  pause: 0.7,
} as const;

/**
 * Les corniches de la cheminée : `roche` tient toujours, `fissuree` s'effrite sous les pattes,
 * `vapeur` souffle par moments (elle te repousse), `courant` te porte plus haut.
 */
export type GenreCorniche = 'roche' | 'fissuree' | 'vapeur' | 'courant';

export const GRIMPE = {
  colonnes: 3,
  /** Étages de la cheminée. */
  etages: 26,
  ecartX: 1.75,
  ecartY: 1.45,
  saut: 0.34,
  /** Une corniche fissurée s'effrite après ce temps : on retombe d'un étage. */
  fissure: 0.95,
  /** La vapeur : cycle et part du cycle où elle souffle. */
  cycleVapeur: 2.2,
  souffle: 0.45,
  /** Repoussé par la vapeur : étourdi ce temps. */
  etourdi: 0.75,
  /** Étages gagnés par un courant d'air (celui de la corniche compris). */
  bond: 2,
  /** Mimou : étages par seconde, et ses petites pauses. */
  mimou: 1.02,
  variation: 0.18,
  /** À chaque défaite, Mimou ralentit de cette part, `max` fois au plus : on finit par y arriver. */
  repos: { part: 0.08, max: 3 },
  /** La mousse de lave : départ sous le joueur, vitesse (étages par s), et vitesse de rattrapage. */
  mousseDepart: -5,
  mousse: 0.62,
  /** Elle ne reste jamais plus loin que ça sous le joueur. */
  mousseLoin: 6,
  /** Compte à rebours. */
  depart: 3,
  chances: { fissuree: 0.24, vapeur: 0.2, courant: 0.1, enPlus: 0.6 },
} as const;

export const TEXTES_VOLCAN: TextesMonde = traduire({
  libelles: {
    lieu: 'Mont Braise',
    scene: 'Mont Braise, monde Volcan',
    portail: 'Portail du Volcan',
    partir: 'Partir',
    rentrer: 'Rentrer',
    confiance: 'Confiance de la Braise',
    sauvage: 'Braise sauvage',
    repaire: 'Petit cratère',
    heros: 'Mimou te fait confiance !',
    origineAdopte: 'Adopté au Mont Braise',
    adoptionsRestantes: 'Braise aujourd’hui : {n}',
  },
  porte: {
    verrouillee: 'Le portail du Volcan s’ouvre au niveau {n}. Ça chauffe !',
    depart: 'En route pour le Mont Braise ! Pas besoin d’écharpe.',
    retour: 'Retour à la ferme. Un peu de fraîcheur, enfin !',
  },
  reactions: {
    moment: 'La flamme danse ! La Braise se rapproche de toi.',
    champignon: 'Un champignon grillé à point ! La Braise se régale.',
    parti: 'Cette Braise est déjà repartie se promener.',
    pasEncore: 'Cette Braise ne te connaît pas encore assez.',
  },
  adoption: {
    reussie: 'La Braise te fait confiance ! Voici {nom}.',
    fermePleine: 'Plus de place à la ferme ! Cette Braise t’attend ici.',
    plusAujourdhui: 'Les Braise voyagent doucement. Celle-ci viendra dans {n} h.',
    plusAujourdhuiBientot: 'Les Braise voyagent doucement. Celle-ci viendra très vite.',
    pret: 'Cette Braise est prête à te suivre. Touche-la !',
  },
  heros: {
    repaireFerme: 'Le petit cratère ronronne. Quelqu’un ronfle dedans…',
    indice: 'Adopte encore {n} Braise pour réveiller le cratère.',
    repaireOuvert: 'Le petit cratère s’allume ! Quelqu’un en sort…',
    defi: 'C’est Mimou ! Bats-la à la grimpe pour qu’elle te suive.',
    gagne: 'Mimou te fait confiance ! Elle vient vivre à la ferme.',
    fermePleine: 'Mimou te suivrait bien, mais la ferme est pleine.',
    repaireVide: 'Le cratère est tiède et vide. Mimou se dore à la ferme.',
  },
  carnet: {
    cadenasNiveau: 'Monde Volcan, niveau {n}',
    indiceSauvage: 'Des Braise sauvages se promènent au Mont Braise.',
    indiceHeros: 'Mimou somnole dans le petit cratère du Mont Braise.',
  },
});

/** Les textes des trois jeux (consignes : 50 caractères au plus). */
export const TEXTES_JEUX_VOLCAN = traduire({
  nom: 'L’aventure du Mont Braise',
  quitter: 'Quitter',
  pierres: {
    consigne: 'Saute de pierre en pierre !',
    aide: 'Les pierres rouges coulent vite.',
    aidePlongeuse: 'Des bulles ? La pierre va plonger.',
    presque: 'Plus qu’un saut !',
    plouf: 'Plouf ! Tu rebondis jusqu’à la rive.',
    rive: 'La rive',
    noms: ['À gauche', 'Au milieu', 'À droite'],
  },
  souffle: {
    consigne: 'Tiens le bouton pour souffler.',
    aide: 'Garde la flamme dans le vert.',
    tiens: 'Oui, garde ce souffle !',
    reussi: 'Une flamme de plus !',
    fort: 'Trop fort ! Ça fume.',
    faible: 'Trop doux ! Ça s’éteint.',
    gagne: 'La Braise te fait confiance !',
    fuite: 'Atchoum ! La Braise file de l’autre côté.',
    souffler: 'Souffler',
    champignon: 'Champignon',
    essais: 'Essais : {n}',
    jauge: 'Chaleur du feu',
  },
  grimpe: {
    titre: 'La grimpe de Mimou',
    toi: 'Toi',
    lui: 'Mimou',
    regles: [
      'Touche la corniche où sauter.',
      'Ça fume ? Attends. Ça craque ? Saute !',
      'Arrive en haut avant Mimou !',
    ],
    grimper: 'Grimper',
    rejouer: 'Rejouer',
    sortir: 'Sortir',
    partez: 'Grimpe !',
    devant: 'Tu mènes !',
    derriere: 'Mimou est devant !',
    gagne: 'Tu es en haut en premier !',
    perdu: 'Mimou arrive première !',
    mousse: 'La mousse chaude te ramène en bas !',
    encore: 'Rien n’est perdu. Mimou veut bien recommencer.',
    noms: ['À gauche', 'Au milieu', 'À droite'],
  },
});
