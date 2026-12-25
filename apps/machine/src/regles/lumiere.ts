import { traitsDe } from './pieces';
import { ETAGERE, GLACE, HAUTEUR, LARGEUR, LOUPE, PORTE, SEAU, SOLEIL, SOL } from './reglages';
import type { Piece, Point, Rayon, Trait } from './types';

/** À quelle distance le rayon coupe ce trait, ou null. */
export function couper(o: Point, d: Point, { a, b }: Trait): number | null {
  const [ex, ey] = [b.x - a.x, b.y - a.y];
  const det = d.x * ey - d.y * ex;
  if (Math.abs(det) < 1e-9) return null;
  const [fx, fy] = [a.x - o.x, a.y - o.y];
  const t = (fx * ey - fy * ex) / det;
  const u = (fx * d.y - fy * d.x) / det;
  return t > 0.01 && u >= 0 && u <= 1 ? t : null;
}

const boite = (g: number, h: number, d: number, b: number): Trait[] => {
  const [p, q, r, s] = [
    { x: g, y: h },
    { x: d, y: h },
    { x: d, y: b },
    { x: g, y: b },
  ];
  return [
    { a: p, b: q },
    { a: q, b: r },
    { a: r, b: s },
    { a: s, b: p },
  ];
};

/** Suit le soleil depuis la fenêtre : la loupe le serre, le miroir le renvoie, le reste l'arrête. */
export function tracer(pieces: readonly Piece[], glace: number, tire: number): Rayon {
  const { depart, vers } = SOLEIL;
  const n = Math.hypot(vers.x - depart.x, vers.y - depart.y);
  let o: Point = depart;
  let d: Point = { x: (vers.x - depart.x) / n, y: (vers.y - depart.y) / n };
  const rayon: Rayon = { points: [o], foyer: null, loupe: null, chauffe: false };
  /** Ce qu'il reste à faire avant le point brûlant. */
  let reste = Infinity;

  const durs: Trait[] = [
    ...boite(24, 28, LARGEUR - 24, Math.min(SOL, HAUTEUR)),
    ETAGERE,
    ...boite(
      PORTE.x - PORTE.demi,
      PORTE.haut - tire * SEAU.course,
      PORTE.x + PORTE.demi,
      PORTE.bas - tire * SEAU.course,
    ),
    ...pieces.filter((p) => p.objet !== 'miroir').flatMap((p) => traitsDe(p, tire)),
  ];
  const demi = GLACE.demi;
  const blocs =
    glace > 0 ? boite(GLACE.x - demi, GLACE.y - demi, GLACE.x + demi, GLACE.y + demi) : [];

  for (let saut = 0; saut < 8; saut++) {
    let proche = Infinity;
    let quoi: 'dur' | 'glace' | 'loupe' | Trait = 'dur';
    const essayer = (t: number | null, q: typeof quoi): void => {
      if (t !== null && t < proche) [proche, quoi] = [t, q];
    };
    for (const t of durs) essayer(couper(o, d, t), 'dur');
    for (const t of blocs) essayer(couper(o, d, t), 'glace');
    for (const p of pieces) {
      if (p.objet === 'miroir') for (const t of traitsDe(p, tire)) essayer(couper(o, d, t), t);
      if (p.objet === 'loupe' && rayon.loupe === null) {
        const k = (p.x - o.x) * d.x + (p.y - o.y) * d.y;
        const ecart = Math.abs((p.x - o.x) * d.y - (p.y - o.y) * d.x);
        if (k > 1 && ecart < LOUPE.rayon) essayer(k, 'loupe');
      }
    }
    if (!Number.isFinite(proche)) break;
    if (reste > 0 && proche >= reste) rayon.foyer = { x: o.x + d.x * reste, y: o.y + d.y * reste };
    o = { x: o.x + d.x * proche, y: o.y + d.y * proche };
    reste -= proche;
    rayon.points.push(o);
    const touche = quoi as 'dur' | 'glace' | 'loupe' | Trait;
    if (touche === 'loupe') {
      rayon.loupe = rayon.points.length - 1;
      reste = LOUPE.foyer;
    } else if (typeof touche === 'object') {
      const [ex, ey] = [touche.b.x - touche.a.x, touche.b.y - touche.a.y];
      const k = (2 * (d.x * ex + d.y * ey)) / (ex * ex + ey * ey);
      d = { x: k * ex - d.x, y: k * ey - d.y };
    } else {
      rayon.chauffe =
        touche === 'glace' && rayon.loupe !== null && Math.abs(reste) < LOUPE.tolerance;
      break;
    }
  }
  return rayon;
}
