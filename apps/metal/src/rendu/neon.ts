import {
  FAISCEAU,
  FIL,
  FLAMME,
  GEYSER,
  HAUTEUR_VUE,
  phare,
  PHARE,
  mire,
  SOL,
  SOUFFLE,
  type Ennemi,
  type Monde,
  type Tir,
} from '../regles';
import { poser, taille, type Planches } from './sprites';

/** La ville néon : ses tirs, son courant électrique, ses projecteurs. Le bleu aide, le blanc brûle. */

const SOMBRE = '#0a1a3a';
const CYAN = '#38e6f7';
const BLANC = '#f4ffff';

/** Un éclair en pixels, d'un point à l'autre ; il change toutes les trois images. */
function eclair(
  ctx: CanvasRenderingContext2D,
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  t: number,
  large = 3,
): void {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 13));
  const graine = Math.floor(t / 3);
  const ecart = (i: number): number =>
    i === 0 || i === n ? 0 : (((i * 7919 + graine * 104729) % 17) - 8) * 0.9;
  for (const [couleur, e] of [
    [SOMBRE, large + 2],
    [CYAN, large],
    [BLANC, large - 2],
  ] as const) {
    if (e <= 0) continue;
    ctx.fillStyle = couleur;
    for (let i = 0; i < n; i++) {
      const [ax, bx] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n];
      const [ay, by] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
      const pas = Math.ceil(Math.hypot(bx - ax, by - ay) / 2);
      for (let k = 0; k <= pas; k++) {
        const p = k / pas;
        const d = ecart(i) * (1 - p) + ecart(i + 1) * p;
        // Il s'écarte en travers de sa course.
        const droit = Math.abs(y1 - y0) > Math.abs(x1 - x0);
        ctx.fillRect(
          Math.round(ax + (bx - ax) * p + (droit ? d : 0) - e / 2),
          Math.round(ay + (by - ay) * p + (droit ? 0 : d) - e / 2),
          e,
          e,
        );
      }
    }
  }
}

/** Un transformateur au sol, une prise au plafond : ça crépite, puis le courant passe entre eux. */
export function dessinerCourant(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  avant: number,
  t: number,
): void {
  const { h } = taille('transfo');
  if (avant <= 0) {
    for (const d of [-6, 0, 6]) eclair(ctx, [x + d, 10], [x + d, SOL - h + 8], t + d, d ? 2 : 4);
  } else if (avant <= FLAMME.alerte) {
    ctx.fillStyle = t % 6 < 3 ? BLANC : CYAN;
    for (let i = 0; i < 12; i++) {
      const y = (i * 53 + t * (i % 2 ? 5 : -5) + 4000) % (SOL - h);
      ctx.fillRect(x - 6 + ((i * 5) % 12), Math.round(y), 2, 6 + (i % 3) * 3);
    }
  }
  poser(ctx, p, 'transfo', x, SOL + 3);
  ctx.fillStyle = '#17121a';
  ctx.fillRect(x - 13, 0, 26, 9);
  ctx.fillStyle = avant <= FLAMME.alerte && t % 8 < 4 ? BLANC : CYAN;
  ctx.fillRect(x - 9, 6, 18, 3);
}

/** Les réacteurs d'une passerelle : elle tient en l'air, et on voit qu'on passe dessous. */
export function dessinerReacteurs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  l: number,
  t: number,
): void {
  for (const px of [x + 26, x + l - 40]) {
    ctx.fillStyle = '#17121a';
    ctx.fillRect(Math.round(px), Math.round(y), 14, 5);
    for (const [couleur, demi, h] of [
      ['rgba(56, 230, 247, 0.4)', 5, 15],
      ['rgba(140, 240, 255, 0.8)', 3, 10],
      [BLANC, 1, 6],
    ] as const) {
      ctx.fillStyle = couleur;
      const long = h + ((Math.floor(t / 3) + Math.round(px)) % 3) * 2;
      ctx.fillRect(Math.round(px + 7 - demi), Math.round(y + 5), demi * 2, long);
    }
  }
}

/** La vapeur bleue de la rue, celle qui porte. */
export function dessinerBouche(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  t: number,
): void {
  for (let i = 0; i < 34; i++) {
    const monte = (t * (3 + (i % 3)) + i * 47) % SOUFFLE.h;
    const part = monte / SOUFFLE.h;
    const large = 6 + part * 15;
    const px = x + Math.sin(i * 2.4) * large + Math.sin((t + i * 30) / 14) * 2;
    const h = 8 + ((i * 7) % 14);
    ctx.fillStyle = `rgba(${i % 3 ? '120, 214, 255' : '244, 255, 255'}, ${0.9 * (1 - part)})`;
    ctx.fillRect(Math.round(px), Math.round(SOL - 16 - monte - h), 3 + (i % 2), h);
  }
  poser(ctx, p, 'bouche-vapeur', x, SOL + 8);
}

/** La moto du héros : garée, sous lui, ou qui attend qu'il revienne. */
export const MOTO = { assis: 'moto-assis', saute: 'moto-saute', a: 'moto-a', b: 'moto-b' } as const;

/** Le trait du tireur suit le héros, puis se fige et clignote : la balle va partir. */
export function dessinerMire(ctx: CanvasRenderingContext2D, e: Ennemi, l: number): void {
  const trait = mire(e);
  if (!trait) return;
  const { x, y, angle, fige } = trait;
  if (fige && e.t % 6 < 2) return;
  ctx.fillStyle = fige ? '#ff5a1f' : 'rgba(255, 223, 94, 0.7)';
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  for (let d = 6; d < l && y + s * d < SOL; d += fige ? 7 : 13)
    ctx.fillRect(Math.round(x + c * d), Math.round(y + s * d), fige ? 6 : 5, 2);
}

/** Un cône de lumière en tranches, de la lampe jusqu'au sol. */
function cone(
  ctx: CanvasRenderingContext2D,
  de: { x: number; y: number },
  x: number,
  rond: number,
  couleur: string,
): void {
  ctx.fillStyle = couleur;
  for (let y = de.y; y < SOL; y += 3) {
    const part = (y - de.y) / (SOL - de.y);
    const demi = 4 + part * (rond - 4);
    ctx.fillRect(Math.round(de.x + (x - de.x) * part - demi), y, Math.round(demi * 2), 3);
  }
}

/** Le phare de l'Hélichou, et le rond qu'il ne faut pas habiter quand il se fige. */
export function dessinerPhare(ctx: CanvasRenderingContext2D, e: Ennemi): void {
  const r = phare(e);
  if (!r) return;
  const chaud = r.fige && e.t % 6 < 4;
  const couleur = chaud ? 'rgba(255, 150, 60, 0.42)' : 'rgba(255, 246, 190, 0.26)';
  cone(ctx, { x: e.x - 26, y: e.y - 14 }, r.x, PHARE.rond, couleur);
  ctx.fillStyle = chaud ? '#ff5a1f' : '#ffdf5e';
  ctx.fillRect(Math.round(r.x - PHARE.rond), SOL - 2, PHARE.rond * 2, 3);
}

/** Le fil de l'araignée, du plafond jusqu'à ses fanes. */
export function dessinerFil(ctx: CanvasRenderingContext2D, e: Ennemi): void {
  if (e.type !== 'araignee' || !['saute', 'tombe'].includes(e.etat)) return;
  for (const [couleur, l] of [
    ['#17121a', 5],
    ['#c3cad6', 3],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(Math.round(e.x - l / 2), 0, l, Math.max(0, e.y - 100));
  }
}
/** Elle ne bouge plus : c'est là qu'elle va tomber. */
export const vaTomber = (e: Ennemi): boolean =>
  e.type === 'araignee' &&
  (e.etat === 'tombe' || (e.etat === 'saute' && e.t > FIL.monte + FIL.suit));

/** Un anneau plein, en lignes de pixels. */
function disque(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  couches: readonly (readonly [couleur: string, rx: number, ry: number])[],
): void {
  for (const [couleur, rx, ry] of couches) {
    ctx.fillStyle = couleur;
    for (let k = -ry; k < ry; k++) {
      const demi = Math.round(rx * Math.sqrt(1 - ((k + 0.5) / ry) ** 2));
      ctx.fillRect(Math.round(x) - demi, Math.round(y) + k, demi * 2, 1);
    }
  }
}

/** Le courant sort du sol : ça grésille sur le repère, puis des éclairs montent. */
function arc(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  if (t.reste > GEYSER.duree) {
    ctx.fillStyle = temps % 6 < 3 ? BLANC : CYAN;
    for (let i = 0; i < 7; i++) {
      const h = (temps * 2 + i * 9) % 26;
      ctx.fillRect(Math.round(t.x - 14 + i * 4.6), SOL - 2 - h, 2, 5);
    }
    return;
  }
  const h = GEYSER.h * Math.min(1, (GEYSER.duree - t.reste) / 4 + 0.2, t.reste / 5);
  for (const d of [-8, 0, 8])
    eclair(ctx, [t.x + d, SOL], [t.x + d * 0.6, SOL - h], temps + d, d ? 3 : 5);
}

/** Un projecteur : une ligne au sol et un voile (attention !), puis la colonne s'allume. */
function faisceau(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  const demi = FAISCEAU.l / 2;
  if (t.reste > FAISCEAU.duree) {
    const part = 1 - (t.reste - FAISCEAU.duree) / FAISCEAU.alerte;
    ctx.fillStyle = `rgba(255, 223, 94, ${0.08 + part * 0.14})`;
    ctx.fillRect(Math.round(t.x - demi), 0, demi * 2, SOL);
    ctx.fillStyle = temps % 10 < 5 ? '#ffdf5e' : '#ff5a1f';
    ctx.fillRect(Math.round(t.x - demi), SOL - 2, demi * 2, 3);
    ctx.fillRect(Math.round(t.x - demi), 0, demi * 2, 4);
    return;
  }
  const force = Math.min(1, t.reste / 8);
  for (const [couleur, k] of [
    [`rgba(255, 138, 36, ${0.75 * force})`, 1],
    [`rgba(255, 224, 138, ${0.85 * force})`, 0.7],
    [`rgba(255, 255, 240, ${0.95 * force})`, 0.35],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(Math.round(t.x - demi * k), 0, Math.round(demi * 2 * k), SOL + 2);
  }
}

/** Les tirs de la ville néon ; faux si ce n'en est pas un. */
export function dessinerTirNeon(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  t: Tir,
  temps: number,
  neon: boolean,
): boolean {
  const tourne = t.reste * 0.35;
  if (t.type === 'etoile')
    poser(ctx, p, 'etoile-ninja', t.x, t.y, { angle: tourne, echelleX: 1.2, echelleY: 1.2 });
  else if (t.type === 'pousse')
    poser(ctx, p, 'grenade-pousse', t.x, t.y, { angle: Math.sin(t.reste / 5) * 0.4 });
  else if (t.type === 'missile') {
    const angle = Math.atan2(t.vy, t.vx);
    ctx.fillStyle = t.reste % 4 < 2 ? '#ffd75e' : '#ff8a24';
    for (let k = 1; k < 5; k++)
      ctx.fillRect(
        Math.round(t.x - Math.cos(angle) * (14 + k * 5)) - 3,
        Math.round(t.y - Math.sin(angle) * (14 + k * 5)) - 3,
        8 - k,
        8 - k,
      );
    poser(ctx, p, 'missile', t.x, t.y, { angle });
  } else if (t.type === 'balle') {
    for (const [couleur, e, n] of [
      ['#ff5a1f', 3, 9],
      ['#fff6c8', 2, 5],
    ] as const) {
      ctx.fillStyle = couleur;
      for (let k = 0; k < n; k++)
        ctx.fillRect(
          Math.round(t.x - (t.vx * k) / 4) - e,
          Math.round(t.y - (t.vy * k) / 4) - e,
          e * 2,
          e * 2,
        );
    }
  } else if (t.type === 'petit-roulant')
    poser(ctx, p, 'petit-pois', t.x, t.y, { angle: t.x / 13, echelleX: 2.4, echelleY: 2.4 });
  else if (t.type === 'pneu') {
    disque(ctx, t.x, t.y, [
      ['#0c0a10', 14, 14],
      ['#3a3644', 12, 12],
      ['#17121a', 8, 8],
      ['#c3cad6', 5, 5],
    ]);
    ctx.fillStyle = '#6e6874';
    for (let i = 0; i < 6; i++) {
      const a = t.x / 13 + (i * Math.PI) / 3;
      ctx.fillRect(
        Math.round(t.x + Math.cos(a) * 11) - 1,
        Math.round(t.y + Math.sin(a) * 11) - 1,
        3,
        3,
      );
    }
  } else if (t.type === 'boulon') {
    disque(ctx, t.x, t.y, [
      [SOMBRE, 9, 9],
      [CYAN, 7, 7],
      [BLANC, 4, 4],
    ]);
    const a = t.reste * 0.5;
    eclair(
      ctx,
      [t.x - Math.cos(a) * 14, t.y - Math.sin(a) * 14],
      [t.x + Math.cos(a) * 14, t.y + Math.sin(a) * 14],
      temps,
      2,
    );
  } else if (t.type === 'vinyle') {
    disque(ctx, t.x, t.y, [
      ['#0c0a10', 20, 8],
      ['#f4ffff', 19, 7],
      ['#17121a', 18, 6],
      ['#4a4458', 12, 4],
      ['#ff8a2e', 7, 3],
    ]);
    ctx.fillStyle = BLANC;
    ctx.fillRect(
      Math.round(t.x + Math.cos(tourne) * 14) - 2,
      Math.round(t.y + Math.sin(tourne) * 4),
      5,
      1,
    );
  } else if (t.type === 'faisceau') faisceau(ctx, t, temps);
  else if (t.type === 'geyser' && neon) arc(ctx, t, temps);
  else return false;
  return true;
}

/** Sous les gouttes : une pluie fine, en biais, derrière l'action. */
export function dessinerPluie(ctx: CanvasRenderingContext2D, m: Monde, l: number): void {
  ctx.fillStyle = 'rgba(170, 220, 255, 0.3)';
  const tour = HAUTEUR_VUE + 60;
  for (let i = 0; i < 46; i++) {
    const y = (m.t * (7 + (i % 3)) + i * 97) % tour;
    const x = (((i * 131 - y * 0.25 - m.camera * 0.6) % (l + 40)) + l + 40) % (l + 40);
    ctx.fillRect(Math.round(x) - 20, Math.round(y) - 40, 1, 11 + (i % 3) * 3);
  }
}
