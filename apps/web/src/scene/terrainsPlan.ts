/**
 * Terrains à acheter (extensions, rendu A choisi par Fabio le 13 décembre 2026) : sur chaque côté
 * libre de la ferme (`cotesLibres` de game-core), une bande d'herbe un peu plus sauvage, de la
 * largeur d'une extension (EXTENSIONS.largeur) et de toute la longueur de l'île, délimitée au sol
 * par de petits piquets en bois reliés par une corde lâche, avec un panneau planté dedans (pièce et
 * prix, ou cadenas et niveau). Pas de brume. Module pur (pas de Three.js) : testé seul.
 *
 * La bande est collée au bord de l'île, dehors : à gauche et au fond contre la clôture, devant et
 * à droite au-delà de la route du village. Une fois achetée, la ferme s'agrandit de ce côté et la
 * route recule jusqu'au nouveau bord : l'île couvre alors exactement la même place qu'avant
 * l'achat (ferme agrandie + route), rien ne saute.
 */
import { EXTENSIONS, type CoteFerme } from '@foliii/content';
import type { Rect } from './formeScene';
import type { Ile } from './plan';

type Point = readonly [number, number];

/** Le rectangle au sol du terrain à acheter du côté `cote` d'une île. */
export function rectTerrain(cote: CoteFerme, ile: Ile): Rect {
  const L = EXTENSIONS.largeur;
  switch (cote) {
    case 'gauche':
      return { xMin: ile.xMin - L, xMax: ile.xMin, zMin: ile.zMin, zMax: ile.zMax };
    case 'droite':
      return { xMin: ile.xMax, xMax: ile.xMax + L, zMin: ile.zMin, zMax: ile.zMax };
    case 'arriere':
      return { xMin: ile.xMin, xMax: ile.xMax, zMin: ile.zMin - L, zMax: ile.zMin };
    case 'avant':
      return { xMin: ile.xMin, xMax: ile.xMax, zMin: ile.zMax, zMax: ile.zMax + L };
  }
}

/** Retrait des piquets depuis le bord du terrain (ils restent sur l'herbe, pas au ras du vide). */
export const RETRAIT_PIQUETS = 0.35;

/**
 * Les piquets d'un terrain, le long de ses trois bords extérieurs (pas celui qui touche l'île),
 * un par case environ, coins compris et jamais en double. Ordre : du premier coin au dernier, en
 * suivant la corde (on peut les relier deux à deux).
 */
export function piquetsTerrain(cote: CoteFerme, r: Rect): Point[] {
  const m = RETRAIT_PIQUETS;
  const x0 = r.xMin + m;
  const x1 = r.xMax - m;
  const z0 = r.zMin + m;
  const z1 = r.zMax - m;
  // Les trois bords, dans l'ordre de la corde, du coin contre l'île au coin contre l'île.
  const coins: Record<CoteFerme, Point[]> = {
    gauche: [
      [r.xMax, z0],
      [x0, z0],
      [x0, z1],
      [r.xMax, z1],
    ],
    droite: [
      [r.xMin, z0],
      [x1, z0],
      [x1, z1],
      [r.xMin, z1],
    ],
    arriere: [
      [x0, r.zMax],
      [x0, z0],
      [x1, z0],
      [x1, r.zMax],
    ],
    avant: [
      [x0, r.zMin],
      [x0, z1],
      [x1, z1],
      [x1, r.zMin],
    ],
  };
  const c = coins[cote];
  const points: Point[] = [];
  for (let k = 0; k < c.length - 1; k++) {
    const a = c[k]!;
    const b = c[k + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    // Le premier piquet est un peu en retrait du bord de l'île (pas collé à la clôture).
    const debut = k === 0 ? m / Math.max(l, 1e-9) : 0;
    const n = Math.max(1, Math.round(l));
    for (let s = 0; s < n; s++) {
      const t = Math.max(debut, s / n);
      points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (k === c.length - 2) {
      const t = 1 - m / Math.max(l, 1e-9);
      points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return points;
}

/** Hauteur du haut d'un piquet, et creux de la corde au milieu d'une travée (corde lâche). */
export const PIQUET = { hauteur: 0.42, accroche: 0.36, creux: 0.1 } as const;

/**
 * Points d'une corde lâche entre deux piquets (x, y, z) : une chaînette douce, accrochée sous le
 * haut de chaque piquet et qui pend de PIQUET.creux au milieu. `n` segments.
 */
export function cordeEntre(a: Point, b: Point, n = 8): Array<readonly [number, number, number]> {
  const res: Array<readonly [number, number, number]> = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const y = PIQUET.accroche - PIQUET.creux * 4 * t * (1 - t);
    res.push([a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]);
  }
  return res;
}

/** Distance du panneau au bord de l'île (le terrain fait EXTENSIONS.largeur de large). */
export const RETRAIT_PANNEAU_TERRAIN = 1.7;

/**
 * Où planter le panneau dans le terrain : un peu plus près de l'île que du vide (il reste à
 * l'écran au premier coup d'œil, même sur téléphone), et le long de l'île en face du centre de la
 * ferme (`centre`), une case vers la caméra.
 */
export function panneauTerrain(cote: CoteFerme, r: Rect, centre: { x: number; z: number }): Point {
  const d = RETRAIT_PANNEAU_TERRAIN;
  const borne = (v: number, min: number, max: number) => Math.min(Math.max(v, min + 1), max - 1);
  switch (cote) {
    case 'gauche':
      return [r.xMax - d, borne(centre.z + 1, r.zMin, r.zMax)];
    case 'droite':
      return [r.xMin + d, borne(centre.z + 1, r.zMin, r.zMax)];
    case 'arriere':
      return [borne(centre.x + 1, r.xMin, r.xMax), r.zMax - d];
    case 'avant':
      return [borne(centre.x + 1, r.xMin, r.xMax), r.zMin + d];
  }
}

/** Centres des tuiles d'un terrain (une par case, damier calé sur le monde). */
export function tuilesTerrain(r: Rect): Point[] {
  const res: Point[] = [];
  for (let x = r.xMin + 0.5; x < r.xMax; x++) {
    for (let z = r.zMin + 0.5; z < r.zMax; z++) res.push([x, z]);
  }
  return res;
}

/**
 * Le plus petit rectangle qui contient l'île et ces terrains : là où la caméra peut regarder.
 */
export function englobant(rects: readonly Rect[]): Rect {
  return {
    xMin: Math.min(...rects.map((r) => r.xMin)),
    xMax: Math.max(...rects.map((r) => r.xMax)),
    zMin: Math.min(...rects.map((r) => r.zMin)),
    zMax: Math.max(...rects.map((r) => r.zMax)),
  };
}

/** Vrai si le point (x, z) est dans le rectangle (bords compris). */
export function dansRect(r: Rect, x: number, z: number): boolean {
  return x >= r.xMin && x <= r.xMax && z >= r.zMin && z <= r.zMax;
}
