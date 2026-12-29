import { BLOC, SOL } from './reglages';
import { canonsDe } from './partie';
import type { Partie } from './types';

/** Ce que chaque bloc de la tour géante encaisse encore, dans l'ordre où on l'a bâtie ; 0 : parti. */
export function etatTour(p: Partie): number[] {
  // Les numéros se suivent : d'abord mon château, puis la tour.
  const premier = p.depart[0] + 1;
  const etat = Array<number>(p.depart[1]).fill(0);
  for (const b of p.blocs) if (b.camp === 1) etat[b.id - premier] = b.pv;
  return etat;
}

/** Ce qu'on a cassé reste cassé : la tour reprend là où on l'avait laissée, bien tassée. */
export function reprendreTour(p: Partie, etat: readonly number[]): void {
  if (!p.niveau.bases[1].geante || etat.length !== p.depart[1]) return;
  const premier = p.depart[0] + 1;
  const reste = (id: number): number => etat[id - premier] ?? 0;
  const cloche = p.blocs.find((b) => b.camp === 1 && b.matiere === 'cloche')!;
  if (!(reste(cloche.id) > 0)) return;
  p.blocs = p.blocs.filter((b) => b.camp === 0 || reste(b.id) > 0);
  const hauts = new Map<number, number>();
  for (const b of p.blocs) {
    if (b.camp === 0) continue;
    b.pv = Math.min(b.pv, reste(b.id));
    b.y = (hauts.get(b.x) ?? SOL) - BLOC;
    hauts.set(b.x, b.y);
  }
  for (const c of canonsDe(p, 1)) c.y = hauts.get(c.x - BLOC / 2) ?? SOL;
}
