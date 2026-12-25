import { FLAMME, HAUTEUR_VUE, LASER, SOL, type Rayon } from '../regles';
import type { Planches } from './sprites';
import { morceau, poser, taille } from './sprites';

/** Un rayon : une ligne qui clignote de plus en plus vite, puis un trait de lumière. */
export function dessinerRayon(
  ctx: CanvasRenderingContext2D,
  r: Rayon,
  bout: number,
  t: number,
): void {
  const trait = (couleur: string, demi: number): void => {
    ctx.fillStyle = couleur;
    const [de, a] = r.vertical ? [r.y, SOL] : [Math.min(r.x, bout), Math.max(r.x, bout)];
    if (r.vertical) ctx.fillRect(Math.round(r.x) - demi, de, demi * 2, a - de);
    else ctx.fillRect(de, Math.round(r.y) - demi, a - de, demi * 2);
  };
  if (r.avant > 0) {
    ctx.fillStyle = t % (r.avant < 16 ? 4 : 8) < (r.avant < 16 ? 2 : 4) ? '#ff5ad8' : '#8af4ff';
    if (r.vertical)
      for (let y = r.y + 8; y < SOL; y += 13) ctx.fillRect(Math.round(r.x) - 1, y, 2, 8);
    else
      for (let x = Math.min(r.x, bout); x < Math.max(r.x, bout); x += 16)
        ctx.fillRect(Math.round(x), Math.round(r.y) - 1, 10, 2);
    return;
  }
  // Il s'amincit en s'éteignant.
  const force = Math.min(1, (LASER.duree + r.avant) / 7);
  trait('rgba(214, 60, 220, 0.4)', Math.round((LASER.epais + 4 + (t % 4 < 2 ? 1 : 0)) * force));
  trait('#38e6f7', Math.max(1, Math.round((LASER.epais + 1) * force)));
  trait('#f4ffff', Math.max(1, Math.round(2.4 * force)));
}

/** Une barrière d'énergie : deux bornes, des étincelles d'avertissement, puis la colonne. */
export function dessinerBarriere(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  avant: number,
  t: number,
): void {
  // Ses rails, au sol et au plafond.
  for (const y of [0, SOL - 4]) {
    ctx.fillStyle = '#170f2c';
    ctx.fillRect(x - 17, y, 34, 8);
    ctx.fillStyle = '#a49fbc';
    ctx.fillRect(x - 15, y + 1, 30, 4);
    ctx.fillStyle = avant < FLAMME.alerte && t % 8 < 4 ? '#ff5ad8' : '#38e6f7';
    ctx.fillRect(x - 7, y + 2, 14, 2);
  }
  if (avant > FLAMME.alerte) return;
  if (avant > 0) {
    ctx.fillStyle = t % 6 < 3 ? '#f4ffff' : '#38e6f7';
    for (let i = 0; i < 14; i++) {
      const y = (i * 53 + t * (i % 2 ? 5 : -5) + 4000) % SOL;
      ctx.fillRect(x - 7 + ((i * 5) % 14), Math.round(y), 2, 7 + (i % 3) * 3);
    }
    return;
  }
  const nom = 'colonne-cyan';
  const { l, h } = taille(nom);
  // Une tranche droite de la colonne, répétée du plafond jusqu'au sol.
  const tranche = { x: 0, y: 40, l, h: 40 };
  for (let y = 4; y < SOL - 4; y += 40) {
    const reste = Math.min(40, SOL - 4 - y);
    morceau(ctx, p, nom, { ...tranche, h: reste }, x - l / 2 + (t % 4 < 2 ? 1 : 0), y);
  }
  if (h < 80) return;
  ctx.fillStyle = 'rgba(244, 255, 255, 0.8)';
  for (let i = 0; i < 6; i++)
    ctx.fillRect(x - 3 + (i % 3) * 3, (i * 61 + t * 9) % (SOL - 20), 2, 16);
}

/** Le vide sous la station : des étoiles, et le champ de force qui rend le héros. */
export function dessinerChamp(
  ctx: CanvasRenderingContext2D,
  trou: { x: number; l: number },
  t: number,
): void {
  const { x, l } = trou;
  ctx.fillStyle = '#0d0820';
  ctx.fillRect(x, SOL - 6, l, HAUTEUR_VUE);
  for (let i = 0; i < l / 9; i++) {
    ctx.fillStyle = (i * 7 + (t >> 4)) % 9 === 0 ? '#ffffff' : i % 3 ? '#6a58b0' : '#b8a8f0';
    ctx.fillRect(x + ((i * 97) % l), SOL + 14 + ((i * 41) % 54), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
  }
  for (let i = 0; i < l; i += 4) {
    const y = SOL + 6 + Math.round(Math.sin((x + i) / 17 + t / 14) * 2);
    ctx.fillStyle = 'rgba(56, 230, 247, 0.22)';
    ctx.fillRect(x + i, y, 4, 12);
    ctx.fillStyle = (i / 4 + (t >> 2)) % 9 < 2 ? '#f4ffff' : '#38e6f7';
    ctx.fillRect(x + i, y, 4, 2);
  }
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const) {
    ctx.fillStyle = '#170f2c';
    ctx.fillRect(sens > 0 ? bord - 4 : bord - 6, SOL - 6, 10, HAUTEUR_VUE);
    ctx.fillStyle = '#8f88b0';
    ctx.fillRect(sens > 0 ? bord - 2 : bord - 4, SOL - 4, 6, HAUTEUR_VUE);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#170f2c' : '#38e6f7';
      ctx.fillRect(sens > 0 ? bord - 6 * (i + 1) : bord + 6 * i, SOL - 5, 6, 4);
    }
  }
}

/** Les feuilles de l'Empereur en colère tournent autour de lui. */
export function dessinerFeuilles(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  y: number,
  t: number,
): void {
  for (let i = 0; i < 4; i++) {
    const a = t / 20 + (i * Math.PI) / 2;
    const o = { angle: a * 2, echelleX: 0.8, echelleY: 0.8 };
    poser(ctx, p, 'feuille-chou', x + Math.cos(a) * 78, y + Math.sin(a) * 24, o);
  }
}

/** Le plafond de la station, d'où partent les arches : des poutres et leurs petites lampes. */
export function dessinerToit(
  ctx: CanvasRenderingContext2D,
  l: number,
  h: number,
  decalage: number,
): void {
  ctx.fillStyle = '#1c1244';
  ctx.fillRect(0, 0, l, h);
  ctx.fillStyle = '#2f1f6b';
  ctx.fillRect(0, h - 14, l, 10);
  ctx.fillStyle = '#5b3fa8';
  ctx.fillRect(0, h - 4, l, 3);
  const pas = 74;
  for (let x = -(decalage % pas) - pas; x < l; x += pas) {
    ctx.fillStyle = '#2f1f6b';
    ctx.fillRect(Math.round(x), 0, 16, h - 4);
    ctx.fillStyle = '#38e6f7';
    ctx.fillRect(Math.round(x) + 40, h - 10, 12, 2);
  }
}
