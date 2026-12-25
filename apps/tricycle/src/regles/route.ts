import type { Niveau } from './types';

/** Le milieu de la route, à `s` pas du départ : deux vagues, droites au départ. */
export function milieu({ graine, virages }: Pick<Niveau, 'graine' | 'virages'>, s: number): number {
  const depart = Math.min(1, Math.max(0, s / 700));
  const p = (Math.abs(graine) % 628) / 100;
  return (
    virages *
    depart *
    (0.7 * Math.sin(s / 260 + p) -
      0.7 * Math.sin(p) * (1 - depart) +
      0.3 * Math.sin(s / 143 + 2 * p))
  );
}
