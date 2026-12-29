import { huitiemes, longueur } from './exact';
import type { Hasard } from './hasard';
import { EAU, HAUTEUR, LARGEUR, MARGE, SOL, FALAISE, ROUES } from './reglages';
import { enFalaise, milieuDe, surRoues } from './socle';
import type { Eboulis, Niveau } from './types';

export const LARG = LARGEUR + 2 * MARGE;
const AIR = 0;
const ROCHE = 1;
/** Ne se creuse pas, et tient en l'air tout ce qui y est attaché. */
const DUR = 2;
/** De la roche comme une autre à l'œil, mais que rien ne creuse : la route, le cœur d'une falaise. */
const SOLIDE = 3;

/** La montagne, pixel par pixel : elle se creuse, et ce qui ne tient plus tombe. */
export class Relief {
  /** Change à chaque trou : le dessin se refait. */
  version = 0;
  constructor(readonly grille = new Uint8Array(LARG * HAUTEUR)) {}

  lire(x: number, y: number): number {
    const yy = Math.floor(y);
    if (yy >= HAUTEUR) return DUR;
    // Au-dessus de l'écran : le plafond d'une grotte continue, le ciel aussi.
    const xx = Math.max(0, Math.min(LARG - 1, Math.floor(x) + MARGE));
    return this.grille[Math.max(0, yy) * LARG + xx]!;
  }
  poser(x: number, y: number, v: number): void {
    const xx = Math.floor(x) + MARGE;
    const yy = Math.floor(y);
    if (xx >= 0 && xx < LARG && yy >= 0 && yy < HAUTEUR) this.grille[yy * LARG + xx] = v;
  }
  /** Le premier pixel plein sous une bande. */
  sommet(x: number, l: number, depuis: number): number {
    for (let y = Math.max(0, Math.floor(depuis)); y < HAUTEUR; y++)
      for (let k = 1; k < l - 1; k++) if (this.lire(x + k, y)) return y;
    return HAUTEUR;
  }
  creuser(cx: number, cy: number, r: number): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++)
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r && this.lire(x, y) === ROCHE)
          this.poser(x, y, AIR);
    this.version++;
  }
  /** Détache tout ce qui ne tient plus au sol, au plafond ou à un cœur dur. */
  detacher(): Eboulis[] {
    const g = this.grille;
    const tenu = new Uint8Array(g.length);
    const pile = new Int32Array(g.length);
    const remplir = (depart: number): number => {
      let n = 1;
      let lu = 0;
      pile[0] = depart;
      tenu[depart] = 1;
      while (lu < n) {
        const i = pile[lu++]!;
        const x = i % LARG;
        for (const j of [
          x > 0 ? i - 1 : -1,
          x < LARG - 1 ? i + 1 : -1,
          i - LARG,
          i + LARG < g.length ? i + LARG : -1,
        ])
          if (j >= 0 && g[j] && !tenu[j]) {
            tenu[j] = 1;
            pile[n++] = j;
          }
      }
      return n;
    };
    for (let x = 0; x < LARG; x++) {
      const i = (HAUTEUR - 1) * LARG + x;
      if (g[i] && !tenu[i]) remplir(i);
    }
    for (let i = 0; i < g.length; i++) if (g[i] === DUR && !tenu[i]) remplir(i);
    const chutes: Eboulis[] = [];
    for (let i = 0; i < g.length; i++) {
      if (!g[i] || tenu[i]) continue;
      const n = remplir(i);
      let [x0, x1, y0, y1] = [LARG, 0, HAUTEUR, 0];
      for (let k = 0; k < n; k++) {
        const x = pile[k]! % LARG;
        const y = (pile[k]! / LARG) | 0;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const l = x1 - x0 + 1;
      const h = y1 - y0 + 1;
      const pixels = new Uint8Array(l * h);
      for (let k = 0; k < n; k++) {
        const j = pile[k]!;
        pixels[(((j / LARG) | 0) - y0) * l + (j % LARG) - x0] = 1;
        g[j] = AIR;
      }
      // Une miette part en poussière.
      if (n > 24) chutes.push({ x: x0 - MARGE, y: y0, vy: 0, l, h, pixels });
      this.version++;
    }
    return chutes;
  }
  /** Un éboulis touche-t-il le sol ? */
  touche(e: Eboulis): boolean {
    for (let x = 0; x < e.l; x++)
      for (let y = e.h - 1; y >= 0; y--)
        if (e.pixels[y * e.l + x]) {
          if (this.lire(e.x + x, e.y + y + 1)) return true;
          break;
        }
    return false;
  }
  reposer(e: Eboulis): void {
    for (let y = 0; y < e.h; y++)
      for (let x = 0; x < e.l; x++) if (e.pixels[y * e.l + x]) this.poser(e.x + x, e.y + y, ROCHE);
    this.version++;
  }
}

/** Une ligne qui ondule, toujours la même pour la même graine. */
function onde(h: Hasard, pas: number, force: number): (x: number) => number {
  const points = Array.from({ length: Math.ceil(LARG / pas) + 3 }, () => (h.tirer() - 0.5) * 2);
  return (x) => {
    const p = Math.max(0, (x + MARGE) / pas);
    const i = Math.min(points.length - 2, Math.floor(p));
    // Au-delà du dernier point, la ligne reste plate : prolongée, elle enterrerait une base.
    const f = Math.min(1, p - i);
    const s = f * f * (3 - 2 * f);
    return (points[i]! * (1 - s) + points[i + 1]! * s) * force;
  };
}

export function creerRelief(n: Niveau, h: Hasard): Relief {
  const r = new Relief();
  const { eau, plafond } = { eau: n.monde === 'mer', plafond: n.monde === 'grotte' };
  const cx = milieuDe(n);
  const fin = onde(h, 5, 1.6);
  const gros = onde(h, 19, 5);
  const creux = eau ? HAUTEUR - 6 : SOL + 16;
  /** Le sol : deux plateaux pour les bases, un creux au milieu. */
  const sol = (x: number): number => {
    if (enFalaise(n)) return HAUTEUR;
    const plat = surRoues(n) ? ROUES.route : 116;
    const bord = Math.min(x - plat, LARGEUR - plat - x);
    const s = Math.max(0, Math.min(1, bord / 44));
    const d = s * s * (3 - 2 * s);
    return SOL + (creux - SOL) * d + (bord > 0 ? fin(x) * d : 0);
  };
  const k = n.taille * (plafond ? 0.6 : 1);
  /** Plein, au-dessus du sol. */
  let forme: (x: number, y: number) => number = () => AIR;
  /** `creuse` : la courbe de la pente, en huitièmes de puissance. */
  const pointe =
    (c: number, demi: number, haut: number, creuse = 10) =>
    (x: number) => {
      const d = Math.abs(x - c + gros(x) * 0.6) / demi;
      return d >= 1
        ? HAUTEUR
        : creux - haut * huitiemes(1 - d, creuse) - gros(x + 31) * 0.8 - fin(x);
    };
  const boule =
    (bx: number, by: number, rx: number, ry: number, coeur: number) =>
    (x: number, y: number): number => {
      const d = longueur((x - bx) / rx, (y - by) / ry) + (gros(x + y * 2) + fin(x * 2 - y)) * 0.018;
      if (d > 1) return AIR;
      return longueur(x - bx, y - by) < coeur ? DUR : ROCHE;
    };
  switch (n.obstacle) {
    case 'dome': {
      const haut = 72 * k;
      forme = (x, y) => {
        const d = (x - cx) / (84 * n.taille);
        return Math.abs(d) < 1 && y > creux - haut * Math.sqrt(1 - d * d) - gros(x) ? ROCHE : AIR;
      };
      break;
    }
    case 'pic': {
      const p = pointe(cx, 74 * n.taille, 140 * k);
      forme = (x, y) => (y > p(x) ? ROCHE : AIR);
      break;
    }
    case 'jumeaux': {
      const a = pointe(cx - 34, 48, 126 * k, 9);
      const b = pointe(cx + 36, 46, 108 * k, 9);
      forme = (x, y) => (y > Math.min(a(x), b(x)) ? ROCHE : AIR);
      break;
    }
    case 'arche': {
      const haut = 118 * k;
      forme = (x, y) => {
        const d = Math.abs(x - cx) - (y - (creux - haut)) * 0.12;
        const plein = y > creux - haut + gros(x) * 0.7 && d < 46 + fin(y * 3);
        const trou =
          longueur((x - cx) / (25 + fin(y)), (y - (creux - haut * 0.52)) / (haut * 0.27)) < 1;
        return plein && !trou ? ROCHE : AIR;
      };
      break;
    }
    case 'aiguilles': {
      const pics = [-54, -18, 19, 53].map((d) =>
        pointe(cx + d + (h.tirer() - 0.5) * 8, 13, (92 + h.tirer() * 62) * k, 4),
      );
      forme = (x, y) => (pics.some((p) => y > p(x)) ? ROCHE : AIR);
      break;
    }
    case 'ile': {
      forme = boule(cx, 118 + (plafond ? 26 : 0), 54 * n.taille, 46 * k, 7);
      break;
    }
    case 'rochers': {
      const tous = [
        [-66, 128],
        [-34, 82],
        [-6, 150],
        [22, 96],
        [54, 138],
        [70, 74],
      ].map(([dx, y]) => {
        const g = 11 + h.tirer() * 9 * n.taille;
        return boule(
          cx + dx! + (h.tirer() - 0.5) * 12,
          y! + (h.tirer() - 0.5) * 22 + (plafond ? 26 : 0),
          g * 1.15,
          g * 0.85,
          3,
        );
      });
      forme = (x, y) => tous.reduce((v, b) => Math.max(v, b(x, y)), AIR);
      break;
    }
    case 'sommet': {
      const haut = 150 * k;
      forme = (x, y) => {
        const d = (x - cx) / 76;
        return Math.abs(d) < 1 && y > creux - haut * huitiemes(1 - d * d, 13) - fin(x)
          ? ROCHE
          : AIR;
      };
      break;
    }
    case 'falaise': {
      forme = (x, y) => {
        const d = Math.abs(x - cx + 0.5) / FALAISE.demi;
        const dessous = y - FALAISE.haut - 34 * d * d * d * d - fin(x);
        if (d >= 1 || dessous <= 0) return AIR;
        // Percée de part en part, la cloche d'en face se toucherait par derrière.
        return d * FALAISE.demi < FALAISE.coeur && dessous > 8 ? SOLIDE : ROCHE;
      };
      break;
    }
    case 'mur': {
      const haut = 158 * k;
      forme = (x, y) =>
        y > creux - haut + gros(x) &&
        Math.abs(x - cx + gros(y) * 0.6) < 15 + (y - creux + haut) * 0.06
          ? ROCHE
          : AIR;
      break;
    }
  }
  const stalactites = plafond
    ? Array.from({ length: 11 }, (_, i) => ({
        x: 14 + i * 45 + (h.tirer() - 0.5) * 24,
        demi: 8 + h.tirer() * 7,
        long: 14 + h.tirer() * 34,
      }))
    : [];
  for (let x = -MARGE; x < LARGEUR + MARGE; x++) {
    const s = sol(x);
    // Sous les roues, rien ne se creuse et rien ne dépasse.
    const route = surRoues(n) && Math.min(x, LARGEUR - 1 - x) < ROUES.route;
    let bas = 0;
    if (plafond) {
      bas = 16 + gros(x) * 0.6 + fin(x);
      for (const t of stalactites) {
        const d = Math.abs(x - t.x) / t.demi;
        if (d < 1) bas = Math.max(bas, 16 + t.long * huitiemes(1 - d, 6));
      }
    }
    for (let y = 0; y < HAUTEUR; y++) {
      // Dans la mer, on ne creuse pas le fond.
      const v =
        y > s
          ? route
            ? SOLIDE
            : eau && y > EAU
              ? DUR
              : ROCHE
          : y < bas
            ? y < 3
              ? DUR
              : ROCHE
            : route
              ? AIR
              : forme(x, y);
      if (v) r.poser(x, y, v);
    }
  }
  // En duel, le même terrain vu des deux châteaux : la moitié droite est le reflet de la gauche.
  if (n.duel)
    for (let x = -MARGE; x < LARGEUR / 2; x++)
      for (let y = 0; y < HAUTEUR; y++) r.poser(LARGEUR - 1 - x, y, r.lire(x, y));
  return r;
}
