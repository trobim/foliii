import { PRESSE, SOL, sousPresse, type Tir } from '../regles';
import type { Planches } from './sprites';
import { morceau, poser, taille } from './sprites';

/** Un tapis roulant : ses chevrons glissent dans le sens où il emporte. */
export function dessinerTapis(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  tapis: { x: number; l: number; v: number },
  t: number,
): void {
  const { l, h } = taille('tapis');
  for (let x = 0; x < tapis.l; x += l)
    morceau(ctx, p, 'tapis', { x: 0, y: 0, l: Math.min(l, tapis.l - x), h }, tapis.x + x, SOL - 5);
  const pas = 26;
  const sens = Math.sign(tapis.v);
  const avance = (((t * tapis.v) % pas) + pas) % pas;
  for (let x = avance; x < tapis.l - 8; x += pas)
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k === 1 ? '#ffd23e' : '#c98a1c';
      // La pointe est au milieu, tournée dans le sens de la marche.
      ctx.fillRect(Math.round(tapis.x + x + (k === 1 ? sens * 3 : 0)), SOL - 4 + k * 2, 6, 2);
    }
}

/** Une presse et sa colonne ; `descend` la remonte vers le plafond (elle n'y est pas toujours). */
export function dessinerPresse(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  avant: number,
  descend = 0,
): void {
  const alerte = avant > PRESSE.chute && avant <= PRESSE.alerte;
  const px = Math.round(x + (alerte ? (avant % 4 < 2 ? 1 : -1) : 0));
  const bas = Math.round(SOL + 2 - sousPresse(avant) - descend);
  const haut = bas - taille('presse').h;
  for (const [couleur, demi] of [
    ['#140d14', 17],
    ['#4c525e', 15],
    ['#7c8596', 9],
    ['#aab2c0', 3],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(px - demi, 0, demi * 2, Math.max(0, haut + 6));
  }
  poser(ctx, p, 'presse', px, bas);
  // La lampe du haut passe au rouge avant qu'elle tombe.
  ctx.fillStyle = alerte && avant % 10 < 5 ? '#ff5a1f' : '#5a3a26';
  ctx.fillRect(px - 26, bas - 46, 6, 6);
}

/** La soupe : une goutte qui vole, puis une flaque qui fume. */
export function dessinerSoupe(ctx: CanvasRenderingContext2D, p: Planches, t: Tir, h: number): void {
  if (t.vx !== 0 || t.y < SOL - h) {
    poser(ctx, p, 'soupe', t.x, t.y, { angle: t.reste * 0.2 });
    return;
  }
  const l = Math.min(16, 6 + t.reste / 4);
  for (const [couleur, demi, y] of [
    ['#2f4a10', l + 2, -5],
    ['#8ed21c', l, -4],
    ['#e4ff7a', l * 0.6, -4],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(
      Math.round(t.x - demi),
      SOL + y,
      Math.round(demi * 2),
      couleur === '#e4ff7a' ? 1 : 5,
    );
  }
  for (let i = 0; i < 3; i++) {
    const monte = (t.reste * 0.7 + i * 9) % 26;
    ctx.fillStyle = `rgba(228, 255, 190, ${0.6 - monte / 50})`;
    ctx.fillRect(
      Math.round(t.x - 9 + i * 8 + Math.sin(monte / 4) * 2),
      SOL - 8 - Math.round(monte),
      3,
      4,
    );
  }
}

/** Une cuve de soupe enfoncée dans le sol : bords de cuivre, bulles et vapeur. */
export function dessinerCuve(
  ctx: CanvasRenderingContext2D,
  cuve: { x: number; l: number },
  t: number,
): void {
  const { x, l } = cuve;
  const fond = 34;
  ctx.fillStyle = '#140d14';
  ctx.fillRect(x - 5, SOL - 6, l + 10, fond + 8);
  ctx.fillStyle = '#8a4a24';
  ctx.fillRect(x - 3, SOL - 4, l + 6, fond + 4);
  ctx.fillStyle = '#4f8a14';
  ctx.fillRect(x + 4, SOL + 2, l - 8, fond - 6);
  for (let i = 4; i < l - 4; i += 4) {
    const y = SOL + Math.round(Math.sin((x + i) / 11 + t / 16) * 1.5);
    ctx.fillStyle = '#8ed21c';
    ctx.fillRect(x + i, y, 4, 16);
    ctx.fillStyle = '#e4ff7a';
    ctx.fillRect(x + i, y, 4, 2);
  }
  for (let i = 0; i * 26 < l - 24; i++) {
    const age = (t + i * 41) % 70;
    const r = 2 + Math.floor(age / 16);
    const bx = x + 14 + i * 26 + ((i * 13) % 9);
    if (age < 54) {
      ctx.fillStyle = '#e4ff7a';
      ctx.fillRect(bx - r, SOL - r, r * 2, r * 2);
      ctx.fillStyle = '#8ed21c';
      ctx.fillRect(bx - r + 1, SOL - r + 1, r * 2 - 2, r * 2 - 1);
    }
    const monte = (t * 0.6 + i * 37) % 60;
    ctx.fillStyle = `rgba(228, 255, 200, ${0.3 - monte / 200})`;
    ctx.fillRect(Math.round(bx - 6 + Math.sin(monte / 9) * 4), SOL - 10 - Math.round(monte), 10, 7);
  }
  // Les bords de cuivre, clairs : on voit de loin où sauter.
  for (const bord of [x - 7, x + l - 3]) {
    ctx.fillStyle = '#140d14';
    ctx.fillRect(bord - 1, SOL - 9, 12, 14);
    ctx.fillStyle = '#c8743a';
    ctx.fillRect(bord, SOL - 8, 10, 12);
    ctx.fillStyle = '#ffb878';
    ctx.fillRect(bord + 1, SOL - 7, 8, 2);
  }
}
