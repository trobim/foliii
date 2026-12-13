import type { NidId } from '@foliii/content';
import {
  apparenceNid,
  nidDe,
  progressionNid,
  type ApparenceNid,
  type Ferme,
} from '@foliii/game-core';

/**
 * Le nid douillet vu par la scène, en 4 apparences (`apparenceNid` de @foliii/game-core) :
 * - `plat` : paille tassée (nid vide, à préparer) ;
 * - `prepare` : paille gonflée, bien ronde (mini-défi raté) ;
 * - `dore` : préparé + reflets dorés et petite lueur douce (mini-défi réussi) ;
 * - `occupe` : le duo y fait la sieste 💤, barre de progression au-dessus.
 *
 * Module pur (pas de Three.js) : Prairie, NidDouillet et l'interface l'importent sans boucle.
 */
export type NidEnScene =
  | { apparence: 'plat' | 'prepare' | 'dore' }
  | {
      apparence: 'occupe';
      /** Ids du duo : ils trottinent au nid et y dorment. */
      parents: readonly [string, string];
      /** Avancement de 0 (début de la sieste) à 1 (naissance). */
      progression: number;
      /** Le nid avait été préparé avec le mini-défi réussi : il garde ses reflets dorés. */
      dore?: boolean | undefined;
    };

/**
 * Ce que l'interface donne à la scène à partir de la ferme, pour le nid `quelNid` (le nid de
 * départ par défaut, `nid2` pour celui du Jardin des copains ; état à 3 valeurs : `nidDe`).
 */
export function nidEnScene(ferme: Ferme, maintenant: number, quelNid: NidId = 'nid'): NidEnScene {
  const apparence = apparenceNid(ferme, quelNid);
  const nid = nidDe(ferme, quelNid);
  if (apparence === 'occupe' && nid.etat === 'occupe') {
    return {
      apparence,
      parents: nid.parents,
      progression: progressionNid(ferme, maintenant, quelNid)?.progression ?? 0,
      dore: nid.bonusMiniDefi,
    };
  }
  return { apparence: apparence === 'occupe' ? 'prepare' : apparence };
}

/** Le duo au nid (ids), seulement pendant la sieste. */
export function dormeurs(nid: NidEnScene | null | undefined): readonly [string, string] | null {
  return nid?.apparence === 'occupe' ? nid.parents : null;
}

/**
 * Forme visée du nid : `gonfle` (0 paille tassée, 1 paille gonflée) et `or` (0 rien, 1 reflets
 * dorés et lueur). La scène les rejoint en douceur (ou d'un coup en mouvement réduit).
 */
export function formeNid(nid: NidEnScene | null | undefined): { gonfle: number; or: number } {
  const apparence: ApparenceNid = nid?.apparence ?? 'plat';
  if (apparence === 'plat') return { gonfle: 0, or: 0 };
  if (apparence === 'prepare') return { gonfle: 1, or: 0 };
  if (apparence === 'dore') return { gonfle: 1, or: 1 };
  return { gonfle: 1, or: nid?.apparence === 'occupe' && nid.dore ? 1 : 0 };
}

/** Rapproche `actuel` de `cible` en douceur (vitesse par seconde), ou d'un coup si `immediat`. */
export function versCible(
  actuel: number,
  cible: number,
  dt: number,
  vitesse: number,
  immediat: boolean,
): number {
  if (immediat) return cible;
  const v = actuel + (cible - actuel) * (1 - Math.exp(-dt * vitesse));
  return Math.abs(cible - v) < 1e-3 ? cible : v;
}
