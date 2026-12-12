/**
 * Où poser les petits détails d'ambiance (herbes hautes, cailloux, champignons) : uniquement
 * dans les coins libres de la Prairie, jamais dans l'enclos où marchent les cochons d'Inde, ni
 * sur le chemin, la cabane, le cactus ou le coin repas. Toujours au même endroit (pas de
 * Math.random) : la ferme garde le même visage d'une visite à l'autre.
 */
import { NIVEAUX_CABANE } from './cabaneScene';
import {
  BIBERON,
  CABANE,
  CACTUS,
  CHEMIN,
  ENCLOS,
  FLEURS,
  FOIN,
  GAMELLE,
  NID,
  TAILLE,
  hasardFixe,
} from './plan';
import { ABREUVOIR, MANGEOIRE, panneauDe } from './marchePlan';

/** Bord intérieur utilisable (la clôture est à 3,85 : on reste juste devant). */
export const BORD_AMBIANCE = 3.68;

/** Obstacles ronds : centre et rayon. */
const RONDS: ReadonlyArray<readonly [number, number, number]> = [
  [CACTUS.x, CACTUS.z, 0.72],
  [FOIN.x, FOIN.z, 0.95],
  [GAMELLE.x, GAMELLE.z, 0.6],
  [BIBERON.x, BIBERON.z, 0.4],
  [NID.x, NID.z, NID.rayon],
  ...FLEURS.map(([x, z]) => [x, z, 0.3] as const),
  // J3 : emplacements de la mangeoire et de l'abreuvoir, et leurs panneaux.
  [MANGEOIRE.x, MANGEOIRE.z, Math.hypot(MANGEOIRE.dx, MANGEOIRE.dz) + 0.05],
  [ABREUVOIR.x, ABREUVOIR.z, Math.hypot(ABREUVOIR.dx, ABREUVOIR.dz) + 0.05],
  [...panneauDe(MANGEOIRE), 0.25] as const,
  [...panneauDe(ABREUVOIR), 0.25] as const,
];

/** Rectangle de la cabane (zone d'appui comprise) : x de, x à, z de, z à. */
const RECT_CABANE = rectCabanes();

/**
 * Le plus petit rectangle qui couvre la cabane à tous ses niveaux (et la petite cabane avec sa
 * zone d'appui) : les détails du décor sont fixes, ils ne poussent jamais sous une cabane.
 */
function rectCabanes(): readonly [number, number, number, number] {
  let r = [CABANE.x - 1.45, CABANE.x + 1.45, CABANE.z - 1.25, CABANE.z + 1.25];
  for (const c of NIVEAUX_CABANE) {
    r = [
      Math.min(r[0]!, c.x - c.largeur / 2),
      Math.max(r[1]!, c.x + c.largeur / 2),
      Math.min(r[2]!, c.z - c.profondeur / 2),
      Math.max(r[3]!, c.z + c.profondeur / 2),
    ];
  }
  return [r[0]!, r[1]!, r[2]!, r[3]!];
}

/** Le chemin : colonne(s) de tuiles de CHEMIN, avec une petite marge. */
function surChemin(x: number, z: number, marge: number): boolean {
  return CHEMIN.some(([i, j]) => {
    const cx = i - TAILLE / 2 + 0.5;
    const cz = j - TAILLE / 2 + 0.5;
    return Math.abs(x - cx) < 0.5 + marge && Math.abs(z - cz) < 0.5 + marge;
  });
}

/** Vrai si un détail de rayon `marge` peut se poser en (x, z) sans rien gêner. */
export function estLibre(x: number, z: number, marge = 0.1): boolean {
  if (Math.abs(x) > BORD_AMBIANCE || Math.abs(z) > BORD_AMBIANCE) return false;
  if (
    x > ENCLOS.xMin - marge &&
    x < ENCLOS.xMax + marge &&
    z > ENCLOS.zMin - marge &&
    z < ENCLOS.zMax + marge
  )
    return false;
  if (surChemin(x, z, marge)) return false;
  const [x0, x1, z0, z1] = RECT_CABANE;
  if (x > x0 - marge && x < x1 + marge && z > z0 - marge && z < z1 + marge) return false;
  return RONDS.every(([cx, cz, r]) => Math.hypot(x - cx, z - cz) > r + marge);
}

export interface Detail {
  x: number;
  z: number;
  /** Rotation autour de l'axe vertical (radians). */
  angle: number;
  /** Taille relative (1 = normale). */
  taille: number;
  /** Petit numéro fixe pour choisir une teinte. */
  teinte: number;
}

/** Parcourt une grille légèrement secouée et garde les points libres choisis par le hasard fixe. */
function semer(pas: number, graine: number, densite: number, marge: number): Detail[] {
  const res: Detail[] = [];
  const n = Math.ceil((2 * BORD_AMBIANCE) / pas);
  for (let a = 0; a <= n; a++) {
    for (let b = 0; b <= n; b++) {
      const h1 = hasardFixe(a + graine, b * 1.7 + graine);
      if (h1 > densite) continue;
      const h2 = hasardFixe(b + graine * 3.1, a + 0.37);
      const h3 = hasardFixe(a * 2.3 + 0.11, b + graine * 0.7);
      const x = -BORD_AMBIANCE + a * pas + (h2 - 0.5) * pas * 0.8;
      const z = -BORD_AMBIANCE + b * pas + (h3 - 0.5) * pas * 0.8;
      if (!estLibre(x, z, marge)) continue;
      res.push({
        x,
        z,
        angle: h2 * Math.PI * 2,
        taille: 0.75 + h3 * 0.5,
        teinte: Math.floor(h1 * 97),
      });
    }
  }
  return res;
}

/** Gros buissons ronds dans les coins libres (pompons de feutre, 3 fois plus grands). */
const COINS_BUISSONS: ReadonlyArray<readonly [number, number, number]> = [
  [-3.3, 3.3, 1.1],
  [-3.35, -0.6, 0.85],
  [3.35, -3.35, 0.9],
  [-0.55, 3.4, 0.8],
  [3.35, 0.45, 0.75],
  // J3 : remplace celui qui a laissé la place à la mangeoire.
  [3.35, -1.3, 0.7],
];
export const BUISSONS: readonly Detail[] = COINS_BUISSONS.filter(([x, z]) =>
  estLibre(x, z, 0.2),
).map(([x, z, t], k) => ({ x, z, angle: k * 1.7, taille: t, teinte: k }));

/** Touffes d'herbe haute qui ondulent au vent, le long de la clôture et autour du décor. */
export const HERBES_HAUTES: readonly Detail[] = semer(0.45, 3, 0.9, 0.08).filter(
  (h) => !BUISSONS.some((b) => Math.hypot(b.x - h.x, b.z - h.z) < 0.55 * b.taille + 0.15),
);

/** Petits galets ronds posés dans l'herbe. */
export const CAILLOUX: readonly Detail[] = semer(0.6, 11, 0.7, 0.12).filter(
  (c) => !HERBES_HAUTES.some((h) => Math.hypot(h.x - c.x, h.z - c.z) < 0.18),
);

/** Petites familles de champignons (chapeau rouge à pois) : centre, puis 2 ou 3 champignons. */
const COINS_CHAMPIGNONS: ReadonlyArray<readonly [number, number]> = [
  [-3.5, 2.05],
  [3.45, -1.15],
  [1.05, -3.4],
  [2.35, 3.45],
  [3.45, 2.5],
];

export const CHAMPIGNONS: readonly Detail[] = COINS_CHAMPIGNONS.flatMap(([cx, cz], k) => {
  const voisins: ReadonlyArray<readonly [number, number, number]> = [
    [0, 0, 1],
    [0.16, 0.1, 0.65],
    [-0.08, 0.17, 0.5],
  ];
  return voisins
    .slice(0, k % 2 === 0 ? 3 : 2)
    .map(([dx, dz, t], n) => ({
      x: cx + dx,
      z: cz + dz,
      angle: hasardFixe(k, n) * Math.PI * 2,
      taille: t,
      teinte: (k + n) % 2,
    }))
    .filter((c) => estLibre(c.x, c.z, 0.05));
});
