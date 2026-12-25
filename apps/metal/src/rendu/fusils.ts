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

/** Une boule de neige, qui tourne sur elle-même. */
export function dessinerBoule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tour: number,
): void {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  for (const [couleur, rayon, d] of [
    ['#1c3a54', r + 1, 0],
    ['#9fd6f0', r, 0],
    ['#ffffff', r - 1.5, -0.12 * r],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let i = -Math.floor(rayon); i <= rayon; i++) {
      const demi = Math.round(Math.sqrt(rayon * rayon - i * i));
      ctx.fillRect(Math.round(cx - demi + d), Math.round(cy + i + d), demi * 2, 1);
    }
  }
  ctx.fillStyle = '#b8e2f4';
  for (const [a, k] of [
    [0, 0.5],
    [2.2, 0.55],
    [4.1, 0.35],
  ] as const) {
    const c = Math.max(1, Math.round(r / 4));
    ctx.fillRect(
      Math.round(cx + Math.cos(a + tour) * r * k),
      Math.round(cy + Math.sin(a + tour) * r * k),
      c,
      c,
    );
  }
}

/** Une onde de guitare : un éclair en arc, qui grandit en filant. */
export function dessinerAccord(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
): void {
  for (const [couleur, recul, epais] of [
    ['#c264f0', 6, 5],
    ['#ffc23e', 3, 4],
    ['#fff6dc', 0, 3],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let i = -5; i <= 5; i++) {
      const a = angle + i * 0.2;
      const d = r - recul + (i % 2 ? 2 : 0);
      const [px, py] = [x + Math.cos(a) * d, y + Math.sin(a) * d];
      ctx.fillRect(Math.round(px - epais / 2), Math.round(py - epais / 2), epais, epais);
    }
  }
}

/** Une bouffée de vapeur : trois ronds blancs qui gonflent. */
export function dessinerVapeur(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t = 0,
): void {
  for (const [couleur, k] of [
    ['#7f94a4', 1],
    ['#c6d6de', 0.82],
    ['#ffffff', 0.5],
  ] as const) {
    ctx.fillStyle = couleur;
    for (const [dx, dy] of [
      [-0.55, 0.25],
      [0.1, -0.4],
      [0.6, 0.3],
    ] as const) {
      const d = Math.round(r * k * (0.7 + 0.1 * Math.sin(t + dx * 9)));
      const [cx, cy] = [Math.round(x + dx * r), Math.round(y + dy * r)];
      ctx.fillRect(cx - d, cy - Math.round(d * 0.6), d * 2, Math.round(d * 1.2));
      ctx.fillRect(cx - Math.round(d * 0.6), cy - d, Math.round(d * 1.2), d * 2);
    }
  }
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
  else if (fusil === 'harpon')
    for (const dy of [-5, 4])
      poser(ctx, p, 'harpon', cx, cy + dy, { echelleX: 0.36, echelleY: 0.8 });
  else if (fusil === 'givre') dessinerFlocon(ctx, cx, cy, 7);
  else if (fusil === 'guitare') dessinerAccord(ctx, cx - 7, cy, 11, 0);
  else if (fusil === 'vapeur') dessinerVapeur(ctx, cx, cy, 6);
  else if (fusil === 'canon') poser(ctx, p, 'boulet-fer', cx, cy, { echelleX: 0.8, echelleY: 0.8 });
  else if (fusil === 'fusees')
    for (const dy of [-6, 0, 6])
      poser(ctx, p, 'roquette', cx, cy + dy, { echelleX: 0.6, echelleY: 0.6 });
  else if (fusil === 'laser') {
    ctx.fillStyle = '#38e6f7';
    ctx.fillRect(cx - 9, cy - 3, 18, 6);
    ctx.fillStyle = '#f4ffff';
    ctx.fillRect(cx - 9, cy - 1, 18, 2);
  } else if (fusil === 'conserve')
    poser(ctx, p, 'soldat-ferme', cx, cy + 9, { echelleX: 0.45, echelleY: 0.45 });
  else if (fusil === 'follets')
    poser(ctx, p, 'flammeche', cx, cy, { echelleX: 0.8, echelleY: 0.8 });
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
