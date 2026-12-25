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

/** Proportions de l'image du cageot : largeur sur hauteur, et part prise par les cases. */
const CAGEOT = { rapport: 900 / 1056, cases: 0.885 } as const;
const HAUT = 72;
const MARGE = 10;
/** Entre les cases et le bord de l'écran, debout. */
const BORD = 5;

/** Hauteur du cageot et taille d'un convive assis dessus, en cases. */
const CAGEOT_EN_CASES = COLONNES / CAGEOT.cases / CAGEOT.rapport;
const CONVIVE_EN_CASES = 1.45;

/**
 * Debout, les cases prennent toute la largeur (les côtés du cageot sortent de l'écran) et les
 * convives s'assoient sur son bord. Couché, le banc et le cageot sont côte à côte.
 */
export function disposer(largeur: number, hauteur: number, haut = 0, bas = 0): Disposition {
  return largeur < hauteur * 0.95
    ? debout(largeur, hauteur, haut, bas)
    : couche(largeur, hauteur, haut, bas);
}

const casesDe = (cageot: Boite) => {
  const cote = (cageot.l * CAGEOT.cases) / COLONNES;
  return {
    cote,
    x0: cageot.x + (cageot.l - cote * COLONNES) / 2,
    y0: cageot.y + (cageot.h - cote * LIGNES) / 2,
  };
};

function debout(largeur: number, hauteur: number, haut: number, bas: number): Disposition {
  const y = haut + HAUT;
  const reste = hauteur - y - bas - MARGE;
  const cote = Math.min(
    (largeur - 2 * BORD) / COLONNES,
    reste / (CAGEOT_EN_CASES + CONVIVE_EN_CASES),
  );
  const l = (cote * COLONNES) / CAGEOT.cases;
  const h = l / CAGEOT.rapport;
  const rang = { x: (largeur - cote * COLONNES) / 2, l: cote * COLONNES };
  // Un convive et sa bulle, côte à côte, tiennent dans un tiers de la largeur.
  const cochon = Math.min(cote * CONVIVE_EN_CASES, rang.l / 3 / 1.55);
  const cageot = {
    x: (largeur - l) / 2,
    // La place qui reste se partage : un peu plus en haut, le plateau vient vers le pouce.
    y: y + cochon + (reste - cochon - h) * 0.6,
    l,
    h,
  };
  return {
    ...{ largeur, hauteur, cageot, ...casesDe(cageot), banc: null, cochon, rang },
    assise: cageot.y + h * 0.008,
    bulle: { dx: cochon * 0.77, dy: -cochon * 0.55, r: cochon * 0.34 },
    jauge: {
      x: -cochon * 0.42,
      y: cageot.y + h * 0.006,
      l: cochon * 1.5,
      h: Math.max(11, h * 0.027),
    },
  };
}

function couche(largeur: number, hauteur: number, haut: number, bas: number): Disposition {
  const y = haut + HAUT;
  const reste = hauteur - y - bas - MARGE;
  const h = Math.min(hauteur - haut - bas - 2 * MARGE, largeur * 0.62);
  const l = h * CAGEOT.rapport;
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

/** Les pattes du convive `k` sur `n` ; sa bulle à côté compte dans sa place. */
export const centreConvive = (d: Disposition, k: number, n: number): { x: number; y: number } => ({
  x: d.rang.x + d.rang.l * (n === 2 ? 0.28 + 0.44 * k : (k + 0.5) / n) - d.bulle.dx * 0.42,
  y: d.assise,
});

export function caseSous(d: Disposition, x: number, y: number): number | null {
  const c = Math.floor((x - d.x0) / d.cote);
  const l = Math.floor((y - d.y0) / d.cote);
  return c >= 0 && c < COLONNES && l >= 0 && l < LIGNES ? l * COLONNES + c : null;
}
