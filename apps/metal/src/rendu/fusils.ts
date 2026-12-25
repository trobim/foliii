import type { Fusil } from '../regles';
import type { Planches } from './sprites';
import { poser } from './sprites';

/** Un couvercle de casserole aux bords dentés, vu de face, qui tourne. */
export function dessinerCouvercle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tour: number,
): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  ctx.fillStyle = '#e6ecf2';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + tour * 0.35;
    ctx.fillRect(
      Math.round(cx + Math.cos(a) * (r + 1)) - 1,
      Math.round(cy + Math.sin(a) * (r + 1)) - 1,
      3,
      3,
    );
  }
  for (const [couleur, rayon] of [
    ['#140d14', r],
    ['#8c97a6', r - 1],
    ['#c3cad6', r - 3],
    ['#464b5c', 2],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let i = -rayon; i <= rayon; i++) {
      const demi = Math.round(Math.sqrt(rayon * rayon - i * i));
      ctx.fillRect(cx - demi, cy + i, demi * 2, 1);
    }
  }
}

/** Un flocon de givre, en étoile. */
export function dessinerFlocon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  ctx.fillStyle = '#9fe6ff';
  for (let i = 2; i < r - 1; i++)
    for (const [a, b] of [
      [i, i],
      [-i, i],
      [i, -i],
      [-i, -i],
    ] as const)
      ctx.fillRect(cx + a - 1, cy + b - 1, 2, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - r, cy - 1, r * 2, 2);
  ctx.fillRect(cx - 1, cy - r, 2, r * 2);
}

/** L'arme à ramasser, ou son icône à côté de sa jauge : une plaque d'acier et son dessin. */
export function dessinerFusil(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  fusil: Fusil,
  x: number,
  y: number,
): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  for (const [couleur, d] of [
    ['#140d14', 12],
    ['#ffd23e', 11],
    ['#3b2c36', 9],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(cx - d, cy - d + 2, d * 2, d * 2 - 4);
    ctx.fillRect(cx - d + 2, cy - d, d * 2 - 4, d * 2);
  }
  if (fusil === 'pois')
    for (const [dx, dy] of [
      [-5, 3],
      [0, -3],
      [5, 3],
    ] as const)
      poser(ctx, p, 'petit-pois', cx + dx, cy + dy, { echelleX: 0.7, echelleY: 0.7 });
  else if (fusil === 'bulbes')
    poser(ctx, p, 'oignon-a', cx, cy + 8, { echelleX: 0.32, echelleY: 0.32 });
  else if (fusil === 'pioche')
    poser(ctx, p, 'pioche', cx, cy, {
      angle: -0.7,
      echelleX: 0.75,
      echelleY: 0.75,
      teinte: 'blanc',
    });
  else if (fusil === 'givre') dessinerFlocon(ctx, cx, cy, 7);
  else if (fusil === 'couvercle') dessinerCouvercle(ctx, cx, cy, 6, 0);
  else
    for (const [couleur, l, h] of [
      ['#ff6a1f', 5, 15],
      ['#ffb52e', 3, 10],
      ['#fff6dc', 1, 5],
    ] as const) {
      ctx.fillStyle = couleur;
      for (let i = -l; i <= l; i++) {
        const haut = Math.round(h * (1 - Math.abs(i) / (l + 1)));
        ctx.fillRect(cx + i, cy + 7 - haut, 1, haut);
      }
    }
}
