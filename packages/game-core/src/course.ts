import { COURSE } from '@foliii/content';
import { HEURE } from './etat';
import type { EtatCourse, Ferme, Message } from './types';

/**
 * Mini-jeu « La course » : le prix d'une course finie. Le mini-jeu ne touche jamais la ferme ; il
 * rend seulement la place (1 à 4), et c'est ici qu'on calcule pièces et XP (COURSE.recompenses).
 * Les COURSE.coursesPayeesParJour premières courses du jour (heure de Zurich) rapportent ; après,
 * on court pour le plaisir. La meilleure place est retenue (carte de l'arche).
 */

const JOUR = 24 * HEURE;
const DATE_LOCALE = new Intl.DateTimeFormat('en-CA', {
  timeZone: COURSE.fuseau,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Le numéro du jour (date du calendrier à Zurich, heure d'été comprise) d'un instant (ms) : nombre
 * de jours depuis le 1er janvier 1970. Ne lit jamais l'heure système.
 */
export function jourCourse(maintenant: number): number {
  const d = DATE_LOCALE.format(maintenant); // « 2026-12-15 »
  return Math.max(0, Math.round(Date.parse(`${d}T00:00:00Z`) / JOUR));
}

/** Courses déjà payées « aujourd'hui ». Une horloge qui recule ne rend pas les prix. */
function payeesDuJour(avant: EtatCourse, jour: number): number {
  return avant.jour >= jour ? avant.payees : 0;
}

/** L'état de la course d'une ferme (une ferme qui n'a jamais couru : rien payé, aucune place). */
export function etatCourse(ferme: Ferme): EtatCourse {
  return ferme.course ?? { jour: 0, payees: 0, meilleure: null };
}

/** Courses encore récompensées aujourd'hui (0 à COURSE.coursesPayeesParJour). */
export function coursesPayeesRestantes(ferme: Ferme, maintenant: number): number {
  const payees = payeesDuJour(etatCourse(ferme), jourCourse(maintenant));
  return Math.max(0, COURSE.coursesPayeesParJour - payees);
}

export interface ResultatCourse {
  ferme: Ferme;
  /** Pièces et XP gagnées (0 et 0 quand les prix du jour sont déjà pris). */
  pieces: number;
  xp: number;
  message: Message;
}

/**
 * La course est finie à `place` (1 à 4, entier ; sinon erreur). Donne le prix si une course du
 * jour reste à payer, et retient la meilleure place.
 */
export function finirCourse(ferme: Ferme, place: number, maintenant: number): ResultatCourse {
  if (!Number.isInteger(place) || place < 1 || place > COURSE.recompenses.length) {
    throw new Error(`Place invalide : ${place}`);
  }
  const avant = etatCourse(ferme);
  const jour = Math.max(avant.jour, jourCourse(maintenant));
  const payees = payeesDuJour(avant, jour);
  const paye = payees < COURSE.coursesPayeesParJour;
  const prix = COURSE.recompenses[place - 1]!;
  const pieces = paye ? prix.pieces : 0;
  const xp = paye ? prix.xp : 0;
  const meilleure = avant.meilleure === null ? place : Math.min(avant.meilleure, place);
  return {
    ferme: {
      ...ferme,
      pieces: ferme.pieces + pieces,
      xp: ferme.xp + xp,
      course: { jour, payees: paye ? payees + 1 : payees, meilleure },
    },
    pieces,
    xp,
    message: {
      groupe: 'course',
      cle: paye ? 'piquouGain' : 'sansGain',
      valeurs: { n: pieces, a: String(pieces), b: String(xp) },
    },
  };
}
