/**
 * Coin des aventures (19 décembre 2026) : la place des cristaux et la course glissent dans la
 * bande derrière l'enclos (AVENTURES de content). On garde la colonne de chacune, comptée depuis
 * le bord gauche de la bande ; la scène les garde dans la bande réelle (qui grandit avec l'île).
 */
import { AVENTURES, PIECES_AVENTURE, type PieceAventure } from '@foliii/content';
import type { Ferme, Message } from './types';

/** Colonne de chaque pièce dans la bande. */
export type ColonnesAventures = Readonly<Record<PieceAventure, number>>;

/** Où sont la place et la course : celles de la ferme, sinon celles du départ. */
export function colonnesAventures(ferme: Pick<Ferme, 'aventures'>): ColonnesAventures {
  return ferme.aventures ?? AVENTURES.depart;
}

/** Les deux pièces tiennent sans se toucher (écart compris) et restent dans les bornes. */
export function colonnesValides(c: ColonnesAventures): boolean {
  const ok = PIECES_AVENTURE.every(
    (p) => Number.isInteger(c[p]) && c[p] >= 0 && c[p] <= AVENTURES.colonneMax,
  );
  if (!ok) return false;
  const [a, b] =
    c.place <= c.course ? (['place', 'course'] as const) : (['course', 'place'] as const);
  return c[a] + AVENTURES.largeurs[a] + AVENTURES.ecart <= c[b];
}

/**
 * Pose la place et la course à ces colonnes (après un glissé, la scène a pu pousser l'autre
 * pièce : les deux arrivent ensemble). Refuse (ferme inchangée) si elles se chevauchent ou
 * sortent des bornes.
 */
export function deplacerAventure(
  ferme: Ferme,
  colonnes: ColonnesAventures,
): { ok: boolean; ferme: Ferme; message: Message } {
  const apres = { place: colonnes.place, course: colonnes.course };
  if (!colonnesValides(apres)) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'placement', cle: 'aventureTouche', valeurs: {} },
    };
  }
  return {
    ok: true,
    ferme: { ...ferme, aventures: apres },
    message: { groupe: 'placement', cle: 'pose', valeurs: {} },
  };
}
