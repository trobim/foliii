/**
 * Règles pures des mini-défis : aucun écran, aucune heure système, aucun Math.random.
 * Le temps avance par pas (dt en secondes, plafonné), le hasard vient de la graine.
 * Les chiffres viennent de MINI_DEFIS (@foliii/content).
 */
import { MINI_DEFIS } from '@foliii/content';
import { creerHasard } from '@foliii/game-core';

export type MiniDefiId = 'biberon' | 'tri';

/** Plus grand pas de temps accepté (s) : un onglet en pause ne fait pas sauter la partie. */
export const DT_MAX = 0.1;

export function plafonnerDt(dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;
  return Math.min(dt, DT_MAX);
}

/** Choisit le mini-défi d'une naissance à partir de la graine (déterministe). */
export function choisirMiniDefi(graine: number): MiniDefiId {
  return creerHasard(graine)() < 0.5 ? 'biberon' : 'tri';
}

/* ---------------------------------------------------------------- Biberon */

export type ReglageBiberon = {
  readonly dureeSecondes: number;
  readonly vitesseRemplissage: number;
  readonly trait: number;
  readonly tolerance: number;
};

/** Niveau du biberon (0 à 1) après `secondesAppuyees` d'appui. Au-delà de 1, ça déborde. */
export function remplissage(
  secondesAppuyees: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): number {
  return Math.max(0, secondesAppuyees) * reglage.vitesseRemplissage;
}

export type VerdictBiberon = 'pile' | 'pasAssez' | 'tropPlein' | 'deborde';

export function jugerBiberon(
  niveau: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): VerdictBiberon {
  if (niveau >= 1) return 'deborde';
  if (Math.abs(niveau - reglage.trait) <= reglage.tolerance) return 'pile';
  return niveau < reglage.trait ? 'pasAssez' : 'tropPlein';
}

export interface EtatBiberon {
  readonly niveau: number;
  readonly appuye: boolean;
  readonly temps: number;
  readonly verdict: VerdictBiberon | null;
}

export function demarrerBiberon(): EtatBiberon {
  return { niveau: 0, appuye: false, temps: 0, verdict: null };
}

export function appuyerBiberon(e: EtatBiberon): EtatBiberon {
  return e.verdict ? e : { ...e, appuye: true };
}

/** Relâcher après avoir rempli = on juge tout de suite (un seul essai, partie courte). */
export function relacherBiberon(e: EtatBiberon, reglage: ReglageBiberon = MINI_DEFIS.biberon) {
  if (e.verdict || !e.appuye) return e;
  const fini: EtatBiberon = { ...e, appuye: false };
  return e.niveau > 0 ? { ...fini, verdict: jugerBiberon(e.niveau, reglage) } : fini;
}

export function avancerBiberon(
  e: EtatBiberon,
  dt: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): EtatBiberon {
  if (e.verdict) return e;
  const pas = plafonnerDt(dt);
  const niveau = e.appuye ? e.niveau + remplissage(pas, reglage) : e.niveau;
  const temps = e.temps + pas;
  if (niveau >= 1) return { niveau: 1, appuye: false, temps, verdict: 'deborde' };
  if (temps >= reglage.dureeSecondes) {
    return { niveau, appuye: false, temps, verdict: jugerBiberon(niveau, reglage) };
  }
  return { ...e, niveau, temps };
}

export const biberonReussi = (e: EtatBiberon) => e.verdict === 'pile';

/* ---------------------------------------------------------------- Tri des légumes */

export type Legume = 'carotte' | 'salade';
export type Cote = 'gauche' | 'droite';

export type ReglageTri = {
  readonly dureeSecondes: number;
  readonly legumes: number;
  readonly erreursPermises: number;
};

/** Le bon côté : carottes à gauche, salades à droite. */
export const coteDe = (l: Legume): Cote => (l === 'carotte' ? 'gauche' : 'droite');

/** Moitié carottes, moitié salades, mélangées avec la graine (Fisher-Yates). */
export function sequenceLegumes(graine: number, n: number): Legume[] {
  const liste: Legume[] = Array.from({ length: Math.max(0, n) }, (_, i) =>
    i < Math.ceil(n / 2) ? 'carotte' : 'salade',
  );
  const hasard = creerHasard(graine);
  for (let i = liste.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [liste[i], liste[j]] = [liste[j]!, liste[i]!];
  }
  return liste;
}

/** Réussi si les erreurs (légumes mal triés ou pas triés à temps) restent dans la limite. */
export function jugerTri(erreurs: number, reglage: ReglageTri = MINI_DEFIS.tri): boolean {
  return erreurs <= reglage.erreursPermises;
}

export interface EtatTri {
  readonly sequence: readonly Legume[];
  readonly index: number;
  readonly erreurs: number;
  readonly temps: number;
  /** Dernier geste : bon ou raté (pour le petit retour visuel). */
  readonly dernier: { readonly cote: Cote; readonly bon: boolean } | null;
  readonly fini: boolean;
  readonly reussi: boolean;
}

export function demarrerTri(graine: number, reglage: ReglageTri = MINI_DEFIS.tri): EtatTri {
  return {
    sequence: sequenceLegumes(graine, reglage.legumes),
    index: 0,
    erreurs: 0,
    temps: 0,
    dernier: null,
    fini: false,
    reussi: false,
  };
}

export const legumeCourant = (e: EtatTri): Legume | null =>
  e.fini ? null : (e.sequence[e.index] ?? null);

export function trierLegume(e: EtatTri, cote: Cote, reglage: ReglageTri = MINI_DEFIS.tri) {
  const legume = legumeCourant(e);
  if (!legume) return e;
  const bon = coteDe(legume) === cote;
  const erreurs = e.erreurs + (bon ? 0 : 1);
  const index = e.index + 1;
  const fini = index >= e.sequence.length;
  return {
    ...e,
    index,
    erreurs,
    dernier: { cote, bon },
    fini,
    reussi: fini && jugerTri(erreurs, reglage),
  } satisfies EtatTri;
}

export function avancerTri(e: EtatTri, dt: number, reglage: ReglageTri = MINI_DEFIS.tri): EtatTri {
  if (e.fini) return e;
  const temps = e.temps + plafonnerDt(dt);
  if (temps < reglage.dureeSecondes) return { ...e, temps };
  const erreurs = e.erreurs + (e.sequence.length - e.index);
  return { ...e, temps, erreurs, fini: true, reussi: jugerTri(erreurs, reglage) };
}
