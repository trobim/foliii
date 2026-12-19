/**
 * Coin des aventures (choix de Fabio, 19 décembre 2026, rendu PORTAIL4 option 1) : au fond de
 * l'île carrée, derrière la route des villageois et hors de l'enclos, la place des cristaux (le
 * départ vers les mondes) et la piste de la course, côte à côte, posées sur la grille des tuiles.
 * Module pur (pas de Three.js) : testé seul.
 *
 * - La place des cristaux : un carré de CASES_PLACE × CASES_PLACE dalles, collé à la route et
 *   aligné sur sa colonne de gauche (la route y mène tout droit). Un cristal sur chaque coin, un
 *   par monde ; au centre, la dalle lumineuse 2 × 2 d'où l'on part.
 * - La course : trois couloirs droits le long de la route (AVENTURES.largeurs.course cases) ;
 *   l'arche de départ au bout gauche, le podium à l'autre bout. Les deux glissent dans la bande
 *   du fond (colonnes de la ferme, `aventures` ; Fabio, 19 décembre 2026).
 *
 * Tout suit l'île (plan.ts `Ile`) : quand la ferme grandit, la route recule et le coin des
 * aventures recule avec elle.
 */
import { AVENTURES, type MondeId, type PieceAventure } from '@foliii/content';
import type { Rect } from './formeScene';
import type { Ile } from './plan';

/** Côté de la place des cristaux (cases). */
export const CASES_PLACE = AVENTURES.largeurs.place;
/** Nombre de couloirs de la course. */
export const COULOIRS = 3;
/** Colonne de chaque pièce dans la bande (game-core `ColonnesAventures`). */
export type ColonnesScene = Readonly<Record<PieceAventure, number>>;

/**
 * Largeur utile de la bande du fond (cases) : la largeur de la route, moins une case d'herbe au
 * bout droit (rien ne colle à la porte de départ des villageois).
 */
export function largeurBande(ile: Ile): number {
  return ile.route.xMax - ile.route.xMin - 1;
}

const borne = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * Les colonnes gardées dans une bande de `largeur` cases, sans chevauchement (écart compris) :
 * chacune est d'abord ramenée dans la bande, puis la seconde (dans l'ordre de gauche à droite)
 * est poussée après la première, et la première recule si la seconde touche le bout.
 */
export function colonnesDans(c: ColonnesScene, largeur: number): ColonnesScene {
  const { largeurs, ecart } = AVENTURES;
  const [a, b]: [PieceAventure, PieceAventure] =
    c.place <= c.course ? ['place', 'course'] : ['course', 'place'];
  let ca = borne(Math.round(c[a]), 0, Math.max(0, largeur - largeurs[a]));
  let cb = borne(Math.round(c[b]), 0, Math.max(0, largeur - largeurs[b]));
  cb = Math.max(cb, ca + largeurs[a] + ecart);
  if (cb + largeurs[b] > largeur) {
    cb = Math.max(0, largeur - largeurs[b]);
    ca = Math.max(0, Math.min(ca, cb - ecart - largeurs[a]));
  }
  return { [a]: ca, [b]: cb } as unknown as ColonnesScene;
}

/** Un cristal sur un coin de la place : le monde, et le centre de sa case. */
/** Ce qu'un cristal ouvre : un monde, ou le retour à la ferme (au Mont Givre). */
export type IdCristal = MondeId | 'ferme';

export interface CristalPlace {
  monde: IdCristal;
  x: number;
  z: number;
}

export interface PlanAventure {
  /** La place des cristaux (dalles). */
  place: Rect;
  /** La dalle lumineuse au centre (2 × 2), d'où l'on part. */
  depart: Rect;
  /** Les quatre cristaux, un par coin ; la Neige d'abord (coin gauche de l'écran). */
  cristaux: readonly CristalPlace[];
  /** La piste de la course (les couloirs, tuiles de sable). */
  piste: Rect;
  /** L'arche de départ : centre au sol, en travers des couloirs (au bout près de la place). */
  arche: { x: number; z: number };
  /** Le podium, au bout de la piste. */
  podium: { x: number; z: number };
}

/**
 * Le coin des aventures d'une île (voir l'en-tête), avec la place et la course aux colonnes
 * `colonnes` (AVENTURES.depart par défaut), gardées dans la bande (`colonnesDans`).
 */
export function aventureDe(
  ile: Ile,
  colonnes: ColonnesScene = AVENTURES.depart,
): PlanAventure {
  const { route } = ile;
  const c = CASES_PLACE;
  const col = colonnesDans(colonnes, largeurBande(ile));
  const place: Rect = {
    xMin: route.xMin + col.place,
    xMax: route.xMin + col.place + c,
    zMin: route.zMin - c,
    zMax: route.zMin,
  };
  const depart: Rect = {
    xMin: place.xMin + 1,
    xMax: place.xMax - 1,
    zMin: place.zMin + 1,
    zMax: place.zMax - 1,
  };
  // À l'écran (caméra depuis +x, +z), le coin (xMin, zMax) est à gauche, (xMax, zMin) à droite.
  const cristaux: CristalPlace[] = [
    { monde: 'neige', x: place.xMin + 0.5, z: place.zMax - 0.5 },
    { monde: 'volcan', x: place.xMin + 0.5, z: place.zMin + 0.5 },
    { monde: 'jungle', x: place.xMax - 0.5, z: place.zMin + 0.5 },
    { monde: 'espace', x: place.xMax - 0.5, z: place.zMax - 0.5 },
  ];
  const piste: Rect = {
    xMin: route.xMin + col.course,
    xMax: route.xMin + col.course + AVENTURES.largeurs.course,
    zMin: route.zMin - COULOIRS,
    zMax: route.zMin,
  };
  const milieu = (piste.zMin + piste.zMax) / 2;
  return {
    place,
    depart,
    cristaux,
    piste,
    arche: { x: piste.xMin + 0.5, z: milieu },
    podium: { x: piste.xMax - 0.5, z: milieu },
  };
}

/** Vrai si le centre de case (x, z) est dans le rectangle `r`. */
export function dans(r: Rect, x: number, z: number): boolean {
  return x > r.xMin && x < r.xMax && z > r.zMin && z < r.zMax;
}
