/**
 * Les trois mini-jeux du Mont Braise, sans écran ni hasard caché (graine et temps en paramètre) :
 * les pierres chaudes, souffler sur les braises, la grimpe de Mimou. Chiffres dans
 * packages/content/src/volcan.ts ; des robots vérifient que tout se gagne (logique.test.ts).
 */
import {
  GRIMPE,
  PIERRES_CHAUDES,
  SOUFFLE,
  type GenreCorniche,
  type GenrePierre,
  type Progression,
} from '@foliii/content';
import { creerHasard } from '@foliii/game-core';

/** Pas de temps le plus long d'un calcul (un onglet qui dort ne fait pas perdre). */
const PAS_MAX = 0.05;

/** Découpe `dt` en petits pas : le jeu donne le même résultat à 30 ou 120 images par seconde. */
function enPas<E>(etat: E, dt: number, avancer: (e: E, dt: number) => E): E {
  let e = etat;
  let reste = Math.min(Math.max(0, dt), 0.25);
  while (reste > 1e-6) {
    const pas = Math.min(PAS_MAX, reste);
    e = avancer(e, pas);
    reste -= pas;
  }
  return e;
}

/** Valeur d'une progression au niveau `niveau` (nombre de Braise déjà adoptées). */
export function auNiveauVolcan([debut, fin]: Progression, niveau: number): number {
  const p = Math.max(0, Math.min(1, niveau / PIERRES_CHAUDES.niveauMax));
  return debut + (fin - debut) * p;
}

/* ============================================================================
 * 1. Les pierres chaudes
 * ========================================================================== */

export interface Pierre {
  genre: GenrePierre;
  /** Plongeuse : décalage de son cycle (s). */
  phase: number;
}

/** Une rangée : une pierre ou rien par colonne (gauche, milieu, droite). */
export type Rangee = readonly (Pierre | null)[];

export interface EtatPierres {
  rangees: readonly Rangee[];
  niveau: number;
  t: number;
  /** Où est Popcorn : rangée (−1 = la rive de départ) et colonne. */
  rang: number;
  col: number;
  /** Temps passé sur cette pierre. */
  pose: number;
  /** Saut en cours vers cette place, et son avancée (0 à 1). `rangees.length` = l'autre rive. */
  vers: { rang: number; col: number } | null;
  saut: number;
  /** Plouf en cours : temps restant avant de repartir de la rive. */
  plouf: number;
  ploufs: number;
  fin: boolean;
}

/** Nombre de rangées à traverser (`retour` : la Braise a filé, rivière plus courte). */
export function nombreRangees(niveau: number, retour: boolean): number {
  const P = PIERRES_CHAUDES;
  if (retour) return P.rangeesRetour;
  return P.rangees[Math.min(niveau, P.rangees.length - 1)]!;
}

/**
 * Tire une rivière : un chemin sûr d'un bord à l'autre (une colonne d'écart au plus d'une rangée
 * à la suivante), et des pierres en plus, jamais en cul-de-sac.
 */
export function tirerRiviere(graine: number, niveau: number, retour = false): Rangee[] {
  const P = PIERRES_CHAUDES;
  const h = creerHasard(graine);
  const orange = auNiveauVolcan(P.chanceOrange, niveau);
  const plongeuse = auNiveauVolcan(P.chancePlongeuse, niveau);
  const cycle = auNiveauVolcan(P.cycle, niveau);
  const tirer = (): Pierre => {
    const x = h();
    const genre = x < orange ? 'orange' : x < orange + plongeuse ? 'plongeuse' : 'grise';
    return { genre, phase: h() * cycle };
  };
  let chemin = Math.floor(h() * P.colonnes);
  const rangees: Rangee[] = [];
  for (let r = 0; r < nombreRangees(niveau, retour); r++) {
    if (r > 0) {
      chemin = Math.max(0, Math.min(P.colonnes - 1, chemin + Math.floor(h() * 3) - 1));
    }
    const ici = chemin;
    rangees.push(
      Array.from({ length: P.colonnes }, (_, c) => {
        if (c !== ici) return h() < auNiveauVolcan(P.chanceEnPlus, niveau) ? tirer() : null;
        return tirer();
      }),
    );
  }
  // Pas de cul-de-sac : une pierre sans suite à portée disparaît, et une pierre suivie seulement
  // de plongeuses devient grise (on a le temps d'attendre qu'elles ressortent).
  for (let r = rangees.length - 2; r >= 0; r--) {
    const suite = rangees[r + 1]!;
    rangees[r] = rangees[r]!.map((p, c) => {
      const suites = suite.filter((q, d) => q !== null && Math.abs(d - c) <= 1);
      if (!p || suites.length === 0) return null;
      return suites.every((q) => q!.genre === 'plongeuse') ? { ...p, genre: 'grise' } : p;
    });
  }
  return rangees;
}

export function demarrerPierres(graine: number, niveau: number, retour = false): EtatPierres {
  return {
    rangees: tirerRiviere(graine, niveau, retour),
    niveau,
    t: 0,
    rang: -1,
    col: 1,
    pose: 0,
    vers: null,
    saut: 0,
    plouf: 0,
    ploufs: 0,
    fin: false,
  };
}

/** Une plongeuse à l'instant `t` : dehors, bientôt sous la lave (bulles), ou dessous. */
export function etatPlongeuse(p: Pierre, t: number, niveau: number): 'dehors' | 'bulles' | 'sous' {
  if (p.genre !== 'plongeuse') return 'dehors';
  const P = PIERRES_CHAUDES;
  const cycle = auNiveauVolcan(P.cycle, niveau);
  const dehors = auNiveauVolcan(P.dehors, niveau) * cycle;
  const u = (t + p.phase) % cycle;
  return u >= dehors ? 'sous' : u >= dehors - P.alerte ? 'bulles' : 'dehors';
}

/** Temps qu'une pierre tient sous Popcorn (une plongeuse : elle suit son cycle). */
export function tient(p: Pierre, niveau: number): number {
  const P = PIERRES_CHAUDES;
  if (p.genre === 'plongeuse') return Infinity;
  return auNiveauVolcan(p.genre === 'orange' ? P.tientOrange : P.tientGrise, niveau);
}

/** Les places où Popcorn peut sauter : la rangée suivante, une colonne d'écart au plus. */
export function sautsPossibles(e: EtatPierres): { rang: number; col: number }[] {
  if (e.vers || e.plouf > 0 || e.fin) return [];
  const rang = e.rang + 1;
  if (rang >= e.rangees.length) return [{ rang, col: e.col }];
  return e.rangees[rang]!.flatMap((p, col) =>
    // De la rive, on peut choisir n'importe quelle pierre de la première rangée.
    p && (e.rang < 0 || Math.abs(col - e.col) <= 1) ? [{ rang, col }] : [],
  );
}

export function sauterVers(e: EtatPierres, col: number): EtatPierres {
  const possibles = sautsPossibles(e);
  const but = possibles.find((p) => p.col === col || p.rang >= e.rangees.length);
  return but ? { ...e, vers: but, saut: 0 } : e;
}

const tomber = (e: EtatPierres): EtatPierres => ({
  ...e,
  vers: null,
  saut: 0,
  plouf: PIERRES_CHAUDES.plouf,
  ploufs: e.ploufs + 1,
});

export const avancerPierres = (etat: EtatPierres, dt: number): EtatPierres =>
  enPas(etat, dt, (e0, pas) => {
    if (e0.fin) return e0;
    const e = { ...e0, t: e0.t + pas };
    if (e.plouf > 0) {
      const plouf = e.plouf - pas;
      // Retour à la rive : la rivière, elle, n'a pas bougé.
      return plouf > 0 ? { ...e, plouf } : { ...e, plouf: 0, rang: -1, col: 1, pose: 0 };
    }
    if (e.vers) {
      const saut = e.saut + pas / PIERRES_CHAUDES.saut;
      if (saut < 1) return { ...e, saut };
      const { rang, col } = e.vers;
      const arrive = { ...e, rang, col, vers: null, saut: 0, pose: 0 };
      if (rang >= e.rangees.length) return { ...arrive, fin: true };
      const p = e.rangees[rang]![col]!;
      return etatPlongeuse(p, e.t, e.niveau) === 'sous' ? tomber(arrive) : arrive;
    }
    if (e.rang < 0) return e;
    const p = e.rangees[e.rang]![e.col]!;
    const pose = e.pose + pas;
    if (pose >= tient(p, e.niveau) || etatPlongeuse(p, e.t, e.niveau) === 'sous') return tomber(e);
    return { ...e, pose };
  });

/** Place d'une pierre (ou d'une rive) dans la scène : x vers la droite, z vers le fond (négatif). */
export function placePierre(rang: number, col: number, total: number): { x: number; z: number } {
  const P = PIERRES_CHAUDES;
  const rive = rang < 0 || rang >= total;
  // Un petit décalage toujours pareil : les pierres ne sont pas rangées au cordeau.
  const d = rive ? 0 : Math.sin(rang * 12.9 + col * 4.7) * 0.22;
  const dz = rive ? 0 : Math.cos(rang * 5.3 + col * 9.1) * 0.16;
  return {
    x: rang < 0 ? 0 : (col - 1) * P.ecartX + d,
    z: -(rang + 1) * P.ecartZ + dz - (rang >= total ? 0.35 : 0),
  };
}

/* ============================================================================
 * 2. Souffler sur les braises
 * ========================================================================== */

export interface EtatSouffle {
  niveau: number;
  /** Hauteur de la flamme (0 à 1) et sa vitesse. */
  h: number;
  v: number;
  vert: { milieu: number; hauteur: number };
  /** Temps gagné dans le vert (la réussite vient à `tenir`). */
  tenu: number;
  tenir: number;
  /** Temps passé tout en haut ou tout en bas. */
  bord: number;
  reussites: number;
  erreurs: number;
  dernier: 'reussi' | 'fort' | 'faible' | null;
  pause: number;
  /** Faux jusqu'au premier souffle : on a le temps de lire. */
  lance: boolean;
  graine: number;
}

function tirerVert(graine: number, numero: number, niveau: number, reussites: number) {
  const S = SOUFFLE;
  const h = creerHasard(graine + numero * 7919);
  const hauteur = auNiveauVolcan(S.vert, niveau) * S.retrecit ** reussites;
  const [bas, haut] = S.milieu;
  return { milieu: bas! + h() * (haut! - bas!), hauteur };
}

export function demarrerSouffle(graine: number, niveau: number): EtatSouffle {
  return {
    niveau,
    h: SOUFFLE.depart,
    v: 0,
    vert: tirerVert(graine, 0, niveau, 0),
    tenu: 0,
    tenir: auNiveauVolcan(SOUFFLE.tenir, niveau),
    bord: 0,
    reussites: 0,
    erreurs: 0,
    dernier: null,
    pause: 0,
    lance: false,
    graine,
  };
}

export const dansLeVert = (e: Pick<EtatSouffle, 'h' | 'vert'>): boolean =>
  Math.abs(e.h - e.vert.milieu) <= e.vert.hauteur / 2;

export const soufflePerdu = (e: EtatSouffle): boolean => e.erreurs >= SOUFFLE.erreurs;

export const avancerSouffle = (etat: EtatSouffle, dt: number, souffle: boolean): EtatSouffle =>
  enPas(etat, dt, (e, pas) => {
    const S = SOUFFLE;
    if (soufflePerdu(e)) return e;
    if (!e.lance && !souffle) return e;
    if (e.pause > 0) return { ...e, pause: Math.max(0, e.pause - pas), lance: true };
    const force = souffle
      ? auNiveauVolcan(S.monte, e.niveau)
      : -auNiveauVolcan(S.descend, e.niveau);
    let v = Math.max(-S.vitesseMax, Math.min(S.vitesseMax, e.v + force * pas));
    let h = e.h + v * pas;
    if (h <= 0 || h >= 1) {
      h = Math.max(0, Math.min(1, h));
      v = 0;
    }
    const bord = h === 0 || h === 1 ? e.bord + pas : 0;
    const n = { ...e, lance: true, h, v, bord };
    if (bord >= S.tolerance) {
      return {
        ...n,
        h: S.depart,
        v: 0,
        bord: 0,
        tenu: 0,
        erreurs: e.erreurs + 1,
        dernier: h === 1 ? 'fort' : 'faible',
        pause: S.pause,
      };
    }
    const tenu = dansLeVert(n) ? e.tenu + pas : Math.max(0, e.tenu - pas * S.oubli);
    if (tenu < e.tenir) return { ...n, tenu, dernier: tenu > 0.3 ? null : e.dernier };
    const reussites = e.reussites + 1;
    return {
      ...n,
      v: 0,
      tenu: 0,
      reussites,
      vert: tirerVert(e.graine, reussites, e.niveau, reussites),
      dernier: 'reussi',
      pause: S.pause,
    };
  });

/* ============================================================================
 * 3. La grimpe de Mimou
 * ========================================================================== */

export interface Corniche {
  genre: GenreCorniche;
  phase: number;
}
export type Etage = readonly (Corniche | null)[];

export interface EtatGrimpe {
  /** Étage 0 : le fond du cratère (trois places sûres). */
  etages: readonly Etage[];
  t: number;
  /** Compte à rebours (négatif : c'est parti). */
  depart: number;
  etage: number;
  col: number;
  pose: number;
  vers: { etage: number; col: number } | null;
  saut: number;
  /** Repoussé par la vapeur (temps restant). */
  etourdi: number;
  /** Hauteur de Mimou et de la mousse, en étages. */
  mimou: number;
  mousse: number;
  fin: 'gagne' | 'perdu' | 'mousse' | null;
}

/**
 * Tire la cheminée : de chaque corniche où l'on peut se tenir, il y a toujours une roche sûre à
 * une colonne d'écart au plus à l'étage du dessus.
 */
export function tirerCheminee(graine: number): Etage[] {
  const G = GRIMPE;
  const h = creerHasard(graine);
  const roche = (): Corniche => ({ genre: 'roche', phase: 0 });
  const etages: Etage[] = [Array.from({ length: G.colonnes }, roche)];
  let sure = 1;
  for (let k = 1; k < G.etages; k++) {
    sure = Math.max(0, Math.min(G.colonnes - 1, sure + Math.floor(h() * 3) - 1));
    const etage: (Corniche | null)[] = Array.from({ length: G.colonnes }, (_, c) => {
      // Un courant d'air dépose toujours sur une roche : au-dessus de lui, dans sa colonne.
      if (c === sure || etages[k - G.bond + 1]?.[c]?.genre === 'courant') return roche();
      if (h() >= G.chances.enPlus) return null;
      const x = h();
      const { courant, fissuree, vapeur } = G.chances;
      // Pas de courant d'air tout en haut : il n'y a plus rien au-dessus.
      const porte = x < courant && k < G.etages - G.bond;
      const genre: GenreCorniche = porte
        ? 'courant'
        : x < courant + fissuree
          ? 'fissuree'
          : x < courant + fissuree + vapeur
            ? 'vapeur'
            : 'roche';
      return { genre, phase: h() * G.cycleVapeur };
    });
    const avant = etages[k - 1]!;
    avant.forEach((p, c) => {
      if (!p) return;
      const ok = etage.some((q, d) => q?.genre === 'roche' && Math.abs(d - c) <= 1);
      if (!ok) etage[1] = roche();
    });
    etages.push(etage);
  }
  return etages;
}

export function demarrerGrimpe(graine: number): EtatGrimpe {
  return {
    etages: tirerCheminee(graine),
    t: 0,
    depart: GRIMPE.depart,
    etage: 0,
    col: 1,
    pose: 0,
    vers: null,
    saut: 0,
    etourdi: 0,
    mimou: 0,
    mousse: GRIMPE.mousseDepart,
    fin: null,
  };
}

/** La vapeur de cette corniche souffle à l'instant `t`. */
export const vapeurSouffle = (p: Corniche, t: number): boolean =>
  p.genre === 'vapeur' &&
  (t + p.phase) % GRIMPE.cycleVapeur < GRIMPE.souffle * GRIMPE.cycleVapeur;

/** Les corniches à portée : l'étage du dessus, une colonne d'écart au plus (tout en haut : la sortie). */
export function prises(e: EtatGrimpe): { etage: number; col: number }[] {
  if (e.vers || e.etourdi > 0 || e.fin || e.depart > 0) return [];
  const etage = e.etage + 1;
  if (etage >= e.etages.length) return [{ etage, col: 1 }];
  return e.etages[etage]!.flatMap((p, col) =>
    p && Math.abs(col - e.col) <= 1 ? [{ etage, col }] : [],
  );
}

export function grimperVers(e: EtatGrimpe, col: number): EtatGrimpe {
  const but = prises(e).find((p) => p.col === col || p.etage >= e.etages.length);
  return but ? { ...e, vers: but, saut: 0 } : e;
}

export const avancerGrimpe = (etat: EtatGrimpe, dt: number): EtatGrimpe =>
  enPas(etat, dt, (e0, pas) => {
    const G = GRIMPE;
    if (e0.fin) return e0;
    if (e0.depart > 0) return { ...e0, depart: e0.depart - pas };
    let e: EtatGrimpe = { ...e0, t: e0.t + pas };
    // Mimou grimpe à son rythme, un peu plus vite puis un peu moins ; la mousse suit le joueur.
    e.mimou += G.mimou * (1 + Math.sin(e.t * 0.9) * G.variation) * pas;
    e.mousse = Math.max(e.mousse + G.mousse * pas, e.etage - G.mousseLoin);
    if (e.etourdi > 0) e.etourdi = Math.max(0, e.etourdi - pas);
    else if (e.vers) {
      e.saut += pas / G.saut;
      if (e.saut >= 1) {
        const { etage, col } = e.vers;
        const p = e.etages[etage]?.[col];
        e = { ...e, vers: null, saut: 0 };
        if (!p) return { ...e, etage, fin: 'gagne' };
        if (vapeurSouffle(p, e.t)) e.etourdi = G.etourdi;
        else {
          e = { ...e, etage, col, pose: 0 };
          // Le courant d'air porte plus haut, toujours sur une roche.
          if (p.genre === 'courant') e.etage = etage + G.bond - 1;
        }
      }
    } else {
      e.pose += pas;
      const p = e.etages[e.etage]![e.col];
      if (p?.genre === 'fissuree' && e.pose >= G.fissure) {
        // Elle s'effrite : on retombe d'un étage, sur la corniche la plus proche.
        const dessous = e.etages[e.etage - 1]!;
        const col = [e.col, 1, 0, 2].find((c) => dessous[c])!;
        e = { ...e, etage: e.etage - 1, col, pose: 0, etourdi: G.etourdi / 2 };
      }
    }
    if (e.mousse >= e.etage) return { ...e, fin: 'mousse' };
    if (e.mimou >= e.etages.length) return { ...e, fin: 'perdu' };
    return e;
  });
