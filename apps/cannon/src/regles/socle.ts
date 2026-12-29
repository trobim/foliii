import { BLOC, BORD, LARGEUR, SOL } from './reglages';
import type { Camp, Niveau, PlanBase } from './types';

/** Sur quoi repose un château : le sol, un chariot qui roule, ou des planches clouées à une falaise. */
export const ROUES = {
  /** Du sol au plancher du chariot. */
  haut: 20,
  arriere: -10,
  avant: 30,
  /** La route : jusque-là, rien ne dépasse et rien ne se creuse. */
  route: 156,
} as const;
export const FALAISE = { demi: 56, haut: 62, bas: 198 } as const;

type Vu = Pick<Niveau, 'special' | 'graine' | 'bases'>;
export const surRoues = (n: Pick<Niveau, 'special'>): boolean => n.special === 'roues';
export const enFalaise = (n: Pick<Niveau, 'special'>): boolean => n.special === 'falaise';
/** Le milieu de l'obstacle, le même pour les règles et le dessin (cratère du volcan). */
export const milieuDe = (n: Pick<Niveau, 'graine' | 'duel'>): number =>
  LARGEUR / 2 + (n.duel ? 0 : (n.graine % 17) - 8);

/** Le mur de roche où ce château est cloué. */
export const murDe = (n: Vu, camp: Camp): number =>
  milieuDe(n) + (camp === 0 ? -FALAISE.demi : FALAISE.demi);
/** La colonne numéro `i`, 0 à l'arrière, comptée depuis le bord de l'écran. */
export const colonne = (camp: Camp, i: number): number =>
  camp === 0 ? BORD + i * BLOC : LARGEUR - BORD - (i + 1) * BLOC;

const caveDe = (p: PlanBase): number => Math.min(2, p.cave ?? 0);
/** Le coin en haut à gauche du bloc de la colonne `i`, rangée `j`. Sans terre où creuser, la cave s'empile. */
export function caseDe(n: Vu, camp: Camp, i: number, j: number): { x: number; y: number } {
  if (enFalaise(n)) {
    const loin = (j + 1 + caveDe(n.bases[camp])) * BLOC;
    // Couché : l'arrière est en bas, le toit pointe vers le vide.
    return {
      x: camp === 0 ? murDe(n, 0) - loin : murDe(n, 1) + loin - BLOC,
      y: FALAISE.bas - (i + 1) * BLOC,
    };
  }
  const monte = surRoues(n) ? ROUES.haut + caveDe(n.bases[camp]) * BLOC : 0;
  return { x: colonne(camp, i), y: SOL - monte - (j + 1) * BLOC };
}
/** Le pied de ce qui se tient au bout de la colonne `i`, haute de `h` rangées. */
export function piedDe(n: Vu, camp: Camp, i: number, h: number): { x: number; y: number } {
  const c = caseDe(n, camp, i, h - 1);
  if (!enFalaise(n)) return { x: c.x + BLOC / 2, y: c.y };
  return { x: camp === 0 ? c.x : c.x + BLOC, y: c.y + BLOC / 2 };
}
/** Le bout de l'affût, à `loin` du pied : vers le haut, ou vers le vide sur une falaise. */
export const audessus = (
  n: Pick<Niveau, 'special'>,
  camp: Camp,
  pied: { x: number; y: number },
  loin: number,
): { x: number; y: number } =>
  enFalaise(n)
    ? { x: pied.x + (camp === 0 ? -loin : loin), y: pied.y }
    : { x: pied.x, y: pied.y - loin };

/** De combien ce chariot peut rouler, vers l'arrière et vers l'avant. */
export function courseDe(n: Pick<Niveau, 'bases'>, camp: Camp): [number, number] {
  const bord = BORD + n.bases[camp].colonnes * BLOC;
  return [ROUES.arriere, Math.max(6, Math.min(ROUES.avant, ROUES.route - 8 - bord))];
}
