import {
  ATTAQUES,
  BALANCIER,
  bande,
  boule,
  BOULE_OR,
  DARD,
  GEYSER,
  MACHOIRE,
  PRESSE,
  RUNE,
  SOL,
  sousPresse,
  SOUFFLE,
  type Ennemi,
  type Monde,
  type Tir,
} from '../regles';
import { poser, taille, type Planches } from './sprites';

/** Le désert : son sable, ses pièges de pierre, et les tirs de ses légumes. */

const NOIR = '#2a160c';
const SABLE = ['#a8682c', '#e0a850', '#ffe6a8'] as const;

/** Un rond plein, en lignes de pixels. */
export function rond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  couches: readonly (readonly [couleur: string, r: number])[],
): void {
  for (const [couleur, r] of couches) {
    ctx.fillStyle = couleur;
    for (let k = -r; k < r; k++) {
      const demi = Math.round(Math.sqrt(r * r - (k + 0.5) ** 2));
      ctx.fillRect(Math.round(x) - demi, Math.round(y) + k, demi * 2, 1);
    }
  }
}

/** Tout ce qui sort du sable ne se voit qu'au-dessus du sol. */
function auDessus(ctx: CanvasRenderingContext2D, x: number, l: number, dessiner: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - l, -40, l * 2, SOL + 44);
  ctx.clip();
  dessiner();
  ctx.restore();
}

/** Du sable qui bouillonne : quelque chose va en sortir. */
function remous(ctx: CanvasRenderingContext2D, x: number, l: number, t: number): void {
  for (let i = 0; i < 12; i++) {
    const h = (t * 1.6 + i * 11) % 24;
    ctx.fillStyle = SABLE[i % 3]!;
    ctx.fillRect(Math.round(x - l + ((i * 37) % (l * 2))), Math.round(SOL - 2 - h), 4, 4);
  }
}

// --- Le décor qui bouge -------------------------------------------------------------------------

/** Un tourbillon de sable : il porte le héros. */
export function dessinerTourbillonSable(ctx: CanvasRenderingContext2D, x: number, t: number): void {
  for (let i = 0; i < 30; i++) {
    const monte = (t * 2.4 + i * 41) % SOUFFLE.h;
    const part = monte / SOUFFLE.h;
    const large = 7 + part * 22;
    const px = x + Math.sin(t / 7 + i * 2.1) * large;
    ctx.fillStyle =
      i % 3 ? `rgba(224, 168, 80, ${0.95 * (1 - part)})` : `rgba(255, 238, 190, ${1 - part})`;
    ctx.fillRect(Math.round(px - 5), Math.round(SOL - 2 - monte), 10 + Math.round(part * 8), 3);
  }
  ctx.fillStyle = SABLE[1];
  ctx.fillRect(Math.round(x - 16), SOL - 3, 32, 4);
}

/** Un puits dans la pierre : tout au fond, une magie bleue nous renvoie en haut. */
export function dessinerPuits(
  ctx: CanvasRenderingContext2D,
  { x, l }: { x: number; l: number },
  t: number,
): void {
  for (let y = 0; y < 76; y += 6) {
    const part = y / 76;
    ctx.fillStyle = `rgb(${22 - part * 10}, ${14 + part * 74}, ${22 + part * 84})`;
    ctx.fillRect(x, SOL - 6 + y, l, 6);
  }
  for (let i = 0; i < l / 9; i++) {
    const h = (t * (0.5 + (i % 3) * 0.2) + i * 23) % 70;
    ctx.fillStyle = `rgba(110, 236, 226, ${0.9 * (1 - h / 70)})`;
    ctx.fillRect(
      Math.round(x + 8 + ((i * 47) % Math.max(1, l - 16))),
      Math.round(SOL + 62 - h),
      3,
      4,
    );
  }
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const)
    for (let y = 0; y < 76; y += 19) {
      // Les blocs de la paroi, en quinconce.
      const large = (y / 19) % 2 ? 13 : 9;
      ctx.fillStyle = NOIR;
      ctx.fillRect(sens > 0 ? bord - 3 : bord - large, SOL - 5 + y, large + 3, 19);
      ctx.fillStyle = y ? '#8a5428' : '#d89850';
      ctx.fillRect(sens > 0 ? bord - 3 : bord - large + 2, SOL - 3 + y, large + 1, 15);
    }
}

/** Une dalle qui flotte par magie : des poussières d'or montent dessous. */
export function dessinerMagie(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  l: number,
  t: number,
): void {
  for (let i = 0; i < 12; i++) {
    const h = (t * 0.7 + i * 7) % 26;
    ctx.fillStyle =
      i % 2 ? `rgba(110, 236, 226, ${1 - h / 26})` : `rgba(255, 214, 110, ${1 - h / 26})`;
    ctx.fillRect(Math.round(x + 10 + ((i * 31) % (l - 20))), Math.round(y + 24 - h), 3, 3);
  }
}

/** La boule à pics et sa chaîne, accrochée au plafond. */
export function dessinerBalancier(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  b: { x: number; decalage: number },
  t: number,
): void {
  const { x, y } = boule(b, t);
  const { haut, chaine } = BALANCIER;
  ctx.fillStyle = '#17121a';
  ctx.fillRect(b.x - 12, 0, 24, haut);
  ctx.fillStyle = '#c98a3a';
  ctx.fillRect(b.x - 9, haut - 8, 18, 5);
  for (let d = 0; d < chaine - 44; d += 9) {
    const k = d / chaine;
    const [px, py] = [Math.round(b.x + (x - b.x) * k), Math.round(haut + (y - haut) * k)];
    ctx.fillStyle = '#17121a';
    ctx.fillRect(px - 4, py - 1, 8, 9);
    ctx.fillStyle = (d / 9) % 2 ? '#8c93a4' : '#b9c0cf';
    ctx.fillRect(px - 2, py + 1, 4, 5);
  }
  const angle = Math.atan2(b.x - x, y - haut);
  // Le dessin est accroché par son milieu, au-dessus de la boule.
  const monte = 13;
  poser(ctx, p, 'boule-chaine', x + Math.sin(angle) * monte, y - Math.cos(angle) * monte, {
    angle,
  });
}

/** Le bloc qui grimace : il tremble, ses yeux s'allument, il tombe, puis remonte. */
export function dessinerBloc(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  avant: number,
): void {
  const alerte = avant > PRESSE.chute && avant <= PRESSE.alerte;
  const px = Math.round(x + (alerte ? (avant % 4 < 2 ? 1 : -1) : 0));
  const bas = Math.round(SOL + 2 - sousPresse(avant));
  const e = PRESSE.l / taille('bloc-grimace').l;
  const haut = bas - taille('bloc-grimace').h * e;
  for (let y = haut + 4; y > -12; y -= 12) {
    ctx.fillStyle = '#17121a';
    ctx.fillRect(px - 5, Math.round(y) - 12, 10, 12);
    ctx.fillStyle = Math.round((haut - y) / 12) % 2 ? '#8c93a4' : '#b9c0cf';
    ctx.fillRect(px - 3, Math.round(y) - 10, 6, 8);
  }
  poser(ctx, p, 'bloc-grimace', px, bas, { echelleX: e, echelleY: e });
  if (!alerte || avant % 10 >= 6) return;
  ctx.fillStyle = '#ff5a1f';
  for (const d of [-15, 9]) ctx.fillRect(px + d, Math.round(haut + 22 * e), 7, 5);
}

// --- Les boss -----------------------------------------------------------------------------------

/** Ceux qui ne se dessinent pas d'un seul bloc. Faux si c'est une pose toute simple. */
export function dessinerBossPyramides(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  e: Ennemi,
): boolean {
  const teinte = e.touche > 3 ? 'pale' : 'normal';
  if (e.type === 'croco' && e.etat === 'disparait') {
    // Il s'enfonce dans le sable, et on ne voit plus que des bulles.
    auDessus(ctx, e.x, 130, () =>
      poser(ctx, p, 'croco-repos', e.x, e.y + 4 + Math.min(80, e.t * 4), {
        retourne: true,
        teinte,
      }),
    );
    if (e.t < 40) remous(ctx, e.x, 90, e.t);
    return true;
  }
  if (e.type === 'momiarque' && e.etat === 'charge' && e.t > ATTAQUES.visee) {
    // En pelote, elle roule.
    const angle = e.x / 37;
    const [x, y] = [e.x - Math.sin(angle) * 37, SOL - 34 + Math.cos(angle) * 37];
    poser(ctx, p, 'momiarque-boule', x, y, { angle, teinte });
    return true;
  }
  return false;
}

/** La bandelette géante, de ses pieds jusqu'où elle s'est déroulée. */
export function dessinerBande(ctx: CanvasRenderingContext2D, m: Monde, e: Ennemi): void {
  const b = bande(m, e);
  if (!b) return;
  const claque = b.avant <= 0;
  const tremble = b.avant > 0 && b.avant <= 22;
  const debut = e.x - 34;
  for (let x = debut; x > b.bout; x -= 6) {
    const k = (debut - x) / 60;
    const h = claque ? 16 + Math.sin(k * 5 + e.t) * 12 : tremble ? (e.t % 4 < 2 ? 3 : 0) : 0;
    const y = Math.round(SOL - 5 - Math.max(0, h) * Math.abs(Math.sin(k * 3 + e.t / 3)));
    ctx.fillStyle = NOIR;
    ctx.fillRect(Math.round(x) - 6, y - 3, 7, 10);
    ctx.fillStyle =
      tremble && e.t % 8 < 4 ? '#ff9a3a' : Math.round(x / 6) % 4 ? '#f6e8c8' : '#cfb88a';
    ctx.fillRect(Math.round(x) - 6, y - 1, 6, 6);
  }
  if (b.avant > 66) {
    // Le rouleau qui se défait, tout au bout.
    rond(ctx, b.bout, SOL - 11, [
      [NOIR, 12],
      ['#f6e8c8', 10],
      ['#cfb88a', 5],
    ]);
  }
}

// --- Les tirs -----------------------------------------------------------------------------------

/** La queue du scorpion, de sa tête jusqu'au repère, en anneaux verts. */
function dard(ctx: CanvasRenderingContext2D, t: Tir, temps: number, scorpion?: Ennemi): void {
  if (!scorpion) return;
  const plante = t.reste <= DARD.duree;
  const [x0, y0] = [scorpion.x + 24, SOL - 90];
  const pret = 1 - Math.min(1, (t.reste - DARD.duree) / DARD.alerte);
  // Dressée, elle vise ; puis elle s'abat d'un coup.
  const [bx, by] = plante
    ? [t.x, SOL - 12]
    : [t.x + (scorpion.x - t.x) * (0.75 - pret * 0.4), 62 + Math.sin(temps / 4) * 4];
  const [cx, cy] = [(x0 + bx) / 2, plante ? 30 : -6];
  const n = Math.max(10, Math.round(Math.hypot(bx - x0, by - y0) / 13));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const [a, b, c] = [(1 - k) ** 2, 2 * k * (1 - k), k * k];
    const [x, y] = [a * x0 + b * cx + c * bx, a * y0 + b * cy + c * by];
    const r = Math.round(10 - k * 4);
    if (i < n)
      rond(ctx, x, y, [
        ['#1f3a10', r + 2],
        ['#6fb83a', r],
        ['#c8ec8a', Math.max(1, r - 5)],
      ]);
    else {
      rond(ctx, x, y - 4, [
        ['#3a1608', 12],
        ['#ff7a2a', 10],
        ['#ffd08a', 4],
      ]);
      ctx.fillStyle = '#3a1608';
      for (let k2 = 0; k2 < 10; k2++)
        ctx.fillRect(Math.round(x - (10 - k2) / 2), Math.round(y + 6 + k2), 10 - k2, 1);
    }
  }
}

function machoire(ctx: CanvasRenderingContext2D, p: Planches, t: Tir, temps: number): void {
  if (t.reste > MACHOIRE.duree) return remous(ctx, t.x, 30, temps);
  const sorti = Math.min(1, (MACHOIRE.duree - t.reste + 1) / 6, t.reste / 8);
  const { h, l } = taille('croco-gueule');
  // Debout, la gueule en l'air : on tourne le dessin d'un quart de tour.
  auDessus(ctx, t.x, 90, () =>
    poser(ctx, p, 'croco-gueule', t.x + h / 2, SOL + l / 2 - MACHOIRE.h * sorti, {
      angle: -Math.PI / 2,
    }),
  );
  remous(ctx, t.x, 40, temps);
}

/** Les dalles de l'énigme : un œil calme sur la bonne, des flammes sur les autres. */
function dalle(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  const l = (t.large ?? RUNE.l) - 6;
  const x = Math.round(t.x - l / 2);
  const allume = t.reste <= RUNE.duree;
  const vif = temps % 12 < 6;
  if (t.gros) {
    ctx.fillStyle = 'rgba(80, 236, 226, 0.2)';
    ctx.fillRect(x, 60, l, SOL - 60);
    ctx.fillStyle = '#0c4a50';
    ctx.fillRect(x, SOL - 3, l, 8);
    ctx.fillStyle = '#5cf0e4';
    ctx.fillRect(x + 2, SOL - 1, l - 4, 4);
    // Une carotte : la bonne réponse, c'est toujours la carotte.
    const [cx, cy] = [Math.round(t.x), 112 + Math.round(Math.sin(temps / 10) * 3)];
    for (let k = 0; k < 24; k++) {
      const demi = Math.round((24 - k) / 3);
      ctx.fillStyle = '#7a3208';
      ctx.fillRect(cx - demi - 2, cy + k, demi * 2 + 4, 1);
      ctx.fillStyle = '#ff9a2e';
      ctx.fillRect(cx - demi, cy + k, demi * 2, 1);
    }
    ctx.fillStyle = '#6fd03a';
    for (const d of [-6, -1, 4]) ctx.fillRect(cx + d, cy - 9, 3, 9);
    return;
  }
  ctx.fillStyle = '#5a2408';
  ctx.fillRect(x, SOL - 3, l, 8);
  ctx.fillStyle = vif || allume ? '#ff7a2a' : '#ffc04a';
  ctx.fillRect(x + 2, SOL - 1, l - 4, 4);
  if (allume) {
    const force = Math.min(1, (RUNE.duree - t.reste + 1) / 5, t.reste / 8);
    for (let i = 0; i < l; i += 7) {
      const h = (130 + ((i * 53) % 70) + Math.sin(temps / 2 + i) * 14) * force;
      ctx.fillStyle = '#e0641c';
      ctx.fillRect(x + i, Math.round(SOL - h), 7, Math.round(h));
      ctx.fillStyle = '#ffb83a';
      ctx.fillRect(x + i, Math.round(SOL - h * 0.72), 7, Math.round(h * 0.72));
      ctx.fillStyle = '#fff2b8';
      ctx.fillRect(x + i, Math.round(SOL - h * 0.34), 7, Math.round(h * 0.34));
    }
    return;
  }
  ctx.fillStyle = `rgba(255, 122, 42, ${0.1 + (1 - t.reste / (RUNE.alerte + RUNE.duree)) * 0.2})`;
  ctx.fillRect(x, 60, l, SOL - 60);
  // Une croix : pas ici.
  for (let k = -12; k <= 12; k += 2)
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#5a2408';
      ctx.fillRect(Math.round(t.x) + k * s - 4, 122 + k - 3, 9, 7);
    }
  for (let k = -12; k <= 12; k += 2)
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#ffd08a';
      ctx.fillRect(Math.round(t.x) + k * s - 2, 122 + k - 1, 5, 3);
    }
}

/** Un jet de sable : ça bouillonne sur son repère, puis une colonne monte. */
function jetDeSable(ctx: CanvasRenderingContext2D, t: Tir, temps: number): void {
  if (t.reste > GEYSER.duree) return remous(ctx, t.x, 14, temps);
  const h = Math.round(GEYSER.h * Math.min(1, (GEYSER.duree - t.reste) / 5 + 0.15, t.reste / 6));
  for (const [couleur, demi] of [
    [SABLE[0], 14],
    [SABLE[1], 11],
    [SABLE[2], 5],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = 0; y < h; y += 4) {
      const large = demi + (y > h - 18 ? 6 : 0) + Math.sin((y + temps * 6) / 9) * 2;
      ctx.fillRect(Math.round(t.x - large), SOL - y - 4, Math.round(large * 2), 4);
    }
  }
}

/** Les tirs du désert ; faux si ce n'en est pas un. */
export function dessinerTirPyramides(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  t: Tir,
  temps: number,
  { desert, boss }: { desert: boolean; boss: Ennemi | undefined },
): boolean {
  if (t.type === 'bandelette') {
    ctx.fillStyle = '#f6e8c8';
    for (let k = 1; k < 7; k++)
      ctx.fillRect(Math.round(t.x - Math.sign(t.vx) * (8 + k * 7)), Math.round(t.y + 9), 6, 3);
    rond(ctx, t.x, t.y, [
      [NOIR, 14],
      ['#f6e8c8', 12],
      ['#cfb88a', 8],
      ['#f6e8c8', 6],
      ['#8a6a40', 2],
    ]);
    ctx.fillStyle = '#a88a58';
    for (let i = 0; i < 4; i++) {
      const a = t.x / 13 + (i * Math.PI) / 2;
      ctx.fillRect(
        Math.round(t.x + Math.cos(a) * 10) - 1,
        Math.round(t.y + Math.sin(a) * 10) - 1,
        3,
        3,
      );
    }
  } else if (t.type === 'caillou')
    rond(ctx, t.x, t.y, [
      ['#3a1c0c', 9],
      ['#c07a3e', 7],
      ['#f0be80', 3],
    ]);
  else if (t.type === 'or')
    rond(ctx, t.x, t.y, [
      ['#5a3204', 9],
      ['#ffb81e', 7],
      ['#fff2a0', 3],
    ]);
  else if (t.type === 'venin') {
    for (let k = 3; k > 0; k--) {
      ctx.fillStyle = '#7ee02a';
      ctx.fillRect(
        Math.round(t.x - t.vx * k * 2.4) - 2,
        Math.round(t.y - t.vy * k * 2.4) - 2,
        7 - k,
        7 - k,
      );
    }
    rond(ctx, t.x, t.y, [
      ['#17380a', 9],
      ['#7ee02a', 7],
      ['#eaffb0', 3],
    ]);
  } else if (t.type === 'larme') {
    rond(ctx, t.x, t.y, [
      ['#0c3a5a', 14],
      ['#4ac0f0', 12],
      ['#a8ecff', 7],
    ]);
    ctx.fillStyle = '#0c3a5a';
    for (let k = 0; k < 9; k++)
      ctx.fillRect(Math.round(t.x) - k, Math.round(t.y) - 21 + k, k * 2 + 1, 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(t.x) - 6, Math.round(t.y) - 5, 4, 5);
  } else if (t.type === 'fleche')
    poser(ctx, p, 'fleche-okra', t.x, t.y, { angle: Math.atan2(t.vy, t.vx) });
  else if (t.type === 'cuillere')
    poser(ctx, p, 'cuillere', t.x, t.y, { angle: t.reste * 0.34, echelleX: 1.4, echelleY: 1.4 });
  else if (t.type === 'pot') {
    const flotte = t.g === 0;
    const y = t.y + 26 + (flotte ? Math.sin(temps / 9 + t.x) * 4 : 0);
    if (flotte) dessinerMagie(ctx, t.x - 24, y - 6, 48, temps);
    poser(ctx, p, 'jarre-a', t.x, y, { angle: flotte ? 0 : Math.sin(temps / 3) * 0.12 });
  } else if (t.type === 'boule-or') {
    const { r } = BOULE_OR;
    rond(ctx, t.x, t.y, [
      ['#5a3204', r + 1],
      ['#e08a10', r - 1],
      ['#ffc02a', r - 4],
    ]);
    for (let i = 0; i < 9; i++) {
      const a = t.x / r + i * 2.4;
      const d = 4 + (i % 3) * 5;
      ctx.fillStyle = i % 2 ? '#fff2a0' : '#b8660a';
      ctx.fillRect(
        Math.round(t.x + Math.cos(a) * d) - 2,
        Math.round(t.y + Math.sin(a) * d) - 2,
        4,
        4,
      );
    }
  } else if (t.type === 'dard') dard(ctx, t, temps, boss);
  else if (t.type === 'machoire') machoire(ctx, p, t, temps);
  else if (t.type === 'rune') dalle(ctx, t, temps);
  else if (t.type === 'geyser' && desert) jetDeSable(ctx, t, temps);
  else return false;
  return true;
}

/** Le tapis volant du héros : posé, sous lui, ou qui attend qu'il revienne. */
export const TAPIS_VOLANT = {
  assis: 'tapis-pose',
  saute: 'tapis-monte',
  a: 'tapis-a',
  b: 'tapis-b',
} as const;
