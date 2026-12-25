import {
  AIMANT,
  ANGLES,
  BEC,
  CROCHET,
  ETAGERE,
  MUR,
  RESSORT,
  SEAU,
  SOLEIL,
  TAILLES,
} from './reglages';
import type { Objet, Piece, Point, Trait } from './types';

export const angleDe = (p: Piece): number => ANGLES[p.objet][p.cran]!;

export function tourner(p: Piece): void {
  p.cran = (p.cran + 1) % ANGLES[p.objet].length;
}

const borner = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));
const local = (p: Piece, x: number, y: number): Point => {
  const [c, s] = [Math.cos(angleDe(p)), Math.sin(angleDe(p))];
  return { x: p.x + x * c - y * s, y: p.y + x * s + y * c };
};

/** Le seau pendu au crochet : son centre, porte fermée. */
export const SEAU_PENDU: Point = { x: CROCHET.x, y: CROCHET.y + SEAU.anse + TAILLES.seau.y };
export const auCrochet = (p: Piece): boolean =>
  p.objet === 'seau' && p.x === SEAU_PENDU.x && p.y === SEAU_PENDU.y;

/** Garde l'objet dans la salle et le colle à sa place s'il en est tout près. */
export function poser(p: Piece): void {
  const angle = angleDe(p);
  const t = TAILLES[p.objet];
  const l = Math.abs(t.x * Math.cos(angle)) + Math.abs(t.y * Math.sin(angle));
  const h = Math.abs(t.x * Math.sin(angle)) + Math.abs(t.y * Math.cos(angle));
  p.x = borner(p.x, MUR.gauche + l, MUR.droite - l);
  p.y = borner(p.y, MUR.haut + h, MUR.bas + 20 - h);
  const coller = (vers: Point): void => {
    if (Math.hypot(vers.x - p.x, vers.y - p.y) < AIMANT) Object.assign(p, vers);
  };
  if (p.objet === 'seau') coller(SEAU_PENDU);
  if (p.objet === 'loupe' || p.objet === 'miroir') {
    const [dx, dy] = [SOLEIL.vers.x - SOLEIL.depart.x, SOLEIL.vers.y - SOLEIL.depart.y];
    const k = ((p.x - SOLEIL.depart.x) * dx + (p.y - SOLEIL.depart.y) * dy) / (dx * dx + dy * dy);
    if (k > 0) coller({ x: SOLEIL.depart.x + k * dx, y: SOLEIL.depart.y + k * dy });
  }
  if (p.objet === 'rampe' && angle > 0) {
    // Le haut de la rampe se range au bout de l'étagère.
    const bout = local(p, -t.x, -t.y);
    coller({ x: p.x + ETAGERE.b.x + 4 - bout.x, y: p.y + ETAGERE.b.y + 6 - bout.y });
  }
}

/** Les bords durs d'un objet. `tire` : de combien le seau pendu est descendu, de 0 à 1. */
export function traitsDe(p: Piece, tire: number): Trait[] {
  const { x, y } = TAILLES[p.objet];
  const quatre = (): Trait[] => {
    const [a, b, c, d] = [local(p, -x, -y), local(p, x, -y), local(p, x, y), local(p, -x, y)];
    return [
      { a, b },
      { a: b, b: c },
      { a: c, b: d },
      { a: d, b: a },
    ];
  };
  switch (p.objet) {
    case 'loupe':
      return [];
    case 'rampe':
    case 'miroir':
      return quatre();
    case 'ressort': {
      const bords = quatre();
      bords[0]!.elan = RESSORT;
      return bords;
    }
    case 'seau': {
      const bas = auCrochet(p) ? tire * SEAU.course : 0;
      const pt = (dx: number, dy: number): Point => ({ x: p.x + dx, y: p.y + dy + bas });
      const [g, d, bg, bd] = [pt(-x, -y), pt(x, -y), pt(-x + 14, y), pt(x - 14, y)];
      return [
        { a: g, b: bg },
        { a: bg, b: bd },
        { a: bd, b: d },
      ];
    }
  }
}

/** Le bord du seau est-il sous le bec ? */
export const sousLeBec = (p: Piece): boolean =>
  p.objet === 'seau' && Math.abs(p.x - BEC.x) < SEAU.demiBord && p.y - TAILLES.seau.y > BEC.y;

/** Où attrape-t-on un objet ? Un peu plus large que le dessin, pour les doigts. */
export function touche(p: Piece, x: number, y: number): boolean {
  const a = -angleDe(p);
  const [dx, dy] = [x - p.x, y - p.y];
  const t = TAILLES[p.objet];
  const marge = p.objet === 'rampe' ? 26 : 16;
  return (
    Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < t.x + marge &&
    Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < t.y + marge
  );
}

export const neuve = (objet: Objet, x: number, y: number): Piece => ({ objet, x, y, cran: 0 });
