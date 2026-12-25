/**
 * Plan du Mont Givre (J7, rendu NEIGE-B1 choisi par Fabio) : l'île de la Neige, à part, de la
 * même taille et sous la même caméra que l'île de la ferme de départ (10 × 10 cases). Module pur
 * (pas de Three.js) : testé seul.
 *
 * Repères (comme plan.ts) : la caméra regarde depuis (+x, +y, +z). La case (i, j), i et j de 0 à
 * 9, est centrée en x = i − 3,5, z = j − 3,5 : l'île couvre x et z de −4 à 6, exactement comme
 * l'île de la ferme de départ (`ileDeTaille(8)`), donc la vue de départ est la même. À l'écran :
 * coin du haut = case (0, 0), coin gauche = (0, 9), coin droit = (9, 0), coin de devant = (9, 9).
 *
 * Disposition (rendu B1) : sapins le long des deux bords du fond (haut gauche de l'écran), mare
 * gelée au milieu, igloo et grotte de glace le long du bord avant gauche, porte de glace sur le
 * coin droit, quelques rochers enneigés. Les Givre sauvages se promènent sur la neige et la mare
 * (la glace ne glisse pas pour un cochon d'Inde en feutrine), jamais à travers le décor.
 *
 * Chaque élément est une brique de la grille (style-foliii, « Éléments du monde ») : emprise en
 * cases entières, ancrée au centre, dessous à y = 0.
 */
import type { HumeurGivreId } from '@foliii/content';
import { ileSimple, TAILLE_DEPART, type Ile } from './plan';
import type { PosePorte } from './portePlan';

type Point = readonly [number, number];

/** Côté de l'île en cases. */
export const CASES_GIVRE = 10;

/** L'île du Mont Givre : la même que celle de la ferme de départ (10 × 10, x et z de −4 à 6). */
// L'île d'avant l'île carrée du 19 décembre 2026 : la ferme de départ et deux rangées devant et à
// droite (le Mont Givre garde sa taille).
export const ILE_GIVRE: Ile = ileSimple({
  xMin: -TAILLE_DEPART / 2,
  xMax: TAILLE_DEPART / 2 + 2,
  zMin: -TAILLE_DEPART / 2,
  zMax: TAILLE_DEPART / 2 + 2,
});

/** Centre (x, z) de la case (i, j). */
export function centreCase(i: number, j: number): Point {
  return [ILE_GIVRE.xMin + i + 0.5, ILE_GIVRE.zMin + j + 0.5];
}

/** Case (i, j) du point (x, z) (peut sortir de l'île). */
export function caseDe(x: number, z: number): { i: number; j: number } {
  return { i: Math.floor(x - ILE_GIVRE.xMin), j: Math.floor(z - ILE_GIVRE.zMin) };
}

/** Une brique posée : coin (i, j) de son emprise (le plus petit), taille en cases, regard. */
export interface BriqueGivre {
  i: number;
  j: number;
  largeur: number;
  profondeur: number;
  /** Angle de l'avant (atan2(dx, dz), comme les cochons d'Inde) : 0 regarde vers +z. */
  angle: number;
}

/** Centre (x, z) d'une brique. */
export function centreBrique(b: BriqueGivre): Point {
  return [ILE_GIVRE.xMin + b.i + b.largeur / 2, ILE_GIVRE.zMin + b.j + b.profondeur / 2];
}

/** Cases (« i,j ») couvertes par une brique. */
export function casesBrique(b: BriqueGivre): string[] {
  const res: string[] = [];
  for (let i = b.i; i < b.i + b.largeur; i++) {
    for (let j = b.j; j < b.j + b.profondeur; j++) res.push(`${i},${j}`);
  }
  return res;
}

/** Un sapin enneigé (1 × 1) : sa case et sa taille (variée, 0,8 à 1,1). */
export interface SapinGivre {
  i: number;
  j: number;
  taille: number;
  /** Petit quart de tour propre à chaque sapin (ils ne se ressemblent pas tous). */
  tour: number;
}

/** Un rocher enneigé (1 × 1). */
export interface RocherGivre {
  i: number;
  j: number;
  taille: number;
  tour: number;
}

/** La mare gelée (tuiles de glace) : un rectangle de cases aux coins bien arrondis. */
export const MARE: BriqueGivre = { i: 3, j: 2, largeur: 5, profondeur: 4, angle: 0 };
/** Rayon des coins arrondis de la mare (unités). */
export const RAYON_MARE = 1.1;

/**
 * La porte de glace, pour rentrer à la ferme : près du coin droit (une case en retrait, pour rester
 * entière à l'écran sur téléphone), son avant regarde vers +z.
 */
export const PORTE_GIVRE: BriqueGivre = { i: 7, j: 0, largeur: 2, profondeur: 2, angle: 0 };
/** L'igloo, près du coin gauche, son entrée vers +x (vers la mare). */
export const IGLOO: BriqueGivre = { i: 1, j: 6, largeur: 2, profondeur: 2, angle: Math.PI / 2 };
/** La grotte de glace, au bord de devant, son entrée vers +z (face à la caméra). */
export const GROTTE: BriqueGivre = { i: 4, j: 7, largeur: 2, profondeur: 2, angle: 0 };

/** La place de Poupi, juste devant l'entrée de sa grotte : personne d'autre ne s'y promène. */
export const DEVANT_GROTTE: BriqueGivre = { i: 4, j: 9, largeur: 2, profondeur: 1, angle: 0 };

/** Sapins (rendu B1 : un petit bois le long des deux bords du fond). */
export const SAPINS: readonly SapinGivre[] = [
  { i: 0, j: 0, taille: 1.1, tour: 0.3 },
  { i: 1, j: 0, taille: 0.85, tour: 1.9 },
  { i: 3, j: 0, taille: 1, tour: 4.1 },
  { i: 0, j: 2, taille: 1, tour: 2.6 },
  { i: 1, j: 3, taille: 0.8, tour: 5.2 },
  { i: 0, j: 4, taille: 1.05, tour: 0.9 },
  { i: 0, j: 7, taille: 0.9, tour: 3.4 },
];

/** Rochers enneigés. */
export const ROCHERS: readonly RocherGivre[] = [
  { i: 9, j: 0, taille: 0.8, tour: 0.6 },
  { i: 9, j: 6, taille: 1, tour: 2.2 },
  { i: 7, j: 8, taille: 0.75, tour: 4.4 },
  { i: 2, j: 9, taille: 0.7, tour: 1.3 },
];

/**
 * Le genre de tuile de la case (i, j) : glace sous la mare, neige ailleurs, et aussi dans les
 * quatre cases de coin de la mare (ses coins sont arrondis : la neige se voit autour).
 */
export function genreGivre(i: number, j: number): 'neige' | 'glace' {
  const m = MARE;
  const dedans = i >= m.i && i < m.i + m.largeur && j >= m.j && j < m.j + m.profondeur;
  const coinI = i === m.i || i === m.i + m.largeur - 1;
  const coinJ = j === m.j || j === m.j + m.profondeur - 1;
  return dedans && !(coinI && coinJ) ? 'glace' : 'neige';
}

/** Les cases prises par le décor (« i,j ») : sapins, rochers, igloo, grotte, porte. */
export const CASES_PRISES: ReadonlySet<string> = new Set([
  ...SAPINS.map((s) => `${s.i},${s.j}`),
  ...ROCHERS.map((r) => `${r.i},${r.j}`),
  ...casesBrique(IGLOO),
  ...casesBrique(GROTTE),
  ...casesBrique(DEVANT_GROTTE),
  ...casesBrique(PORTE_GIVRE),
]);

/** Marge entre un Givre (son centre) et le bord de l'île ou le décor. */
export const MARGE_GIVRE = 0.55;

/**
 * Vrai si un Givre peut se tenir au point (x, z) : sur l'île (avec une marge au bord), et à
 * MARGE_GIVRE au moins de toute case prise par le décor.
 */
export function pointLibre(x: number, z: number, marge = MARGE_GIVRE): boolean {
  const ile = ILE_GIVRE;
  if (
    x < ile.xMin + marge ||
    x > ile.xMax - marge ||
    z < ile.zMin + marge ||
    z > ile.zMax - marge
  ) {
    return false;
  }
  const { i, j } = caseDe(x, z);
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      if (!CASES_PRISES.has(`${i + di},${j + dj}`)) continue;
      // Distance du point au carré de la case prise.
      const x0 = ile.xMin + i + di;
      const z0 = ile.zMin + j + dj;
      const dx = Math.max(x0 - x, 0, x - (x0 + 1));
      const dz = Math.max(z0 - z, 0, z - (z0 + 1));
      if (Math.hypot(dx, dz) < marge) return false;
    }
  }
  return true;
}

/** Vrai si tout le segment de a à b est libre (pas à pas de 0,2). */
export function segmentLibre(a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    if (!pointLibre(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false;
  }
  return true;
}

/**
 * Cachettes des timides (« à moitié caché derrière un sapin », HUMEURS de @foliii/content) : des
 * places libres collées à un sapin du petit bois.
 */
export const CACHETTES: readonly Point[] = [
  [-2.5, -2.4],
  [-1.4, -0.5],
  [-0.5, -2.4],
];

/** Places de départ des Givre de l'île (NEIGE.givreSurIle, dans l'ordre de leurs places). */
export const PLACES_GIVRE: readonly Point[] = [
  [1.2, -2.6],
  [5.0, 1.0],
  [-1.0, 1.4],
  [2.8, 3.2],
];

/** Coin de devant, côté caméra : vers où les curieux sautillent (« petits bonds vers toi »). */
export const VERS_TOI: Point = [4.2, 4.2];

/**
 * Comment chaque caractère se promène (visuel seulement, les règles sont dans game-core) :
 * rayon autour de sa place (Infinity : toute l'île), pauses (s), vitesse (unités/s), et
 * attirance vers la caméra (0 à 1).
 */
export const PROMENADE: Readonly<
  Record<
    HumeurGivreId,
    { rayon: number; pause: readonly [number, number]; vitesse: number; versToi: number }
  >
> = {
  timide: { rayon: 0.9, pause: [2.5, 5], vitesse: 0.45, versToi: 0 },
  curieux: { rayon: Infinity, pause: [1.2, 3], vitesse: 0.7, versToi: 0.45 },
  gourmand: { rayon: Infinity, pause: [1.5, 3.5], vitesse: 0.6, versToi: 0 },
};

/** La place « maison » d'un Givre : la cachette (timide) ou sa place de départ. */
export function maisonGivre(humeur: HumeurGivreId, place: number): Point {
  if (humeur === 'timide') return CACHETTES[place % CACHETTES.length]!;
  return PLACES_GIVRE[place % PLACES_GIVRE.length]!;
}

/**
 * Prochaine destination d'un Givre qui se promène, depuis `ici`, autour de sa `maison`, avec le
 * tirage `hasard` (0 à 1, donné : Math.random dans la scène, une suite fixe dans les tests).
 * Toujours un point libre, joignable en ligne droite ; `ici` si rien ne convient.
 */
export function prochaineCible(
  humeur: HumeurGivreId,
  maison: Point,
  ici: Point,
  hasard: () => number,
  essais = 16,
): Point {
  const p = PROMENADE[humeur];
  const ile = ILE_GIVRE;
  for (let k = 0; k < essais; k++) {
    let x: number;
    let z: number;
    if (Number.isFinite(p.rayon)) {
      const a = hasard() * Math.PI * 2;
      const r = Math.sqrt(hasard()) * p.rayon;
      x = maison[0] + Math.cos(a) * r;
      z = maison[1] + Math.sin(a) * r;
    } else {
      x = ile.xMin + hasard() * ile.largeur;
      z = ile.zMin + hasard() * ile.profondeur;
      if (hasard() < p.versToi) {
        x += (VERS_TOI[0] - x) * 0.5;
        z += (VERS_TOI[1] - z) * 0.5;
      }
    }
    const loin = Math.hypot(x - ici[0], z - ici[1]);
    if (loin < 0.3) continue;
    if (pointLibre(x, z) && segmentLibre(ici, [x, z])) return [x, z];
  }
  return ici;
}

/**
 * Poupi (grotte ouverte) : assis juste devant l'entrée, tourné vers la caméra (`angle`). Il est
 * plus large que l'entrée : dedans, son corps traversait le rebord de glace dès qu'il tournait.
 */
export function posePoupi(): { x: number; z: number; angle: number } {
  const [x, z] = centreBrique(GROTTE);
  return { x, z: z + 1.85, angle: GROTTE.angle };
}

/** La pose de la porte de glace de l'île (même convention que les portes magiques). */
export function porteDeLIle(): PosePorte {
  const [x, z] = centreBrique(PORTE_GIVRE);
  return { x, z, angle: PORTE_GIVRE.angle };
}

/** Un flocon qui tombe : départ (x, y, z), vitesse de chute, dérive, phase et taille. */
export interface Flocon {
  x: number;
  y: number;
  z: number;
  vitesse: number;
  derive: number;
  phase: number;
  taille: number;
}

/** Hauteur de la boîte où tombent les flocons (ils repartent d'en haut en touchant le sol). */
export const HAUT_FLOCONS = 7;

/** Petit hasard fixe (toujours le même) : flocons et détails sans Math.random. */
function fixe(k: number, graine: number): number {
  const v = Math.sin(k * 12.9898 + graine * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Les flocons qui tombent doucement sur l'île (léger : `n` petites boules), répartis dans une
 * boîte un peu plus grande que l'île, toujours aux mêmes places au départ.
 */
export function flocons(n: number): Flocon[] {
  const ile = ILE_GIVRE;
  const res: Flocon[] = [];
  for (let k = 0; k < n; k++) {
    res.push({
      x: ile.xMin - 1 + fixe(k, 1) * (ile.largeur + 2),
      y: fixe(k, 2) * HAUT_FLOCONS,
      z: ile.zMin - 1 + fixe(k, 3) * (ile.profondeur + 2),
      vitesse: 0.25 + fixe(k, 4) * 0.3,
      derive: 0.15 + fixe(k, 5) * 0.25,
      phase: fixe(k, 6) * Math.PI * 2,
      taille: 0.05 + fixe(k, 7) * 0.06,
    });
  }
  return res;
}

/** Hauteur d'un flocon après `t` secondes : il tombe et repart d'en haut (0 ≤ y < HAUT_FLOCONS). */
export function hauteurFlocon(f: Flocon, t: number): number {
  const y = f.y - f.vitesse * t;
  return ((y % HAUT_FLOCONS) + HAUT_FLOCONS) % HAUT_FLOCONS;
}

/**
 * Petits glaçons ronds sous les deux bords de devant de l'île (côté caméra) : x, z et longueur,
 * toujours aux mêmes places, jamais deux collés.
 */
export function glaconsIle(): Array<readonly [number, number, number]> {
  const ile = ILE_GIVRE;
  const res: Array<readonly [number, number, number]> = [];
  let k = 0;
  for (let v = 0.7; v < CASES_GIVRE - 0.4; v += 0.85) {
    const decale = (fixe(k, 8) - 0.5) * 0.3;
    // Bord droit (x max), puis bord de devant (z max).
    res.push([ile.xMax - 0.32, ile.zMin + v + decale, 0.25 + fixe(k, 9) * 0.3]);
    res.push([ile.xMin + v - decale, ile.zMax - 0.32, 0.25 + fixe(k, 10) * 0.3]);
    k++;
  }
  return res;
}
