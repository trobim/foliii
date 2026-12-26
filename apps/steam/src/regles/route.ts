import { ROUTE } from './reglages';

export interface Point {
  readonly x: number;
  readonly y: number;
}
interface Pas extends Point {
  /** La direction de la marche, de longueur 1. */
  readonly dx: number;
  readonly dy: number;
}

const PAS = 8;

/** Une courbe douce qui passe par tous les points (Catmull-Rom), puis un point tous les 8. */
function tracer(points: readonly Point[]): Pas[] {
  const q = [points[0]!, ...points, points.at(-1)!];
  const fins: Point[] = [];
  for (let i = 1; i < q.length - 2; i++) {
    const [a, b, c, d] = [q[i - 1]!, q[i]!, q[i + 1]!, q[i + 2]!];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      const f = (v: 'x' | 'y'): number =>
        0.5 *
        (2 * b[v] +
          (c[v] - a[v]) * t +
          (2 * a[v] - 5 * b[v] + 4 * c[v] - d[v]) * t * t +
          (3 * b[v] - a[v] - 3 * c[v] + d[v]) * t ** 3);
      fins.push({ x: f('x'), y: f('y') });
    }
  }
  fins.push(points.at(-1)!);
  const pas: Pas[] = [];
  let reste = 0;
  for (let i = 1; i < fins.length; i++) {
    const [a, b] = [fins[i - 1]!, fins[i]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    for (; reste < l; reste += PAS) {
      const t = reste / l;
      const [dx, dy] = [(b.x - a.x) / l, (b.y - a.y) / l];
      pas.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx, dy });
    }
    reste -= l;
  }
  return pas;
}

const TRACE = tracer(ROUTE.points);
export const LONGUEUR = (TRACE.length - 1) * PAS;

/** Où on est après `d` pas sur la route, à `voie` (de -1 à 1) de son milieu. */
export function surLaRoute(d: number, voie: number): Pas {
  const p = TRACE[Math.max(0, Math.min(TRACE.length - 1, Math.round(d / PAS)))]!;
  const e = voie * ROUTE.demiLargeur;
  return { ...p, x: p.x - p.dy * e, y: p.y + p.dx * e };
}
