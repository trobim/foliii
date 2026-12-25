/* ============================================================================
 * L'aventure du Mont Givre (demande de Fabio, 25 décembre 2026 : apprivoiser un Givre était trop
 * facile). On touche un Givre, il file dans la forêt, et on part à sa recherche avec Popcorn :
 * 1. LES PISTES : trois pistes dans la neige, une seule est la bonne.
 * 2. L'APPROCHE : de sapin en sapin, sans entrer dans ce que voit le Givre.
 * 3. LE BON MOMENT : offrir quand la boule de neige passe dans le vert (un flocon de confiance).
 * Et pour Poupi : la GLISSADE, une course sur la glace dans sa grotte (moteur de « La course »).
 *
 * Chaque Givre adopté rend le suivant plus difficile, jusqu'à `niveauMax`. Jamais de punition :
 * rater ne coûte que du temps ; les flocons gagnés restent, le Givre refait une piste.
 *
 * `[a, b]` : la valeur au niveau 0, puis au niveau `niveauMax` (progression régulière entre les deux).
 * Distances en cases, temps en secondes, angles en radians. Vérifié par des robots
 * (apps/web/src/minigames/aventure/logique.test.ts et course/glissade.test.ts).
 * ========================================================================== */
import { traduire } from '@foliii/langues';
import type { ReglageCourse } from './course';
import type { HumeurGivreId } from './neige';

/** Valeur au niveau 0, puis au niveau le plus difficile. */
export type Progression = readonly [number, number];

/**
 * Les genres de piste :
 * - `fraiche` : la bonne, des pas nets qui s'éloignent vers la forêt ;
 * - `vieille` : des pas à moitié remplis de neige ;
 * - `coupee` : des pas nets qui s'arrêtent devant un tas de neige ;
 * - `retour` : des pas nets, mais les doigts pointent vers toi (le Givre en venait).
 */
export type GenrePiste = 'fraiche' | 'vieille' | 'coupee' | 'retour';

export const AVENTURE_NEIGE = {
  /** Givre adoptés (au total) à partir desquels l'aventure ne devient plus plus difficile. */
  niveauMax: 6,
  pistes: {
    /** Pistes à chaque embranchement. */
    nombre: 3,
    /** Embranchements à la suite, par niveau (le dernier vaut pour la suite). */
    embranchements: [1, 2, 2, 2, 3, 3, 3],
    /** Fausses pistes possibles, par niveau minimal. */
    fausses: [
      { genre: 'vieille', des: 0 },
      { genre: 'coupee', des: 0 },
      { genre: 'retour', des: 2 },
    ] as readonly { genre: Exclude<GenrePiste, 'fraiche'>; des: number }[],
    /** Une touffe de poils bleus accrochée près de la bonne piste, tant que le niveau est en dessous. */
    touffeAvant: 1,
    /** La bonne piste scintille un peu, tant que le niveau est en dessous. */
    scintilleAvant: 2,
    /** Netteté d'une vieille piste (0 : effacée, 1 : comme une fraîche). */
    netteteVieille: [0.3, 0.6] as Progression,
    /** Popcorn marche jusqu'au bout de la piste choisie. */
    marche: 1.5,
  },
  approche: {
    /** Rangées de cachettes entre Popcorn et le Givre, par niveau (le dernier vaut pour la suite). */
    rangees: [3, 4, 4, 4, 4, 4, 4],
    /** Longueur de la clairière, de Popcorn au Givre. */
    longueur: 11,
    /** Colonnes possibles des cachettes (x), et leur petit décalage au hasard. */
    colonnes: [-2.7, 0, 2.7],
    decalage: 0.35,
    /** Part des cachettes qui sont des tas de neige (les autres : des sapins). */
    buttes: 0.25,
    /** Course de Popcorn entre deux cachettes (cases par seconde). */
    vitesse: 3.5,
    /** Rayon où une cachette (ou le départ) protège. */
    abri: 0.75,
    /** Popcorn a rejoint le Givre à cette distance. */
    arrivee: 1.2,
    /** Le regard du Givre : portée, demi-ouverture, temps immobile, temps pour tourner la tête. */
    portee: [8.2, 9.8] as Progression,
    demiAngle: [0.36, 0.44] as Progression,
    pause: [1.7, 1.1] as Progression,
    tourne: [0.7, 0.45] as Progression,
    /** Répit au départ (en plus de la première pause), et variation de chaque pause (facteurs). */
    repit: 1.2,
    variationPause: [0.8, 1.2],
    /** Directions où il regarde (0 : vers Popcorn). */
    directions: [-0.95, -0.5, 0, 0.5, 0.95],
    /** Les oreilles se dressent ce temps avant qu'il tourne la tête : on peut anticiper. */
    alerte: 0.45,
    /** Temps passé dans son regard avant d'être repéré. */
    tolerance: [0.22, 0.12] as Progression,
  },
  moment: {
    /** Le temps de voir le cercle avant que la boule parte. */
    depart: 0.8,
    /** Vitesse de la boule de neige autour du cercle. */
    vitesse: [2.1, 3.1] as Progression,
    /** Largeur du vert. */
    arc: [1.15, 0.75] as Progression,
    /** Après chaque réussite : plus vite, et un vert plus étroit (facteurs). */
    accelere: 1.08,
    retrecit: 0.93,
    /** Le sens s'inverse après chaque réussite, à partir de ce niveau. */
    inverseDes: 2,
    /** Le vert réapparaît au moins à cette avance de la boule, au plus à `avanceMax`. */
    avanceMin: 1.8,
    avanceMax: 4.6,
    /** Erreurs avant que le Givre file (il refait une piste, ses flocons restent). */
    erreurs: 3,
    /** Pause après un appui, pour voir ce qu'il a donné. */
    pause: 0.55,
  },
  /** Chaque caractère a son défi (facteurs sur les réglages ci-dessus). */
  humeurs: {
    /** Le timide voit plus large. */
    timide: { demiAngle: 1.2, pause: 1, arc: 1 },
    /** Le curieux tourne la tête plus souvent. */
    curieux: { demiAngle: 1, pause: 0.8, arc: 1 },
    /** Le gourmand ne tient pas en place devant la salade : le vert est plus étroit. */
    gourmand: { demiAngle: 0.9, pause: 1, arc: 0.88 },
  } as Readonly<Record<HumeurGivreId, { demiAngle: number; pause: number; arc: number }>>,
  /** Durée des petits cartons (« Repéré ! », « Fausse piste ») avant de repartir. */
  carton: 1.9,
} as const;

/** Valeur d'une progression au niveau `niveau` (borné entre 0 et `niveauMax`). */
export function auNiveau([debut, fin]: Progression, niveau: number): number {
  const p = Math.max(0, Math.min(1, niveau / AVENTURE_NEIGE.niveauMax));
  return debut + (fin - debut) * p;
}

/**
 * La glissade de Poupi : la même course à trois couloirs que « La course », sur la glace, contre
 * Poupi tout seul. Foin = tas de neige à sauter, tunnel = tremplin d'élan, pissenlit = touffe de
 * foin (son repas préféré), et des glaçons qui pendent : on ne les saute pas, on change de couloir.
 */
export const GLISSADE: ReglageCourse = {
  couloirs: 3,
  longueur: 170,
  margeDepart: 14,
  margeArrivee: 8,
  ecartMin: 7.5,
  ecartMax: 10.5,
  resserrement: 0.15,
  chancePissenlit: 0.55,
  chanceTunnel: 0.15,
  chanceDeuxiemeFoin: 0.55,
  chanceBarrage: 0.35,
  chanceGlacon: 0.35,
  chanceGlaconSeul: 0.4,
  regardRival: 4,
  ecartPissenlit: 3,
  avanceRivalLent: 4,
  frequenceVariation: 0.5,
  ecartCoureurs: 2.2,
  acceleration: 0.25,
  vitesseJoueur: 4.7,
  vitessesRivaux: [4.95],
  variationRivaux: 0.05,
  elanPissenlit: { vitesse: 1.8, duree: 1.6 },
  elanTunnel: { vitesse: 2.2, duree: 1.4 },
  trebuche: { vitesse: 0.15, duree: 1.4 },
  saut: { duree: 0.62, hauteur: 1.1 },
  hauteurFoin: 0.5,
  contactFoin: 0.4,
  sautAnnulable: 0.15,
  changementCouloir: 0.18,
  contact: 0.7,
  glisseMin: 0.06,
  demo: 3,
};

/** Textes de l'aventure (10-13 ans, courts, boutons en un mot). */
export const TEXTES_AVENTURE = traduire({
  nom: 'Sur la piste du Givre',
  quitter: 'Quitter',
  pistes: {
    question: 'Quelle piste est fraîche ?',
    encore: 'Et maintenant, par où ?',
    /** Aide sous la question, selon ce qu'on peut rencontrer. */
    aide: 'Cherche des pas bien nets.',
    aideRetour: 'Des pas nets… mais dans quel sens ?',
    /** Noms accessibles des trois pistes. */
    noms: ['Piste de gauche', 'Piste du milieu', 'Piste de droite'],
    /** Ce qu'on découvre au bout d'une fausse piste. */
    fausses: {
      vieille: 'Trop vieille : la neige a tout recouvert.',
      coupee: 'Plus rien ! La piste s’arrête là.',
      retour: 'Demi-tour : ces pas venaient vers toi !',
    },
  },
  approche: {
    consigne: 'Avance de sapin en sapin, sans être vu.',
    presque: 'Il est tout près. Attends qu’il regarde ailleurs !',
    repere: 'Repéré ! Le Givre file dans la forêt.',
    cachette: 'Cachette {n}',
    givre: 'Rejoindre le Givre',
  },
  moment: {
    consigne: 'Offre quand la boule est dans le vert !',
    offrir: 'Offrir',
    champignon: 'Champignon',
    reussi: 'Miam ! +1 flocon',
    rate: 'Raté ! Vise le vert.',
    fuite: 'Il sursaute et file ! Ses flocons restent.',
    /** Essais restants (nom accessible). */
    essais: 'Essais : {n}',
    gagne: 'Il te fait confiance !',
  },
  /** La glissade de Poupi (mêmes clés que TEXTES_COURSE là où elles servent). */
  glissade: {
    nom: 'La glissade de Poupi',
    defi: 'Poupi ne suit que ceux qui glissent plus vite que lui.',
    courir: 'Glisser',
    demoGlisse: 'Glisse',
    demoSaute: 'Touche',
    glacons: 'Les glaçons ne se sautent pas : change de couloir !',
    heurt: 'Aïe, ça glisse !',
    gagne: 'Tu as battu Poupi !',
    gagneTexte: 'Il n’en revient pas. Il te suit à la ferme !',
    perdu: 'Poupi arrive premier !',
    perduTexte: 'Il t’attend déjà en haut pour la revanche.',
    rejouer: 'Rejouer',
    sortir: 'Sortir',
    continuer: 'Continuer',
    aideGestes: 'Glisse à gauche ou à droite pour changer de couloir, touche pour sauter.',
  },
});
