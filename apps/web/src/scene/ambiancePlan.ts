/**
 * Où poser les petits détails d'ambiance (herbes hautes, cailloux, champignons) : uniquement
 * dans les coins libres de la Prairie, jamais dans l'enclos où marchent les cochons d'Inde, ni
 * sur le chemin ou la cabane. Toujours au même endroit (pas de Math.random) : la ferme garde le
 * même visage d'une visite à l'autre. Les objets déplaçables (foin, gamelle, biberon, mangeoire,
 * abreuvoir, et aussi le nid, Piquou et la boîte aux lettres) bougent : la scène cache les
 * détails des cases qu'ils occupent (`detailVisible`).
 */
import { rectCabanes } from './cabaneScene';
import { CHEMIN, ENCLOS, FLEURS, TAILLE, hasardFixe } from './plan';

/** Bord intérieur utilisable (la clôture est à 3,85 : on reste juste devant). */
export const BORD_AMBIANCE = 3.68;

/**
 * Obstacles ronds fixes : centre et rayon (les fleurs). Le nid, Piquou et la boîte aux lettres se
 * déplacent : leurs cases cachent les détails comme celles des autres objets (`detailVisible`).
 */
const RONDS: ReadonlyArray<readonly [number, number, number]> = FLEURS.map(
  ([x, z]) => [x, z, 0.3] as const,
);

/** Rectangle de la cabane à tous ses niveaux (zone d'appui comprise) : x de, x à, z de, z à. */
const RECT_CABANE = rectCabanes();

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
  // J5 : poussé dans le coin et un peu plus petit, pour laisser sa place à la boîte aux lettres.
  [-3.35, 3.45, 0.8],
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

/** Clé « i,j » de la case sous un détail (même repère que CHEMIN). */
export function caseDuDetail(d: { x: number; z: number }): string {
  return `${Math.floor(d.x + TAILLE / 2)},${Math.floor(d.z + TAILLE / 2)}`;
}

/**
 * Vrai si le détail reste visible : sa case n'est pas prise par un objet déplaçable (`prises`,
 * clés « i,j »). Un gros buisson (rayon `rayon`) se cache dès qu'il déborde sur une case prise.
 */
export function detailVisible(
  d: { x: number; z: number },
  prises: ReadonlySet<string>,
  rayon = 0,
): boolean {
  if (prises.size === 0) return true;
  for (const dx of rayon > 0 ? [-rayon, 0, rayon] : [0]) {
    for (const dz of rayon > 0 ? [-rayon, 0, rayon] : [0]) {
      if (prises.has(caseDuDetail({ x: d.x + dx, z: d.z + dz }))) return false;
    }
  }
  return true;
}
