import {
  BALANCIER,
  boule,
  CAGE,
  CHOU,
  flammesDuMur,
  GEYSER,
  HAUTEUR_VUE,
  HERSE,
  MAREE,
  MUR,
  onduler,
  PRESSE,
  SOL,
  sousPresse,
  type Plateforme,
  type Tir,
} from '../regles';
import { rond } from './pyramides';
import { morceau, poser, taille, type Planches } from './sprites';

/** Le château : ses herses, ses douves, ses planches, et les tirs de ses légumes. */

type Ctx = CanvasRenderingContext2D;
const NOIR = '#17121a';
const SOUPE = ['#2c6a12', '#5cb81e', '#a6ec3a', '#e4ff9a'] as const;

/** Une chaîne de fer, d'un point à un autre. */
function chaine(ctx: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 9));
  for (let i = 0; i < n; i++) {
    const [x, y] = [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n)];
    ctx.fillStyle = NOIR;
    ctx.fillRect(x - 4, y - 1, 8, 9);
    ctx.fillStyle = i % 2 ? '#6e7488' : '#a2a9bc';
    ctx.fillRect(x - 2, y + 1, 4, 5);
  }
}

// --- Le décor qui bouge -------------------------------------------------------------------------

/** Une herse et ses deux chaînes, le bas de ses pointes à cette hauteur. */
function grille(ctx: Ctx, p: Planches, x: number, bas: number, large: number, vif = false): void {
  const e = large / taille('herse').l;
  const haut = bas - taille('herse').h * e;
  for (const d of [-large * 0.32, large * 0.32]) chaine(ctx, x + d, -8, x + d, haut + 4);
  poser(ctx, p, 'herse', x, bas, { echelleX: e, echelleY: e });
  if (!vif) return;
  ctx.fillStyle = '#ff6a2a';
  for (let i = 0; i < 6; i++)
    ctx.fillRect(
      Math.round(x - large * 0.42 + (i * large * 0.84) / 5 - 2),
      Math.round(bas - 9),
      4,
      6,
    );
}

/** La herse du chemin : elle tremble, ses pointes rougissent, elle tombe, puis remonte. */
export function dessinerHerse(ctx: Ctx, p: Planches, x: number, avant: number): void {
  const alerte = avant > PRESSE.chute && avant <= PRESSE.alerte;
  const px = Math.round(x + (alerte ? (avant % 4 < 2 ? 1 : -1) : 0));
  grille(ctx, p, px, Math.round(SOL + 2 - sousPresse(avant)), PRESSE.l, alerte && avant % 10 < 6);
}

/** Dans la forêt, la mousse a recouvert les vieilles pierres. */
export function dessinerMousse(ctx: Ctx, cam: number, l: number): void {
  for (let k = Math.floor(cam / 6) - 1; k * 6 < cam + l + 6; k++) {
    const hasard = Math.abs((Math.sin(k * 12.9) * 4375) % 1);
    const h = Math.round(7 + hasard * 6 + (k % 9 === 0 ? 9 : 0));
    ctx.fillStyle = '#1c3a22';
    ctx.fillRect(k * 6, SOL - 3, 6, h + 2);
    ctx.fillStyle = '#3a6b34';
    ctx.fillRect(k * 6, SOL - 4, 6, h);
    ctx.fillStyle = '#6a9c48';
    ctx.fillRect(k * 6, SOL - 4, 6, 3);
    // Quelques brins qui dépassent.
    if (hasard > 0.6) ctx.fillRect(k * 6 + 2, SOL - 8, 2, 5);
  }
}

/** Une boule de fer au bout de sa chaîne. */
export function dessinerBouleDeFer(ctx: Ctx, b: { x: number; decalage: number }, t: number): void {
  const { x, y } = boule(b, t);
  ctx.fillStyle = NOIR;
  ctx.fillRect(b.x - 12, 0, 24, BALANCIER.haut);
  ctx.fillStyle = '#6e7488';
  ctx.fillRect(b.x - 9, BALANCIER.haut - 8, 18, 5);
  chaine(ctx, b.x, BALANCIER.haut, x, y - 12);
  const { r } = BALANCIER;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + (x - b.x) / 60;
    const [px, py] = [x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3)];
    rond(ctx, px, py, [
      [NOIR, 4],
      ['#c9cfdd', 2],
    ]);
  }
  rond(ctx, x, y, [
    [NOIR, r + 1],
    ['#4c5064', r - 1],
    ['#6e7488', r - 5],
  ]);
  ctx.fillStyle = '#d8deea';
  ctx.fillRect(Math.round(x - 9), Math.round(y - 10), 6, 4);
}

/** Les douves : une soupe verte qui clapote entre deux murs. */
export function dessinerDouve(ctx: Ctx, { x, l }: { x: number; l: number }, t: number): void {
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = SOUPE[2 - i]!;
    for (let k = 0; k < l; k += 4) {
      const y = Math.round(
        SOL + 12 + i * 10 + Math.sin((x + k) / (24 + i * 9) + t * 0.03 * (i % 2 ? -1 : 1)) * 2.6,
      );
      ctx.fillRect(x + k, y, Math.min(4, l - k), HAUTEUR_VUE - y);
      if (i === 0) {
        ctx.fillStyle = SOUPE[3];
        ctx.fillRect(x + k, y, Math.min(4, l - k), 2);
        ctx.fillStyle = SOUPE[2];
      }
    }
  }
  for (let i = 0; i < l / 46; i++) {
    const age = (t + i * 41) % 96;
    const r = 1 + Math.floor(age / 18);
    ctx.fillStyle = SOUPE[3];
    if (age < 66) ctx.fillRect(Math.round(x + 14 + i * 44), SOL + 16 - r, r * 2, r * 2);
  }
  berges(ctx, x, l);
}
function berges(ctx: Ctx, x: number, l: number): void {
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const)
    for (let y = 0; y < 76; y += 19) {
      const large = (y / 19) % 2 ? 12 : 8;
      const px = sens > 0 ? bord - 3 : bord - large;
      ctx.fillStyle = NOIR;
      ctx.fillRect(px, SOL - 5 + y, large + 3, 19);
      ctx.fillStyle = y ? '#5a5068' : '#cbb9c4';
      ctx.fillRect(px + (sens > 0 ? 0 : 2), SOL - 3 + y, large + 1, 15);
    }
}
/** Une oubliette : tout au fond, une lueur verte nous renvoie en haut. */
export function dessinerOubliette(ctx: Ctx, { x, l }: { x: number; l: number }, t: number): void {
  for (let y = 0; y < 76; y += 6) {
    const part = y / 76;
    ctx.fillStyle = `rgb(${16 + part * 34}, ${12 + part * 120}, ${24 + part * 10})`;
    ctx.fillRect(x, SOL - 6 + y, l, 6);
  }
  for (let i = 0; i < l / 9; i++) {
    const h = (t * (0.5 + (i % 3) * 0.2) + Math.abs((Math.sin(i * 7.7) * 913) % 1) * 70) % 70;
    ctx.fillStyle = `rgba(166, 236, 58, ${0.9 * (1 - h / 70)})`;
    const px = x + 8 + Math.abs((Math.sin(i * 12.9) * 4375) % 1) * (l - 16);
    ctx.fillRect(Math.round(px), Math.round(SOL + 62 - h), 3, 4);
  }
  berges(ctx, x, l);
}

/** Dehors, une planche sur ses pieux ; dedans, un bout de rempart pendu à ses chaînes. */
export function dessinerPassage(ctx: Ctx, p: Planches, f: Plateforme, dedans: boolean): void {
  if (dedans) {
    const { l, h } = taille('rempart');
    const x = Math.round(f.x + (f.l - l) / 2);
    for (const d of [18, l - 18]) chaine(ctx, x + d, -8, x + d, f.y - 2);
    morceau(ctx, p, 'rempart', { x: 0, y: 0, l, h }, x, f.y - 2);
    return;
  }
  const { l: large, h } = taille('passerelle-bois');
  for (const px of [f.x + 16, f.x + f.l - 24]) {
    ctx.fillStyle = NOIR;
    ctx.fillRect(px, f.y + 10, 10, SOL - f.y - 8);
    ctx.fillStyle = '#6a4228';
    ctx.fillRect(px + 2, f.y + 10, 6, SOL - f.y - 10);
    ctx.fillStyle = '#8a5a36';
    ctx.fillRect(px + 2, f.y + 10, 2, SOL - f.y - 10);
  }
  // Ses deux bouts, collés au milieu : la planche a toujours la bonne longueur.
  const moitie = f.l / 2 + 4;
  morceau(ctx, p, 'passerelle-bois', { x: 0, y: 0, l: moitie, h }, f.x - 4, f.y - 2);
  const reste = { x: large - moitie, y: 0, l: moitie, h };
  morceau(ctx, p, 'passerelle-bois', reste, f.x + f.l / 2, f.y - 2);
}
/** Le radeau des douves, ou la planche qui vole au-dessus des oubliettes. */
export function dessinerRadeau(
  ctx: Ctx,
  p: Planches,
  f: Plateforme,
  vole: boolean,
  t: number,
): void {
  const { l: large, h } = taille('passerelle-bois');
  const y = Math.round(f.y - 2 + Math.sin(t / 22));
  if (vole) {
    for (const px of [f.x + 14, f.x + f.l - 14]) chaine(ctx, px, -8, px, y + 2);
  } else
    for (const [k, px] of [f.x + 12, f.x + f.l / 2 - 13, f.x + f.l - 38].entries()) {
      // Des tonneaux le font flotter.
      ctx.fillStyle = NOIR;
      ctx.fillRect(px, y + 12, 26, 20);
      ctx.fillStyle = k % 2 ? '#8a5a36' : '#7a4c2c';
      ctx.fillRect(px + 2, y + 14, 22, 16);
      ctx.fillStyle = '#5c5663';
      for (const d of [6, 17]) ctx.fillRect(px + d, y + 14, 3, 16);
    }
  const moitie = f.l / 2;
  morceau(ctx, p, 'passerelle-bois', { x: 0, y: 0, l: moitie, h }, f.x, y);
  morceau(ctx, p, 'passerelle-bois', { x: large - moitie, y: 0, l: moitie, h }, f.x + moitie, y);
}

/** Un croûton géant : une tranche de pain dorée. Il clignote avant de fondre. */
export function dessinerCrouton(ctx: Ctx, f: Plateforme, t: number): void {
  const reste = f.reste ?? 99;
  if (reste < 40 && reste % 8 < 3) return;
  pain(ctx, f.x + f.l / 2, f.y + 18, f.l, 36);
  // Une flèche qui sautille : c'est là qu'il faut monter.
  const y = Math.round(f.y - 82 + Math.sin(t / 5) * 4);
  for (let k = 0; k < 11; k++) {
    ctx.fillStyle = NOIR;
    ctx.fillRect(Math.round(f.x + f.l / 2) - 13 + k, y + k, 26 - k * 2, 2);
    ctx.fillStyle = '#ffd75e';
    if (k > 0 && k < 9) ctx.fillRect(Math.round(f.x + f.l / 2) - 10 + k, y + k, 20 - k * 2, 1);
  }
}
function pain(ctx: Ctx, cx: number, cy: number, l: number, h: number): void {
  const [x, y] = [Math.round(cx - l / 2), Math.round(cy - h / 2)];
  ctx.fillStyle = '#5a2e10';
  ctx.fillRect(x + 2, y, l - 4, h);
  ctx.fillRect(x, y + 2, l, h - 4);
  ctx.fillStyle = '#c47a30';
  ctx.fillRect(x + 2, y + 2, l - 4, h - 4);
  ctx.fillStyle = '#f2c878';
  ctx.fillRect(x + 6, y + 5, l - 12, h - 11);
  ctx.fillStyle = '#ffe6ae';
  ctx.fillRect(x + 6, y + 5, l - 12, 3);
  ctx.fillStyle = '#d89c4a';
  for (let i = 0; i < l / 7; i++)
    ctx.fillRect(x + 9 + ((i * 29) % (l - 20)), y + 10 + ((i * 11) % Math.max(1, h - 20)), 4, 3);
}

/** Un gros champignon qui renvoie en l'air. `plat` : on vient de sauter dessus. */
export function dessinerChampignon(ctx: Ctx, x: number, saut: number): void {
  const plat = saut < 7;
  const e = plat ? 0.55 : 1 + Math.sin(saut / 2.4) * 0.2 * Math.max(0, 1 - saut / 30);
  const h = Math.round(24 * e);
  ctx.fillStyle = NOIR;
  ctx.fillRect(x - 10, SOL - h, 20, h + 3);
  ctx.fillStyle = '#f0dcc0';
  ctx.fillRect(x - 8, SOL - h, 16, h + 1);
  ctx.fillStyle = '#cbb08c';
  ctx.fillRect(x + 3, SOL - h, 5, h + 1);
  const haut = Math.round(20 * e);
  for (let k = 0; k < haut; k++) {
    const demi = Math.round((plat ? 34 : 29) * Math.sqrt(1 - (1 - (k + 1) / haut) ** 2)) + 1;
    const y = SOL - h - haut + k + 2;
    ctx.fillStyle = NOIR;
    ctx.fillRect(x - demi - 2, y, demi * 2 + 4, 2);
    ctx.fillStyle = k > haut * 0.7 ? '#a8481c' : '#e2702c';
    ctx.fillRect(x - demi, y, demi * 2, 1);
  }
  ctx.fillStyle = '#fff0d0';
  for (const [dx, dy, l] of [
    [-18, 0.55, 8],
    [-3, 0.25, 9],
    [12, 0.6, 7],
  ] as const)
    ctx.fillRect(x + dx, Math.round(SOL - h - haut + haut * dy), l, Math.max(2, Math.round(5 * e)));
}

// --- Les tirs -----------------------------------------------------------------------------------

/** Des flammes entre deux hauteurs, au-dessus du sol. */
function feu(ctx: Ctx, x: number, bas: number, haut: number, t: number, force: number): void {
  for (const [couleur, demi] of [
    ['#c8321a', MUR.l / 2 + 3],
    ['#ff8a24', MUR.l / 2 - 2],
    ['#ffd75e', MUR.l / 2 - 6],
    ['#fff6dc', 3],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let h = bas; h < haut; h += 5) {
      const l = demi * force + Math.sin(h / 9 + t * 0.5) * 3;
      if (l > 1)
        ctx.fillRect(
          Math.round(x - l + Math.sin(h / 14 - t * 0.3) * 3),
          Math.round(SOL - h - 5),
          Math.round(l * 2),
          5,
        );
    }
  }
}
function mur(ctx: Ctx, t: Tir, temps: number): void {
  const pret = 1 - (t.attend ?? 0) / MUR.attend;
  const zones = flammesDuMur(t);
  for (const { bas, haut } of zones) feu(ctx, t.x, bas, haut, temps, 0.25 + pret * 0.75);
  // L'ouverture brille : on voit de loin par où passer.
  const [bas, haut] = t.gros ? [MUR.marche, MUR.haut] : [0, MUR.bas];
  ctx.fillStyle = temps % 12 < 6 ? '#7cf0ff' : '#e8fdff';
  for (const h of [bas + 5, haut - 2])
    if (h > 6) ctx.fillRect(Math.round(t.x - 17), SOL - h, 34, 3);
}

/** La cage : son ombre au sol, elle qui descend, puis fermée sur du vide. */
function cage(ctx: Ctx, p: Planches, t: Tir, temps: number): void {
  const { fige, duree, l } = CAGE;
  const suit = t.reste > fige + duree;
  const large = suit ? l * 0.7 : l;
  ctx.fillStyle = suit ? 'rgba(10, 6, 14, 0.45)' : temps % 8 < 4 ? '#ff5a1f' : '#ffdf5e';
  ctx.fillRect(Math.round(t.x - large / 2), SOL - 2, large, suit ? 4 : 3);
  const chute = Math.max(0, (t.reste - duree) / fige);
  const y = suit ? 74 : Math.round(SOL + 2 - (SOL - 72) * Math.min(1, chute * 2.2));
  const tremble = !suit && chute > 0.45 ? (temps % 4 < 2 ? 2 : -2) : 0;
  chaine(ctx, t.x + tremble, -8, t.x + tremble, y - taille('cage-paille').h + 6);
  poser(ctx, p, 'cage-paille', t.x + tremble, y);
}

/** Une ronce (dans la forêt) ou un jet de potion : ça bouillonne sur son repère, puis ça monte. */
function jet(ctx: Ctx, t: Tir, temps: number): void {
  if (t.reste > GEYSER.duree) {
    for (let i = 0; i < 9; i++) {
      const h = (temps * 1.4 + i * 11) % 24;
      ctx.fillStyle = SOUPE[1 + (i % 3)]!;
      ctx.fillRect(Math.round(t.x - 13 + ((i * 7) % 26)), Math.round(SOL - 2 - h), 4, 4);
    }
    return;
  }
  const h = Math.round(GEYSER.h * Math.min(1, (GEYSER.duree - t.reste) / 5 + 0.15, t.reste / 6));
  for (const [couleur, demi] of [
    [SOUPE[0], 14],
    [SOUPE[1], 11],
    [SOUPE[3], 5],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = 0; y < h; y += 4) {
      const large = demi + (y > h - 18 ? 6 : 0) + Math.sin((y + temps * 6) / 9) * 2;
      ctx.fillRect(Math.round(t.x - large), SOL - y - 4, Math.round(large * 2), 4);
    }
  }
}

function etincelle(ctx: Ctx, t: Tir, temps: number, r: number): void {
  for (let k = 1; k < 5; k++) {
    ctx.fillStyle = `rgba(140, 255, 110, ${0.8 - k * 0.17})`;
    const d = 6 - k;
    ctx.fillRect(
      Math.round(t.x - t.vx * k * 3 + Math.sin(temps + k) * 2) - d / 2,
      Math.round(t.y - t.vy * k * 3) - d / 2,
      d,
      d,
    );
  }
  rond(ctx, t.x, t.y, [
    ['#14501c', r + 2],
    ['#4ee04a', r],
    ['#eaffd8', Math.max(2, r - 4)],
  ]);
  ctx.fillStyle = '#eaffd8';
  const d = r + 3 + (temps % 8 < 4 ? 2 : 0);
  for (const [dx, dy] of [
    [d, 0],
    [-d, 0],
    [0, d],
    [0, -d],
  ] as const)
    ctx.fillRect(Math.round(t.x + dx) - 1, Math.round(t.y + dy) - 1, 3, 3);
}

/** Les tirs du château ; faux si ce n'en est pas un. */
export function dessinerTirChateau(
  ctx: Ctx,
  p: Planches,
  t: Tir,
  temps: number,
  chateau: boolean,
): boolean {
  if (t.type === 'sort') etincelle(ctx, t, temps, 6);
  else if (t.type === 'malefice') {
    // Son chemin se dessine devant lui, en pointillés.
    for (let d = 14; d < 230; d += 13) {
      const x = t.x - d;
      ctx.fillStyle = `rgba(190, 255, 150, ${0.85 - d / 290})`;
      ctx.fillRect(Math.round(x) - 1, Math.round(onduler(x, t.phase ?? 0)) - 1, 4, 4);
    }
    etincelle(ctx, t, temps, 10);
  } else if (t.type === 'carreau')
    poser(ctx, p, 'carreau', t.x, t.y, { angle: Math.atan2(t.vy, t.vx) });
  else if (t.type === 'trait') {
    ctx.fillStyle = NOIR;
    ctx.fillRect(Math.round(t.x) - 2, Math.round(t.y) - 30, 5, 34);
    ctx.fillStyle = '#c98a4a';
    ctx.fillRect(Math.round(t.x) - 1, Math.round(t.y) - 28, 3, 24);
    ctx.fillStyle = '#e8eef6';
    for (let k = 0; k < 6; k++)
      ctx.fillRect(Math.round(t.x) - Math.floor((6 - k) / 2), Math.round(t.y) - 4 + k, 7 - k, 1);
    ctx.fillStyle = '#8be04a';
    ctx.fillRect(Math.round(t.x) - 3, Math.round(t.y) - 30, 7, 6);
  } else if (t.type === 'herse') {
    const { duree, l } = HERSE;
    const avant = t.reste - duree;
    const bas = avant > 8 ? 74 : SOL + 2 - Math.max(0, avant / 8) * (SOL - 72);
    const tremble = avant > 0 && avant < 40 ? (temps % 4 < 2 ? 1 : -1) : 0;
    if (avant > 0) {
      ctx.fillStyle = `rgba(255, 90, 31, ${0.08 + (1 - avant / HERSE.alerte) * 0.2})`;
      ctx.fillRect(Math.round(t.x - l / 2 + 3), 74, l - 6, SOL - 74);
      ctx.fillStyle = temps % 10 < 5 ? '#ff5a1f' : '#ffdf5e';
      ctx.fillRect(Math.round(t.x - l / 2 + 4), SOL - 2, l - 8, 3);
    }
    grille(ctx, p, t.x + tremble, bas, l - 6, avant > 0 && temps % 10 < 6);
  } else if (t.type === 'crouton') pain(ctx, t.x, t.y - 8, 48, 26);
  else if (t.type === 'maree') maree(ctx, t, temps);
  else if (t.type === 'potion') {
    rond(ctx, t.x, t.y + 3, [
      [NOIR, 10],
      ['#4ee04a', 8],
      ['#d8ffb8', 3],
    ]);
    ctx.fillStyle = NOIR;
    ctx.fillRect(Math.round(t.x) - 4, Math.round(t.y) - 13, 8, 9);
    ctx.fillStyle = '#c98a4a';
    ctx.fillRect(Math.round(t.x) - 3, Math.round(t.y) - 13, 6, 4);
  } else if (t.type === 'cage') cage(ctx, p, t, temps);
  else if (t.type === 'cle') cle(ctx, t);
  else if (t.type === 'petit-chou')
    poser(ctx, p, 'petit-chou', t.x, t.y, { angle: t.reste * 0.14 });
  else if (t.type === 'chou-geant') {
    const e = (CHOU.r * 2.1) / taille('petit-chou').l;
    poser(ctx, p, 'petit-chou', t.x, t.y, { angle: t.x / CHOU.r, echelleX: e, echelleY: e });
    if (t.vie !== undefined) {
      // Ce qu'il lui reste : quand c'est vide, il repart.
      const l = Math.round((36 * t.vie) / CHOU.vie);
      ctx.fillStyle = NOIR;
      ctx.fillRect(Math.round(t.x) - 20, Math.round(t.y) - 34, 40, 7);
      ctx.fillStyle = '#ffd75e';
      ctx.fillRect(Math.round(t.x) - 18, Math.round(t.y) - 32, l, 3);
    }
  } else if (t.type === 'couronne') {
    for (let k = 1; k < 5; k++) {
      ctx.fillStyle = `rgba(255, 215, 94, ${0.7 - k * 0.14})`;
      ctx.fillRect(Math.round(t.x - t.vx * k * 4) - 3, Math.round(t.y - t.vy * k * 4) - 3, 6, 6);
    }
    poser(ctx, p, 'couronne-or', t.x, t.y, {
      angle: temps * 0.16,
      echelleX: 1.15,
      echelleY: 1.15,
    });
  } else if (t.type === 'mur') mur(ctx, t, temps);
  else if (t.type === 'flamme-piment') {
    for (let k = 4; k >= 0; k--)
      rond(ctx, t.x - t.vx * k * 2.2, t.y + Math.sin(temps / 3 + k) * 2, [
        ['#c8321a', 9 - k],
        ['#ff8a24', Math.max(1, 7 - k)],
        ['#fff0a8', Math.max(1, 4 - k)],
      ]);
  } else if (t.type === 'geyser' && chateau) jet(ctx, t, temps);
  else return false;
  return true;
}

/** La soupe déborde : une ligne prévient, puis elle recouvre tout le sol. */
function maree(ctx: Ctx, t: Tir, temps: number): void {
  const l = t.large ?? 0;
  const x0 = Math.round(t.x - l / 2);
  const plein = Math.min(1, (MAREE.duree - t.reste) / 10, t.reste / 14);
  if (t.reste > MAREE.duree) {
    ctx.fillStyle = temps % 12 < 6 ? '#ff5a1f' : '#ffdf5e';
    for (let x = 0; x < l; x += 26) ctx.fillRect(x0 + x, SOL - 2, 14, 3);
    const vient = 1 - (t.reste - MAREE.duree) / MAREE.alerte;
    ctx.fillStyle = SOUPE[1];
    // Elle coule de la marmite, de droite à gauche.
    ctx.fillRect(Math.round(x0 + l * (1 - vient)), SOL - 3, Math.round(l * vient), 5);
    return;
  }
  for (let i = 0; i < l; i += 4) {
    const h = Math.round(
      (MAREE.h + 2 + Math.sin(i / 15 + temps / 6) * 3 + Math.sin(i / 7 - temps / 9) * 2) * plein,
    );
    ctx.fillStyle = SOUPE[1];
    ctx.fillRect(x0 + i, SOL - h, 4, h + 6);
    ctx.fillStyle = SOUPE[2];
    ctx.fillRect(x0 + i, SOL - h, 4, 5);
    ctx.fillStyle = SOUPE[3];
    ctx.fillRect(x0 + i, SOL - h, 4, 2);
  }
}

function cle(ctx: Ctx, t: Tir): void {
  ctx.save();
  ctx.translate(Math.round(t.x), Math.round(t.y));
  ctx.rotate(t.reste * 0.16);
  for (const [couleur, d] of [
    [NOIR, 2],
    ['#d8b45a', 0],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(-14 - d, -6 - d, 12 + d * 2, 12 + d * 2);
    ctx.fillRect(-3, -2 - d, 18 + d, 4 + d * 2);
    ctx.fillRect(7 - d, 1, 3 + d * 2, 6 + d);
    ctx.fillRect(12 - d, 1, 3 + d * 2, 5 + d);
  }
  ctx.fillStyle = NOIR;
  ctx.fillRect(-10, -2, 4, 4);
  ctx.restore();
}

/** Le petit dragon bleu : assis, sous son héros, ou qui bat des ailes. */
export const DRAGONNET = {
  assis: 'dragonnet-pose',
  saute: 'dragonnet-a',
  a: 'dragonnet-a',
  b: 'dragonnet-b',
} as const;
