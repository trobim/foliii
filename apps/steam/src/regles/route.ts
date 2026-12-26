import { DEMI_LARGEUR } from './reglages';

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

export class Route {
  private readonly trace: readonly Pas[];
  /** Ce qui est peint au-dessus du départ, du départ vers le haut de l'écran. */
  private readonly approche: readonly Pas[];
  readonly longueur: number;
  constructor(points: readonly Point[], approche: readonly Point[] = []) {
    this.trace = tracer(points);
    this.longueur = (this.trace.length - 1) * PAS;
    const { x, y, dx, dy } = this.trace[0]!;
    // Juste avant le départ, déjà dans le sens de la route : le rang n'y tourne pas d'un coup.
    const elan = { x: x - dx * 60, y: y - dy * 60 };
    const loin = approche.length
      ? approche
      : [800, 600, 400, 200].map((h) => ({ x: elan.x, y: y - h }));
    this.approche = tracer([...loin, elan, { x, y }]).reverse();
  }
  /** Où on est après `d` pas sur la route (moins de 0 : pas encore au départ), à `voie` (de -1 à 1) de son milieu. */
  sur(d: number, voie: number): Pas {
    const trace = d < 0 ? this.approche : this.trace;
    const p = trace[Math.min(trace.length - 1, Math.round(Math.abs(d) / PAS))]!;
    const e = voie * DEMI_LARGEUR;
    return { ...p, x: p.x - p.dy * e, y: p.y + p.dx * e };
  }
}
