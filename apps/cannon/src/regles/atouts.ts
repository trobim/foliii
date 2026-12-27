import { HEROS, SORTES } from './reglages';
import type { Ameliorations } from './progression';
import type { Atouts, Heros, PlanBase, Sorte } from './types';

/** Les niveaux d'obus que ce joueur a payés. */
export const niveauxObus = (a: Ameliorations): Partial<Record<Sorte, number>> =>
  Object.fromEntries(SORTES.map((s) => [s, a[s]]));
export const niveauxHeros = (a: Ameliorations): Partial<Record<Heros, number>> =>
  Object.fromEntries(HEROS.map((q) => [q, a[q]]));

/** La base du joueur, avec tout ce qu'il a acheté. */
export function baseDe(a: Ameliorations): PlanBase {
  // Deux ou trois canons demandent de la place.
  const place = 5 + a.canons;
  const large = 5 + (a.taille >= 2 ? 1 : 0) + (a.taille >= 5 ? 1 : 0) + (a.taille >= 7 ? 1 : 0);
  const haut = Math.min(2, Math.ceil(a.taille / 2)) + (a.taille >= 6 ? 1 : 0);
  const colonnes = Math.max(large, place);
  // Un agrandissement qui ne change pas la taille épaissit les murs, autant qu'un niveau de murs.
  const epais = a.taille - haut - (colonnes - place);
  return {
    colonnes,
    hauteur: 3 + haut,
    murs: 0.6 + Math.min(a.murs, 5) * 0.75 + Math.max(0, a.murs - 5) * 0.5 + epais * 0.5,
    cave: a.cave,
    canons: 1 + a.canons,
  };
}
export const atoutsDe = (a: Ameliorations): Atouts => ({
  puissance: a.canon,
  bouclier: a.bouclier,
  reparation: a.reparation,
  ventilateur: a.ventilateur,
  vigie: a.vigie * 5,
  obus: niveauxObus(a),
  heros: niveauxHeros(a),
});
