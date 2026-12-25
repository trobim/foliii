import { colonne, COLONNES, ligne, LIGNES } from '../regles';

export interface Boite {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}
export interface Disposition {
  readonly largeur: number;
  readonly hauteur: number;
  readonly cageot: Boite;
  /** Coin haut gauche de la première case, et côté d'une case. */
  readonly x0: number;
  readonly y0: number;
  readonly cote: number;
  readonly banc: Boite;
  /** Taille d'un cochon d'Inde, et hauteur de ses pattes. */
  readonly cochon: number;
  readonly assise: number;
}

/** Proportions de l'image du cageot : largeur sur hauteur, et part prise par les cases. */
const CAGEOT = { rapport: 900 / 1056, cases: 0.885 } as const;
const HAUT = 72;
const MARGE = 10;

/** Range le banc et le cageot : l'un sous l'autre debout, côte à côte couché. */
export function disposer(largeur: number, hauteur: number, haut = 0, bas = 0): Disposition {
  const debout = largeur < hauteur * 0.95;
  const y = haut + HAUT;
  const reste = hauteur - y - bas - MARGE;
  let cageot: Boite;
  let zone: Boite;
  if (debout) {
    const h = Math.min(reste * 0.76, (largeur - 2 * MARGE) / CAGEOT.rapport);
    const l = h * CAGEOT.rapport;
    const hBanc = Math.min(reste - h, l * 0.52);
    const dy = y + (reste - h - hBanc) / 2;
    zone = { x: (largeur - l) / 2, y: dy, l, h: hBanc };
    cageot = { x: (largeur - l) / 2, y: dy + hBanc, l, h };
  } else {
    const h = Math.min(hauteur - haut - bas - 2 * MARGE, largeur * 0.62);
    const l = h * CAGEOT.rapport;
    const total = Math.min(largeur - 2 * MARGE, l * 2.05);
    // À droite du cageot, le bouton Pause garde sa colonne.
    const x = Math.max(MARGE, Math.min((largeur - total) / 2, largeur - total - HAUT));
    const lBanc = Math.min(total - l - MARGE, largeur - l - 2 * MARGE - HAUT);
    const hBanc = Math.min(reste, lBanc * 0.62);
    zone = { x, y: y + (reste - hBanc) / 2, l: lBanc, h: hBanc };
    cageot = { x: x + lBanc + MARGE, y: haut + (hauteur - haut - bas - h) / 2, l, h };
  }
  const cote = (cageot.l * CAGEOT.cases) / COLONNES;
  const hBanc = Math.min(zone.h * 0.3, zone.l * 0.2);
  const banc = { x: zone.x, y: zone.y + zone.h - hBanc, l: zone.l, h: hBanc };
  return {
    largeur,
    hauteur,
    cageot,
    cote,
    x0: cageot.x + (cageot.l - cote * COLONNES) / 2,
    y0: cageot.y + (cageot.h - cote * LIGNES) / 2,
    banc,
    cochon: Math.min(zone.h * 0.5, zone.l * 0.26),
    assise: banc.y + hBanc * 0.2,
  };
}

export const centreCase = (d: Disposition, i: number): { x: number; y: number } => ({
  x: d.x0 + (colonne(i) + 0.5) * d.cote,
  y: d.y0 + (ligne(i) + 0.5) * d.cote,
});

/** Les pattes du convive `k` sur `n`. */
export const centreConvive = (d: Disposition, k: number, n: number): { x: number; y: number } => ({
  x: d.banc.x + d.banc.l * (n === 1 ? 0.5 : n === 2 ? 0.3 + 0.4 * k : 0.19 + 0.31 * k),
  y: d.assise,
});

export function caseSous(d: Disposition, x: number, y: number): number | null {
  const c = Math.floor((x - d.x0) / d.cote);
  const l = Math.floor((y - d.y0) / d.cote);
  return c >= 0 && c < COLONNES && l >= 0 && l < LIGNES ? l * COLONNES + c : null;
}
