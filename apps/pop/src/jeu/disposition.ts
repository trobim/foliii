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
  /** Épaisseur des planches du cageot. */
  readonly bois: number;
  /** Le banc des convives ; null debout : ils sont assis sur le bord du cageot. */
  readonly banc: Boite | null;
  /** Taille d'un cochon d'Inde, et hauteur de ses pattes. */
  readonly cochon: number;
  readonly assise: number;
  /** La bulle d'un convive, comptée depuis ses pattes. */
  readonly bulle: { readonly dx: number; readonly dy: number; readonly r: number };
  /** Son ventre à remplir : même repère pour `x`. */
  readonly jauge: Boite;
  /** Où se range le convive `k` sur `n`. */
  readonly rang: { readonly x: number; readonly l: number };
}

/** Le cageot, en cases : ses planches, puis un peu de toile avant la première case. */
const BOIS = 0.27;
const TOILE = 0.12;
const CAGEOT = { l: COLONNES + 2 * (BOIS + TOILE), h: LIGNES + 2 * (BOIS + TOILE) } as const;
const HAUT = 72;
const MARGE = 10;
/** Entre le cageot et le bord de l'écran, debout. */
const BORD = 6;

/** Taille d'un convive assis sur le cageot, et vide entre deux convives, en cases. */
const CONVIVE = 1.45;
const ECART = 0.3;
/** Un convive et sa bulle côte à côte, en largeurs de convive. */
const GROUPE = 1.7;

/**
 * Debout, le cageot entier prend toute la largeur et les convives s'assoient sur son bord. Couché, le banc et le cageot sont côte à côte.
 */
export function disposer(largeur: number, hauteur: number, haut = 0, bas = 0): Disposition {
  return largeur < hauteur * 0.95
    ? debout(largeur, hauteur, haut, bas)
    : couche(largeur, hauteur, haut, bas);
}

const casesDe = (cageot: Boite) => {
  const cote = cageot.l / CAGEOT.l;
  return {
    cote,
    bois: cote * BOIS,
    x0: cageot.x + cote * (BOIS + TOILE),
    y0: cageot.y + cote * (BOIS + TOILE),
  };
};

function debout(largeur: number, hauteur: number, haut: number, bas: number): Disposition {
  const y = haut + HAUT;
  const reste = hauteur - y - bas - MARGE;
  const cote = Math.min((largeur - 2 * BORD) / CAGEOT.l, reste / (CAGEOT.h + CONVIVE));
  const [l, h] = [cote * CAGEOT.l, cote * CAGEOT.h];
  // Trois places égales : la première part du bord des cases, la dernière finit à l'autre bord.
  const ecart = cote * ECART;
  const rang = { x: (largeur - cote * COLONNES - ecart) / 2, l: cote * COLONNES + ecart };
  const cochon = Math.min(cote * CONVIVE, (rang.l / 3 - ecart) / GROUPE);
  const r = cochon * 0.33;
  const cageot = {
    x: (largeur - l) / 2,
    // Autant d'air au-dessus des convives que sous le cageot.
    y: y + cochon + (reste - cochon - h) / 2,
    l,
    h,
  };
  const hJauge = Math.max(9, cote * BOIS * 0.72);
  return {
    ...{ largeur, hauteur, cageot, ...casesDe(cageot), banc: null, cochon, rang },
    assise: cageot.y + cote * 0.03,
    bulle: { dx: cochon * (GROUPE - 0.5) - r, dy: -cochon * 0.6, r },
    jauge: {
      x: -cochon / 2,
      y: cageot.y + (cote * BOIS - hJauge) / 2,
      l: cochon * GROUPE,
      h: hJauge,
    },
  };
}

function couche(largeur: number, hauteur: number, haut: number, bas: number): Disposition {
  const y = haut + HAUT;
  const reste = hauteur - y - bas - MARGE;
  const h = Math.min(hauteur - haut - bas - 2 * MARGE, largeur * 0.62);
  const l = (h * CAGEOT.l) / CAGEOT.h;
  const total = Math.min(largeur - 2 * MARGE, l * 2.05);
  // À droite du cageot, le bouton Pause garde sa colonne.
  const x = Math.max(MARGE, Math.min((largeur - total) / 2, largeur - total - HAUT));
  const lBanc = Math.min(total - l - MARGE, largeur - l - 2 * MARGE - HAUT);
  const hZone = Math.min(reste, lBanc * 0.62);
  const hBanc = Math.min(hZone * 0.3, lBanc * 0.2);
  const banc = { x, y: y + (reste + hZone) / 2 - hBanc, l: lBanc, h: hBanc };
  const cageot = { x: x + lBanc + MARGE, y: haut + (hauteur - haut - bas - h) / 2, l, h };
  const cochon = Math.min(hZone * 0.5, lBanc * 0.26);
  const r = cochon * 0.31;
  return {
    ...{ largeur, hauteur, cageot, ...casesDe(cageot), banc, cochon },
    rang: { x: banc.x + lBanc * 0.035, l: lBanc * 0.93 },
    assise: banc.y + hBanc * 0.2,
    bulle: { dx: 0, dy: -cochon * 1.02 - r, r },
    jauge: {
      x: -cochon * 0.44,
      y: banc.y + hBanc * 0.42,
      l: cochon * 0.88,
      h: Math.max(12, cochon * 0.17),
    },
  };
}

export const centreCase = (d: Disposition, i: number): { x: number; y: number } => ({
  x: d.x0 + (colonne(i) + 0.5) * d.cote,
  y: d.y0 + (ligne(i) + 0.5) * d.cote,
});

/** Les pattes du convive `k` sur `n` : lui, sa bulle et sa jauge sont centrés sur sa place. */
export const centreConvive = (d: Disposition, k: number, n: number): { x: number; y: number } => ({
  x: d.rang.x + d.rang.l * (n === 2 ? 0.28 + 0.44 * k : (k + 0.5) / n) - d.jauge.x - d.jauge.l / 2,
  y: d.assise,
});

export function caseSous(d: Disposition, x: number, y: number): number | null {
  const c = Math.floor((x - d.x0) / d.cote);
  const l = Math.floor((y - d.y0) / d.cote);
  return c >= 0 && c < COLONNES && l >= 0 && l < LIGNES ? l * COLONNES + c : null;
}
