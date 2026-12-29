import type { Joueur, Niveau, Tir } from '../regles';
import { SOL, SOUFFLE } from '../regles';
import { DRAGONNET } from './chateau';
import { dessinerWagonnet } from './fete';
import { MOTO } from './neon';
import { TAPIS_VOLANT } from './pyramides';
import type { Planches } from './sprites';
import { poser } from './sprites';

/** Le geyser bleu, celui qui porte : de l'eau et de la vapeur montent, bien plus haut que nous. */
export function dessinerGeyser(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  t: number,
): void {
  for (let i = 0; i < 26; i++) {
    const monte = (t * (3 + (i % 3)) + i * 47) % SOUFFLE.h;
    const part = monte / SOUFFLE.h;
    const large = 5 + part * 17;
    const px = x + Math.sin(i * 2.4) * large + Math.sin((t + i * 30) / 14) * 2;
    const h = 8 + ((i * 7) % 14);
    ctx.fillStyle = `rgba(${i % 3 ? '120, 226, 240' : '240, 255, 255'}, ${0.75 * (1 - part)})`;
    ctx.fillRect(Math.round(px), Math.round(SOL - 18 - monte - h), 2 + (i % 2), h);
  }
  poser(ctx, p, 'geyser-bleu', x, SOL + 6);
}

const PETIT_DINO = {
  assis: 'monture-assis',
  saute: 'monture-saute',
  a: 'monture-a',
  b: 'monture-b',
} as const;
/** Le petit dinosaure (ou la moto) : il attend, galope sous le héros, puis s'assied, tout content. */
export function dessinerMonture(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  monture: NonNullable<Niveau['monture']>,
  j: Joueur,
  t: number,
): void {
  const { de, a, engin } = monture;
  if (engin === 'rail') return dessinerWagonnet(ctx, p, monture, j, t);
  const nom = engin ? { moto: MOTO, tapis: TAPIS_VOLANT, dragon: DRAGONNET }[engin] : PETIT_DINO;
  if (!j.selle || j.ko) {
    const content = !engin && t % 40 < 8 ? 3 : 0;
    poser(ctx, p, nom.assis, (j.x >= a ? a : j.x > de ? j.x - 30 : de) + 6, SOL + 3 - content);
    return;
  }
  if (j.invincible > 14 && t % 6 < 2) return;
  const pas = Math.floor(t / (engin === 'dragon' ? 9 : 5)) % 2;
  if (engin === 'dragon') {
    // Plus petit et un peu plus bas : on voit bien le héros sur son dos. Il bat toujours des ailes.
    const e = { echelleX: 0.82, echelleY: 0.82 };
    poser(ctx, p, pas ? nom.a : nom.b, j.x + 8, j.y + (j.auSol ? 5 : 13), e);
    return;
  }
  poser(
    ctx,
    p,
    !j.auSol ? nom.saute : pas ? nom.a : nom.b,
    j.x + 4,
    j.y + 4 - (j.auSol && pas ? 2 : 0),
  );
}

/** Un trait épais, en pixels francs, de l'arrière vers la pointe. */
function epine(
  ctx: CanvasRenderingContext2D,
  t: Tir,
  angle: number,
  couches: readonly (readonly [couleur: string, demi: number])[],
  long: number,
): void {
  for (const [couleur, demi] of couches) {
    ctx.fillStyle = couleur;
    for (let k = -long; k <= long; k++) {
      const e = Math.max(1, demi - (k > long / 2 ? 1 : 0) - (k === long ? 1 : 0));
      const [px, py] = [t.x + Math.cos(angle) * k * 3, t.y + Math.sin(angle) * k * 3];
      ctx.fillRect(Math.round(px) - e, Math.round(py) - e, e * 2, e * 2);
    }
  }
}

function goutte(
  ctx: CanvasRenderingContext2D,
  t: Tir,
  [noir, corps, clair]: readonly [string, string, string],
): void {
  for (let k = 3; k > 0; k--) {
    ctx.fillStyle = corps;
    const c = 7 - k * 2;
    ctx.fillRect(Math.round(t.x - t.vx * k * 2.4), Math.round(t.y - t.vy * k * 2.4), c, c);
  }
  for (const [couleur, r] of [
    [noir, 8],
    [corps, 7],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = -r; y < r; y++) {
      const demi = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
      ctx.fillRect(Math.round(t.x) - demi, Math.round(t.y) + y, demi * 2, 1);
    }
  }
  ctx.fillStyle = clair;
  ctx.fillRect(Math.round(t.x) - 4, Math.round(t.y) - 4, 3, 3);
}

const VINAIGRE = ['#3a4a08', '#c4e020', '#fbffc0'] as const;

/** Les tirs des légumes-dinosaures ; faux si ce n'en est pas un. */
export function dessinerTirDino(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  t: Tir,
  temps: number,
): boolean {
  const angle = Math.atan2(t.vy, t.vx);
  if (t.type === 'rocher') poser(ctx, p, 'rocher-roule', t.x, t.y, { angle: t.x / 20 });
  else if (t.type === 'coquille')
    poser(ctx, p, 'oeuf-tombe', t.x, t.y, { angle: Math.sin(t.reste / 5) * 0.4 });
  else if (t.type === 'crachat') goutte(ctx, t, ['#5a2408', '#ff8a2e', '#ffe08a']);
  else if (t.type === 'pointe')
    epine(
      ctx,
      t,
      angle,
      [
        ['#241a30', 5],
        ['#7a5a9a', 4],
        ['#8be04a', 2],
      ],
      4,
    );
  else if (t.type === 'cornichon')
    epine(
      ctx,
      t,
      t.reste * 0.2,
      [
        ['#16300c', 6],
        ['#5fae3c', 5],
        ['#b8e87a', 1],
      ],
      3,
    );
  else if (t.type === 'vinaigre') {
    if (t.vx !== 0 || t.vy !== 0 || t.y < SOL - 20) {
      goutte(ctx, t, VINAIGRE);
      return true;
    }
    const l = Math.min(17, 6 + t.reste / 4);
    for (const [couleur, demi, y, h] of [
      [VINAIGRE[0], l + 2, -5, 6],
      [VINAIGRE[1], l, -4, 5],
      [VINAIGRE[2], l * 0.6, -4, 1],
    ] as const) {
      ctx.fillStyle = couleur;
      ctx.fillRect(Math.round(t.x - demi), SOL + y, Math.round(demi * 2), h);
    }
    ctx.fillStyle = VINAIGRE[2];
    for (let i = 0; i < 3; i++) {
      const monte = (temps * 0.5 + i * 7) % 18;
      ctx.fillRect(Math.round(t.x - 10 + i * 9), SOL - 6 - Math.round(monte), 2, 2);
    }
  } else return false;
  return true;
}
