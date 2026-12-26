import { COLONNES, RANGS } from '../regles';

/** Les coins de la pelouse sur le dessin du jardin, en parts de sa largeur et de sa hauteur. */
const PELOUSE = { hg: 0.243, hd: 0.829, bg: 0.143, bd: 0.92, haut: 0.211, bas: 0.93 } as const;
/** Le jardin sans grange, le même des deux côtés (la pastèque géante). */
const OUVERTE = { ...PELOUSE, hg: 1 - PELOUSE.hd, bg: 1 - PELOUSE.bd } as const;
/** Largeur / hauteur du dessin. */
const FORME = 1376 / 768;

export interface Disposition {
  readonly l: number;
  readonly h: number;
  readonly debout: boolean;
  readonly pelouse: Readonly<Record<keyof typeof PELOUSE, number>>;
  /** Où dessiner le jardin. */
  readonly fond: { readonly x: number; readonly y: number; readonly l: number; readonly h: number };
  /** Haut de la pelouse, et hauteur d'un rang. */
  readonly y0: number;
  readonly ch: number;
  /** Taille moyenne d'une case : l'unité des dessins. */
  readonly cote: number;
}

const borner = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));

/**
 * Le jardin s'étire pour que sa pelouse remplisse la place laissée par les barres. Debout, la
 * pelouse prend toute la largeur et les cases sont plus hautes que larges : elles restent faciles
 * à toucher sur une tablette.
 */
export function disposer(
  l: number,
  h: number,
  haut: number,
  bas: number,
  ouverte = false,
): Disposition {
  const pelouse = ouverte ? OUVERTE : PELOUSE;
  const debout = h > l;
  const place = h - haut - bas;
  const part = PELOUSE.bas - PELOUSE.haut;
  let il: number;
  let ih: number;
  let x: number;
  let lh: number;
  if (debout) {
    il = (l * (ouverte ? 0.98 : 0.9)) / (pelouse.bd - pelouse.bg);
    const cl = (l * 0.8) / COLONNES;
    lh = Math.min(place * 0.86, cl * 2.3 * RANGS);
    ih = lh / part;
    x = l * 0.99 - PELOUSE.bd * il;
  } else {
    lh = place * 0.94;
    ih = lh / part;
    il = borner(l, FORME * ih * 0.8, FORME * ih * 1.35);
    if (il > l * 1.06) {
      il = l * 1.06;
      ih = Math.min(ih, il / FORME / 0.8);
      lh = ih * part;
    }
    x = (l - il) / 2;
  }
  const y0 = haut + (place - lh) * (debout ? 0.62 : 0.75);
  const ch = lh / RANGS;
  const cl = (il * (pelouse.bd - pelouse.bg + pelouse.hd - pelouse.hg)) / 2 / COLONNES;
  return {
    l,
    h,
    debout,
    pelouse,
    fond: { x, y: y0 - PELOUSE.haut * ih, l: il, h: ih },
    y0,
    ch,
    cote: Math.min(cl * (debout ? 1.42 : 1.08), ch * 1.2),
  };
}

/** Un point du plateau (en cases) sur l'écran. Le jardin rétrécit un peu au loin. */
export function versEcran(d: Disposition, x: number, y: number): [number, number] {
  const k = y / RANGS;
  const { hg, hd, bg, bd } = d.pelouse;
  const g = hg + (bg - hg) * k;
  const r = hd + (bd - hd) * k;
  return [d.fond.x + d.fond.l * (g + ((r - g) * x) / COLONNES), d.y0 + y * d.ch];
}
/** Taille des dessins sur ce rang, par rapport à la moyenne. */
export const taille = (y: number): number => 0.88 + (0.24 * y) / RANGS;

/** Un point de l'écran en cases, même hors du plateau. */
export function versPlateau(d: Disposition, px: number, py: number): [number, number] {
  const y = (py - d.y0) / d.ch;
  const [g] = versEcran(d, 0, y);
  const [r] = versEcran(d, COLONNES, y);
  return [((px - g) / (r - g)) * COLONNES, y];
}
export function caseSous(
  d: Disposition,
  px: number,
  py: number,
): { rang: number; col: number } | null {
  const [x, y] = versPlateau(d, px, py);
  const col = Math.floor(x);
  const rang = Math.floor(y);
  return col >= 0 && col < COLONNES && rang >= 0 && rang < RANGS ? { rang, col } : null;
}
