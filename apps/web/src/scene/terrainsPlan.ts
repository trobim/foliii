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
import { hasardFixe, type Ile } from './plan';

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

/**
 * Repère d'une bande collée à un côté (terrain à vendre ou bande achetée) : `u` le long du côté
 * (de 0 à `longueur`, du fond vers l'avant ou de la gauche vers la droite), `v` depuis le bord
 * extérieur (0, côté vide) vers l'île (`largeur`). `versMonde(u, v)` donne (x, z) ; `angle` est
 * la rotation (autour de y) qui aligne l'axe x d'un objet sur `u`.
 */
export interface RepereBande {
  longueur: number;
  largeur: number;
  versMonde: (u: number, v: number) => Point;
  angle: number;
}

export function repereBande(cote: CoteFerme, r: Rect): RepereBande {
  const lx = r.xMax - r.xMin;
  const lz = r.zMax - r.zMin;
  switch (cote) {
    case 'gauche':
      return {
        longueur: lz,
        largeur: lx,
        versMonde: (u, v) => [r.xMin + v, r.zMin + u],
        angle: -Math.PI / 2,
      };
    case 'droite':
      return {
        longueur: lz,
        largeur: lx,
        versMonde: (u, v) => [r.xMax - v, r.zMin + u],
        angle: -Math.PI / 2,
      };
    case 'arriere':
      return { longueur: lx, largeur: lz, versMonde: (u, v) => [r.xMin + u, r.zMin + v], angle: 0 };
    case 'avant':
      return { longueur: lx, largeur: lz, versMonde: (u, v) => [r.xMin + u, r.zMax - v], angle: 0 };
  }
}

/** Un petit élément de décor posé au sol (position, rotation, taille, numéro de teinte). */
export interface Brin {
  x: number;
  z: number;
  angle: number;
  taille: number;
  teinte: number;
}

/** Vol d'un papillon : centre, rayons de la boucle, hauteur, vitesse, décalage. */
export interface Vol {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  v: number;
  d: number;
}

/** Ce qui rend le terrain à vendre vivant (rendu A de Fabio, 13 décembre 2026). */
export interface TerrainVivant {
  /** Grandes touffes d'herbe haute en feutrine, serrées. */
  herbes: readonly Brin[];
  /** Fleurs des champs au-dessus de l'herbe : teinte paire coquelicot, impaire marguerite. */
  fleurs: readonly Brin[];
  /** Petite brouette en bois (une pelle posée dedans), au bord du terrain côté île. */
  brouette: { x: number; z: number; angle: number };
  /** Quelques papillons qui volettent au-dessus. */
  papillons: readonly Vol[];
}

/** Touffes d'herbe haute par case du terrain à vendre. */
export const HERBES_PAR_CASE = 6;
/** Rien ne pousse à moins de ça du panneau (on le voit et on le touche bien). */
export const DEGAGE_PANNEAU = 0.8;
/** Rayon dégagé autour de la brouette. */
export const DEGAGE_BROUETTE = 0.85;

/**
 * Le terrain à vendre vivant du côté `cote` (rectangle `r`), avec son panneau en `panneau` :
 * herbe haute dense, fleurs des champs, brouette, papillons. Toujours pareil (hasard fixe).
 */
export function terrainVivant(cote: CoteFerme, r: Rect, panneau: Point): TerrainVivant {
  const rep = repereBande(cote, r);
  const L = rep.longueur;
  const W = rep.largeur;
  // La brouette : vers le bout de la bande, côté vide (bien en vue, pas derrière l'île).
  const [bx, bz] = rep.versMonde(Math.max(1.2, L - 1.35), 1.25);
  const brouette = { x: bx, z: bz, angle: rep.angle + 0.5 };
  const libre = (x: number, z: number, marge: number) =>
    Math.hypot(x - panneau[0], z - panneau[1]) > DEGAGE_PANNEAU + marge &&
    Math.hypot(x - bx, z - bz) > DEGAGE_BROUETTE + marge;
  // Pas sur la ligne des piquets (retrait RETRAIT_PIQUETS) : la corde reste visible.
  const dedans = (u: number, v: number) =>
    v > RETRAIT_PIQUETS + 0.15 && u > RETRAIT_PIQUETS + 0.15 && u < L - RETRAIT_PIQUETS - 0.15;
  const herbes: Brin[] = [];
  const fleurs: Brin[] = [];
  for (let a = 0; a < L; a++) {
    for (let b = 0; b < W; b++) {
      for (let k = 0; k < HERBES_PAR_CASE; k++) {
        const h1 = hasardFixe(a * 1.3 + k * 7.1, b * 2.9 + k);
        const h2 = hasardFixe(b * 3.7 + k * 1.9, a + k * 0.37);
        // Grille 2 × 3 par case, chaque touffe un peu au hasard dans sa cellule.
        const u = a + ((k % 2) + 0.15 + h1 * 0.7) / 2;
        const v = b + (Math.floor(k / 2) + 0.15 + h2 * 0.7) / 3;
        if (!dedans(u, v)) continue;
        const [x, z] = rep.versMonde(u, v);
        if (!libre(x, z, 0)) continue;
        herbes.push({
          x,
          z,
          angle: h1 * 6.28,
          taille: 0.85 + h2 * 0.55,
          teinte: Math.floor(h1 * 97),
        });
      }
      // Une fleur des champs sur une case sur deux environ.
      const hf = hasardFixe(a * 5.3 + 0.7, b * 4.1 + 2.3);
      if (hf < 0.62) {
        const u = a + 0.2 + hasardFixe(b, a * 2.2) * 0.6;
        const v = b + 0.2 + hasardFixe(a * 0.7, b * 3.3) * 0.6;
        if (!dedans(u, v)) continue;
        const [x, z] = rep.versMonde(u, v);
        if (!libre(x, z, 0.1)) continue;
        fleurs.push({
          x,
          z,
          angle: hf * 9,
          taille: 0.85 + hf * 0.4,
          teinte: Math.floor(hf * 1000),
        });
      }
    }
  }
  const papillons: Vol[] = [0.22, 0.55, 0.85].map((t, k) => {
    const [cx, cz] = rep.versMonde(L * t, W * (k === 1 ? 0.4 : 0.6));
    return { cx, cz, rx: 0.9, rz: 0.8, y: 0.95 + k * 0.15, v: 0.4 + k * 0.06, d: k * 2.3 };
  });
  return { herbes, fleurs, brouette, papillons };
}
