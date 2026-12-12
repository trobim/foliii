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
  readonly traitMin: number;
  readonly traitMax: number;
  readonly vitesseDebut: number;
  readonly vitesseFin: number;
  readonly tolerance: number;
};

/** Hauteur du trait de la partie, tirée avec la graine entre traitMin et traitMax. */
export function tirerTrait(graine: number, reglage: ReglageBiberon = MINI_DEFIS.biberon): number {
  return reglage.traitMin + creerHasard(graine)() * (reglage.traitMax - reglage.traitMin);
}

/** Vitesse du lait (fraction du biberon par seconde) au niveau donné : il accélère en montant. */
export function vitesseLait(niveau: number, reglage: ReglageBiberon = MINI_DEFIS.biberon): number {
  const n = Math.min(1, Math.max(0, niveau));
  return reglage.vitesseDebut + (reglage.vitesseFin - reglage.vitesseDebut) * n;
}

/**
 * Niveau après `secondes` d'appui en partant de `niveau`. La vitesse grandit avec le niveau
 * (dn/dt = a + b·n) : on prend la solution exacte, pour que le résultat ne dépende pas du
 * découpage en images.
 */
export function niveauApres(
  niveau: number,
  secondes: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): number {
  const t = Math.max(0, secondes);
  const a = reglage.vitesseDebut;
  const b = reglage.vitesseFin - reglage.vitesseDebut;
  if (Math.abs(b) < 1e-9) return niveau + a * t;
  return (niveau + a / b) * Math.exp(b * t) - a / b;
}

export type VerdictBiberon = 'pile' | 'pasAssez' | 'tropPlein' | 'deborde';

export function jugerBiberon(
  niveau: number,
  trait: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): VerdictBiberon {
  if (niveau >= 1) return 'deborde';
  if (Math.abs(niveau - trait) <= reglage.tolerance) return 'pile';
  return niveau < trait ? 'pasAssez' : 'tropPlein';
}

export interface EtatBiberon {
  /** Hauteur du trait de cette partie (fraction du biberon). */
  readonly trait: number;
  readonly niveau: number;
  readonly appuye: boolean;
  readonly temps: number;
  readonly verdict: VerdictBiberon | null;
}

export function demarrerBiberon(
  graine: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): EtatBiberon {
  return { trait: tirerTrait(graine, reglage), niveau: 0, appuye: false, temps: 0, verdict: null };
}

export function appuyerBiberon(e: EtatBiberon): EtatBiberon {
  return e.verdict ? e : { ...e, appuye: true };
}

/** Relâcher après avoir rempli = on juge tout de suite (un seul essai, partie courte). */
export function relacherBiberon(
  e: EtatBiberon,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): EtatBiberon {
  if (e.verdict || !e.appuye) return e;
  const fini: EtatBiberon = { ...e, appuye: false };
  return e.niveau > 0 ? { ...fini, verdict: jugerBiberon(e.niveau, e.trait, reglage) } : fini;
}

export function avancerBiberon(
  e: EtatBiberon,
  dt: number,
  reglage: ReglageBiberon = MINI_DEFIS.biberon,
): EtatBiberon {
  if (e.verdict) return e;
  const pas = plafonnerDt(dt);
  const niveau = e.appuye ? niveauApres(e.niveau, pas, reglage) : e.niveau;
  const temps = e.temps + pas;
  if (niveau >= 1) return { ...e, niveau: 1, appuye: false, temps, verdict: 'deborde' };
  if (temps >= reglage.dureeSecondes) {
    return { ...e, niveau, appuye: false, temps, verdict: jugerBiberon(niveau, e.trait, reglage) };
  }
  return { ...e, niveau, temps };
}

export const biberonReussi = (e: EtatBiberon) => e.verdict === 'pile';

/* ---------------------------------------------------------------- Tri des légumes */

export type Legume = 'carotte' | 'salade' | 'pourri';
/** Les trois cibles : bac des carottes à gauche, poubelle au centre, bac des salades à droite. */
export type Cible = 'gauche' | 'centre' | 'droite';

export type ReglageTri = {
  readonly dureeSecondes: number;
  readonly legumes: number;
  readonly pourris: { readonly min: number; readonly max: number };
  readonly pourrisPasAvant: number;
  readonly tempsDescenteDebut: number;
  readonly tempsDescenteFin: number;
  readonly erreursPermises: number;
};

/** La bonne cible : carottes à gauche, salades à droite, pourris à la poubelle (centre). */
export const cibleDe = (l: Legume): Cible =>
  l === 'carotte' ? 'gauche' : l === 'salade' ? 'droite' : 'centre';

function melanger<T>(liste: T[], hasard: () => number): T[] {
  for (let i = liste.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [liste[i], liste[j]] = [liste[j]!, liste[i]!];
  }
  return liste;
}

/**
 * La file de la partie, toujours la même pour une graine : entre pourris.min et pourris.max
 * légumes pourris (jamais parmi les `pourrisPasAvant` premiers), le reste moitié carottes,
 * moitié salades, mélangés.
 */
export function sequenceLegumes(graine: number, reglage: ReglageTri = MINI_DEFIS.tri): Legume[] {
  const n = Math.max(0, reglage.legumes);
  const hasard = creerHasard(graine);
  const { min, max } = reglage.pourris;
  const places = Array.from(
    { length: Math.max(0, n - reglage.pourrisPasAvant) },
    (_, i) => i + reglage.pourrisPasAvant,
  );
  const voulus = min + Math.floor(hasard() * (max - min + 1));
  const nPourris = Math.min(places.length, Math.max(0, voulus));
  const pourris = new Set(melanger(places, hasard).slice(0, nPourris));
  const bons = n - nPourris;
  const frais = melanger(
    Array.from({ length: bons }, (_, i): Legume =>
      i < Math.ceil(bons / 2) ? 'carotte' : 'salade',
    ),
    hasard,
  );
  let k = 0;
  return Array.from({ length: n }, (_, i) => (pourris.has(i) ? 'pourri' : frais[k++]!));
}

/** Temps (s) que met le légume n° `index` à descendre le tapis : le tapis accélère. */
export function tempsDescente(index: number, reglage: ReglageTri = MINI_DEFIS.tri): number {
  const n = reglage.legumes;
  const f = n <= 1 ? 0 : Math.min(1, Math.max(0, index / (n - 1)));
  return reglage.tempsDescenteDebut + (reglage.tempsDescenteFin - reglage.tempsDescenteDebut) * f;
}

/** Réussi si les erreurs (mauvaise cible, légume tombé en bas du tapis) restent dans la limite. */
export function jugerTri(erreurs: number, reglage: ReglageTri = MINI_DEFIS.tri): boolean {
  return erreurs <= reglage.erreursPermises;
}

export interface EtatTri {
  readonly sequence: readonly Legume[];
  readonly index: number;
  /** Avancée du légume courant sur le tapis : 0 en haut, 1 en bas (il tombe : erreur). */
  readonly position: number;
  readonly erreurs: number;
  readonly temps: number;
  /**
   * Dernier légume parti : sa cible (null s'il est tombé en bas du tapis), si c'était bon, et
   * où il était sur le tapis (pour l'animation de départ).
   */
  readonly dernier: {
    readonly cible: Cible | null;
    readonly bon: boolean;
    readonly position: number;
  } | null;
  readonly fini: boolean;
  readonly reussi: boolean;
}

export function demarrerTri(graine: number, reglage: ReglageTri = MINI_DEFIS.tri): EtatTri {
  return {
    sequence: sequenceLegumes(graine, reglage),
    index: 0,
    position: 0,
    erreurs: 0,
    temps: 0,
    dernier: null,
    fini: false,
    reussi: false,
  };
}

export const legumeCourant = (e: EtatTri): Legume | null =>
  e.fini ? null : (e.sequence[e.index] ?? null);

/** Le légume courant quitte le tapis (trié ou tombé) ; le suivant arrive en haut. */
function suivant(
  e: EtatTri,
  cible: Cible | null,
  bon: boolean,
  position: number,
  reglage: ReglageTri,
): EtatTri {
  const erreurs = e.erreurs + (bon ? 0 : 1);
  const index = e.index + 1;
  const fini = index >= e.sequence.length;
  return {
    ...e,
    index,
    position: fini ? 0 : position,
    erreurs,
    dernier: { cible, bon, position: cible === null ? 1 : e.position },
    fini,
    reussi: fini && jugerTri(erreurs, reglage),
  };
}

export function trierLegume(e: EtatTri, cible: Cible, reglage: ReglageTri = MINI_DEFIS.tri) {
  const legume = legumeCourant(e);
  if (!legume) return e;
  return suivant(e, cible, cibleDe(legume) === cible, 0, reglage);
}

export function avancerTri(e: EtatTri, dt: number, reglage: ReglageTri = MINI_DEFIS.tri): EtatTri {
  if (e.fini) return e;
  const pas = plafonnerDt(dt);
  const temps = e.temps + pas;
  let etat: EtatTri = { ...e, temps };
  let reste = pas;
  // Un pas plafonné (0,1 s) est plus court qu'une descente : au plus un légume tombe par pas,
  // mais la boucle reste juste même si les réglages changent.
  while (!etat.fini && reste > 0) {
    const duree = tempsDescente(etat.index, reglage);
    const avant = (1 - etat.position) * duree;
    if (reste < avant) {
      etat = { ...etat, position: etat.position + reste / duree };
      reste = 0;
    } else {
      reste -= avant;
      etat = suivant(etat, null, false, 0, reglage);
    }
  }
  if (etat.fini || temps < reglage.dureeSecondes) return etat;
  const erreurs = etat.erreurs + (etat.sequence.length - etat.index);
  return { ...etat, erreurs, fini: true, reussi: jugerTri(erreurs, reglage) };
}

/* ---------------------------------------------------------------- Tri : entrées */

/**
 * Distance (px) à partir de laquelle un glissé sur le tapis compte comme un geste vers une cible.
 * Constante d'interface (taille du doigt), pas un réglage de jeu.
 */
export const SEUIL_GLISSE = 36;

/**
 * Le geste fait sur le tapis : un glissé surtout vers le bas = poubelle, sinon le côté.
 * Un toucher court ne trie rien : l'enfant qui touche le légume pour « l'attraper » ne fait
 * pas d'erreur ; pour la poubelle, il y a le bouton poubelle entre les deux bacs.
 */
export function gesteTapis(dx: number, dy: number, seuil: number = SEUIL_GLISSE): Cible | null {
  if (Math.max(Math.abs(dx), dy) < seuil) return null;
  return dy > Math.abs(dx) ? 'centre' : dx < 0 ? 'gauche' : 'droite';
}

/**
 * Verrou anti-rebond (ms) : un 2e appui à moins de VERROU_APPUI_MS du tri précédent est ignoré,
 * sinon un double appui sur un bac y envoie aussi le légume suivant. 130 ms reste sous le
 * temps de réaction d'un enfant (voir le nouveau légume puis toucher prend bien plus) : un
 * joueur rapide n'est jamais freiné. Constante d'interface, pas un réglage de jeu.
 */
export const VERROU_APPUI_MS = 130;

export interface TriVerrouille {
  readonly etat: EtatTri;
  /** Heure (ms) du dernier tri accepté, ou null avant le premier. */
  readonly dernierAppui: number | null;
}

/** Trie le légume courant, sauf si l'appui arrive trop vite après le tri précédent. */
export function trierAvecVerrou(
  v: TriVerrouille,
  cible: Cible,
  maintenant: number,
  verrou: number = VERROU_APPUI_MS,
  reglage: ReglageTri = MINI_DEFIS.tri,
): TriVerrouille {
  if (v.dernierAppui !== null && maintenant - v.dernierAppui < verrou) return v;
  const etat = trierLegume(v.etat, cible, reglage);
  if (etat === v.etat) return v;
  return { etat, dernierAppui: maintenant };
}

/* ---------------------------------------------------------------- Déroulé d'un mini-défi */

/**
 * Règle de Fabio (12/12) : un mini-défi raté ne fait rien, on rejoue jusqu'à réussir.
 * demo → jeu → reussi (message puis sortie avec succès) ou rate (« Rejouer » relance une partie).
 * Seul « Passer » sort sans réussir ; la démonstration ne repasse jamais.
 */
export type PhaseMiniDefi = 'demo' | 'jeu' | 'reussi' | 'rate';

export interface DerouleMiniDefi {
  readonly phase: PhaseMiniDefi;
  /** 0 pour la première partie, +1 à chaque « Rejouer ». */
  readonly essai: number;
}

export type ActionMiniDefi =
  { type: 'commencer' } | { type: 'resultat'; reussi: boolean } | { type: 'rejouer' };

export const DEBUT_MINI_DEFI: DerouleMiniDefi = { phase: 'demo', essai: 0 };

export function derouler(e: DerouleMiniDefi, a: ActionMiniDefi): DerouleMiniDefi {
  switch (a.type) {
    case 'commencer':
      return e.phase === 'demo' ? { ...e, phase: 'jeu' } : e;
    case 'resultat':
      return e.phase === 'jeu' ? { ...e, phase: a.reussi ? 'reussi' : 'rate' } : e;
    case 'rejouer':
      return e.phase === 'rate' ? { phase: 'jeu', essai: e.essai + 1 } : e;
  }
}

/** Graine de la partie n° `essai` : la première garde la graine reçue, les suivantes en dérivent. */
export function graineDeLEssai(graine: number, essai: number): number {
  if (essai === 0) return graine;
  return (graine + Math.imul(essai, 0x9e3779b1)) >>> 0;
}
