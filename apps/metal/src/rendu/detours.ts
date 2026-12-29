import {
  AVALANCHE,
  BALLE_RONDE,
  DUEL,
  GEYSER,
  SOL,
  TENTACULE,
  TONNEAU,
  type Ennemi,
  type Plateforme,
  type Tir,
} from '../regles';
import { dessinerFeuille } from './bossEnPlus';
import type { Theme } from './decor';
import { rond } from './pyramides';
import { poser, taille, type NomSprite, type Planches } from './sprites';

/** La grange, la cave, la cuisine, la piste de ski et le western : planches, pièges et tirs. */

type Ctx = CanvasRenderingContext2D;
type Detour = NonNullable<Theme['detour']>;
const NOIR = '#17121a';

const PLANCHES: Partial<Record<Detour, NomSprite>> = {
  grange: 'planche-grange',
  cave: 'planche-cave',
  cuisine: 'planche-cuisine',
  ouest: 'planche-ouest',
};
const POTEAUX: Record<Detour, [string, string]> = {
  grange: ['#7a4a26', '#a86c38'],
  cave: ['#5a3a22', '#7a5230'],
  cuisine: ['#8a94a8', '#c8d2e2'],
  ski: ['#4a7a96', '#8ac4dc'],
  ouest: ['#7a3e22', '#a85a30'],
};

/** Une planche sur ses deux poteaux ; à la neige, un bloc de glace couvert de poudreuse. */
export function dessinerPlanche(ctx: Ctx, p: Planches, f: Plateforme, ou: Detour): void {
  const [x, y, l] = [Math.round(f.x), Math.round(f.y), f.l];
  const [sombre, clair] = POTEAUX[ou];
  for (const px of [x + 14, x + l - 24]) {
    ctx.fillStyle = NOIR;
    ctx.fillRect(px - 2, y + 8, 14, SOL - y - 6);
    ctx.fillStyle = sombre;
    ctx.fillRect(px, y + 8, 10, SOL - y - 8);
    ctx.fillStyle = clair;
    ctx.fillRect(px + 1, y + 8, 3, SOL - y - 8);
  }
  const nom = PLANCHES[ou];
  if (nom) {
    const t = taille(nom);
    poser(ctx, p, nom, x + l / 2, y - 3 + t.h, { echelleX: (l + 8) / t.l });
    return;
  }
  ctx.fillStyle = '#123a56';
  ctx.fillRect(x - 3, y - 1, l + 6, 20);
  ctx.fillStyle = '#3f9cc4';
  ctx.fillRect(x - 1, y + 5, l + 2, 12);
  ctx.fillStyle = '#8fe0f4';
  for (let i = 8; i < l - 10; i += 24) ctx.fillRect(x + i, y + 9, 12, 2);
  ctx.fillStyle = '#e8f8ff';
  ctx.fillRect(x - 3, y - 2, l + 6, 7);
  for (let i = 0; i < l; i += 10) ctx.fillRect(x + i, y + 5, 6, 2 + ((i * 7) % 5));
}

/** Au bord de la piste, un filet orange nous renvoie en haut. */
export function dessinerCrevasse(ctx: Ctx, { x, l }: { x: number; l: number }, t: number): void {
  for (let y = 0; y < 76; y += 6) {
    const part = y / 76;
    ctx.fillStyle = `rgb(${10 + part * 8}, ${44 - part * 20}, ${78 - part * 30})`;
    ctx.fillRect(x, SOL - 6 + y, l, 6);
  }
  const creux = (k: number): number =>
    SOL + 36 + Math.sin((Math.PI * k) / l) * 14 + Math.sin(t / 16 + k / 40) * 1.5;
  for (let k = 0; k < l; k += 3) {
    ctx.fillStyle = '#ff8a24';
    ctx.fillRect(x + k, Math.round(creux(k)), 3, 3);
    ctx.fillStyle = '#d8601a';
    for (const d of [k % 28, 28 - (k % 28)])
      ctx.fillRect(x + k, Math.round(creux(k) + 4 + (d * 12) / 14), 2, 2);
  }
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const)
    for (let y = 0; y < 72; y += 8) {
      const large = 12 - ((y * 5) % 7);
      ctx.fillStyle = y < 8 ? '#e8f8ff' : '#4aa8d0';
      ctx.fillRect(sens > 0 ? bord - 4 : bord + 4 - large, SOL - 6 + y, large, 8);
    }
}

/** Une cabine du télésiège : on voyage sur son toit. */
export function dessinerCabine(ctx: Ctx, f: Plateforme, t: number): void {
  const [x, l] = [Math.round(f.x), f.l];
  const y = Math.round(f.y + Math.sin(t / 22));
  ctx.fillStyle = NOIR;
  ctx.fillRect(x + l / 2 - 2, -8, 5, y + 8);
  ctx.fillStyle = '#a2b4c4';
  ctx.fillRect(x + l / 2 - 1, -8, 2, y + 8);
  ctx.fillStyle = NOIR;
  ctx.fillRect(x - 2, y - 2, l + 4, 42);
  ctx.fillStyle = '#1f6a72';
  ctx.fillRect(x, y + 6, l, 31);
  ctx.fillStyle = '#7ce0d8';
  for (const k of [0, 1, 2]) ctx.fillRect(x + 7 + k * ((l - 12) / 3), y + 11, (l - 34) / 3, 14);
  ctx.fillStyle = '#e8fff8';
  for (const k of [0, 1, 2]) ctx.fillRect(x + 9 + k * ((l - 12) / 3), y + 12, 4, 6);
  ctx.fillStyle = '#e8f8ff';
  ctx.fillRect(x - 2, y - 2, l + 4, 7);
}

/** Un gros coussin de neige à ressort. */
export function dessinerCoussin(ctx: Ctx, x: number, saut: number): void {
  const e = saut < 7 ? 0.5 : 1 + Math.sin(saut / 2.4) * 0.2 * Math.max(0, 1 - saut / 30);
  const h = Math.round(22 * e);
  for (const [couleur, d] of [
    [NOIR, 2],
    ['#ff8a24', 0],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(Math.round(x) - 24 - d, SOL + 3 - h - d, 48 + d * 2, h + d);
  }
  ctx.fillStyle = '#ffd75e';
  for (const k of [-16, 0, 16]) ctx.fillRect(Math.round(x) + k - 3, SOL + 3 - h, 6, h - 4);
  ctx.fillStyle = '#e8f8ff';
  ctx.fillRect(Math.round(x) - 24, SOL + 3 - h - 2, 48, 5);
}

/** Une balle de foin (ou un virevoltant du désert) qui roule. */
function balle(ctx: Ctx, x: number, y: number, r: number, ouest: boolean): void {
  const angle = x / r;
  if (ouest) {
    for (let i = 0; i < 26; i++) {
      const a = angle + i * 2.4;
      const loin = r * (0.35 + ((i * 7) % 10) / 14);
      ctx.fillStyle = i % 3 ? '#c98a4a' : '#7a4a22';
      ctx.fillRect(
        Math.round(x + Math.cos(a) * loin) - 3,
        Math.round(y + Math.sin(a) * loin) - 1,
        7,
        3,
      );
    }
    return;
  }
  rond(ctx, x, y, [
    [NOIR, r + 2],
    ['#c98a24', r],
    ['#f0c04a', r - 3],
    ['#c98a24', r - 7],
    ['#f0c04a', r - 9],
  ]);
  ctx.fillStyle = '#8a5a1a';
  for (let i = 0; i < 7; i++) {
    const a = angle + (i * Math.PI * 2) / 7;
    ctx.fillRect(
      Math.round(x + Math.cos(a) * (r - 5)) - 1,
      Math.round(y + Math.sin(a) * (r - 5)) - 1,
      4,
      3,
    );
  }
}

/** Les germes pâles de la vieille patate : ils pointent, puis jaillissent. */
function germe(ctx: Ctx, t: Tir, temps: number): void {
  const pret = t.reste > TENTACULE.duree;
  const h = pret
    ? 7 + (temps % 8 < 4 ? 2 : 0)
    : Math.round(96 * Math.min(1, (TENTACULE.duree - t.reste) / 5 + 0.2, t.reste / 7));
  for (const [couleur, d] of [
    [NOIR, 2],
    ['#d8c090', 0],
    ['#f8ecc8', -2],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let y = 0; y < h; y += 4) {
      const l = Math.max(2, Math.round(6 * (1 - y / (h + 14))) + d);
      const x = t.x + Math.sin(y / 13 + t.x) * 5 * (y / 60);
      ctx.fillRect(Math.round(x) - l, SOL + 1 - y - 4, l * 2, 4);
    }
  }
  if (pret) return;
  // Deux petites feuilles tout en haut.
  ctx.fillStyle = '#8be04a';
  const x = Math.round(t.x + Math.sin(h / 13 + t.x) * 5 * (h / 60));
  ctx.fillRect(x - 7, SOL - h - 4, 6, 4);
  ctx.fillRect(x + 1, SOL - h - 6, 6, 4);
}

/** Une goutte (d'eau, de sauce) qui file, sa pointe derrière elle. */
function goutte(ctx: Ctx, t: Tir, fonce: string, clair: string): void {
  const v = Math.hypot(t.vx, t.vy) || 1;
  for (const [couleur, d] of [
    [NOIR, 2],
    [fonce, 0],
  ] as const)
    for (let k = 4; k >= 0; k--)
      rond(ctx, t.x - (t.vx / v) * k * 3.4, t.y - 4 - (t.vy / v) * k * 3.4, [
        [couleur, Math.round(6 - k * 1.3) + d],
      ]);
  ctx.fillStyle = clair;
  ctx.fillRect(Math.round(t.x) - 3, Math.round(t.y) - 8, 3, 4);
}

function spore(ctx: Ctx, t: Tir, temps: number): void {
  const [x, y] = [t.x, t.y + Math.sin(temps / 12 + t.id) * 2];
  rond(ctx, x, y, [
    ['#2e5a1e', 9],
    ['#6fc83a', 7],
    ['#b8f07a', 4],
  ]);
  ctx.fillStyle = '#e8ffc0';
  for (let i = 0; i < 4; i++) {
    const a = temps / 14 + (i * Math.PI) / 2;
    ctx.fillRect(Math.round(x + Math.cos(a) * 12) - 1, Math.round(y + Math.sin(a) * 12) - 1, 3, 3);
  }
}

/** Avant le coup, une étoile brille à sa hauteur, et une ligne montre son chemin. */
function duel(ctx: Ctx, t: Tir, temps: number): void {
  const [x, y] = [Math.round(t.x), Math.round(t.y)];
  if (t.attend) {
    const part = 1 - t.attend / DUEL.signal;
    ctx.fillStyle = t.gros ? 'rgba(255, 138, 36, 0.75)' : 'rgba(124, 240, 255, 0.75)';
    for (let k = 20 + (temps % 14); k < 900; k += 14) ctx.fillRect(x - k, y, 6, 2);
    const r = 4 + Math.round(part * 10);
    ctx.fillStyle = '#fffbe0';
    ctx.fillRect(x - r, y - 1, r * 2, 3);
    ctx.fillRect(x - 1, y - r, 3, r * 2);
    ctx.fillRect(x - 4, y - 4, 8, 8);
    return;
  }
  ctx.fillStyle = 'rgba(255, 138, 36, 0.5)';
  ctx.fillRect(x + 8, y - 3, 34, 5);
  ctx.fillStyle = NOIR;
  ctx.fillRect(x - 11, y - 6, 22, 11);
  ctx.fillStyle = '#ff6a1e';
  ctx.fillRect(x - 9, y - 4, 18, 7);
  ctx.fillStyle = '#ffe08a';
  ctx.fillRect(x - 8, y - 3, 7, 3);
}

function lasso(ctx: Ctx, t: Tir, boss: Ennemi | undefined): void {
  const bout = boss ? boss.x - 34 : t.x + 200;
  for (const [couleur, d] of [
    [NOIR, 2],
    ['#b8e04a', 0],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let x = t.x + 22; x < bout; x += 5) {
      const part = (x - t.x) / Math.max(1, bout - t.x);
      const y = t.y - part * part * 60 + Math.sin(x / 13) * 3;
      ctx.fillRect(Math.round(x) - d, Math.round(y) - d, 6 + d * 2, 3 + d * 2);
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      ctx.fillRect(
        Math.round(t.x + Math.cos(a) * 24) - 2 - d,
        Math.round(t.y - 2 + Math.sin(a) * 8) - 1 - d,
        5 + d * 2,
        3 + d * 2,
      );
    }
  }
}

/** Le robinet a fui : un jet d'eau monte sur son repère. */
function eau(ctx: Ctx, t: Tir, temps: number): void {
  const pret = t.reste > GEYSER.duree;
  const h = pret
    ? 10
    : Math.round(GEYSER.h * Math.min(1, (GEYSER.duree - t.reste) / 5 + 0.15, t.reste / 6));
  ctx.fillStyle = '#2f7fae';
  ctx.fillRect(Math.round(t.x) - 12, SOL - h, 24, h);
  ctx.fillStyle = '#7fd8f4';
  for (let y = 0; y < h; y += 8)
    ctx.fillRect(Math.round(t.x) - 9 + ((y + temps * 3) % 12), SOL - h + y, 5, 6);
}

export function dessinerTirDetour(
  ctx: Ctx,
  p: Planches,
  t: Tir,
  temps: number,
  { ou, boss }: { ou: Detour | undefined; boss: Ennemi | undefined },
): boolean {
  if (t.type === 'fourche')
    poser(ctx, p, 'fourche', t.x, t.y - 4, { angle: Math.atan2(t.vy, t.vx) });
  else if (t.type === 'botte-foin')
    poser(ctx, p, 'botte-foin', t.x, t.y - 6, { angle: t.reste * 0.06 });
  else if (t.type === 'balle-ronde') balle(ctx, t.x, t.y, BALLE_RONDE.r, false);
  else if (t.type === 'tonneau' && (ou === 'grange' || ou === 'ouest'))
    balle(ctx, t.x, t.y - 2, TONNEAU.r + 2, ou === 'ouest');
  else if (t.type === 'avalanche') {
    // Elle grossit en roulant.
    const r = AVALANCHE.r + Math.min(7, (600 - t.reste) / 14);
    rond(ctx, t.x, SOL - r, [
      ['#2a5a7a', r + 2],
      ['#c0e4f4', r],
      ['#ffffff', r - 4],
    ]);
    ctx.fillStyle = '#8ac4dc';
    for (let i = 0; i < 4; i++) {
      const a = t.x / r + i * 1.7;
      ctx.fillRect(
        Math.round(t.x + Math.cos(a) * r * 0.55) - 2,
        Math.round(SOL - r + Math.sin(a) * r * 0.55) - 1,
        5,
        3,
      );
    }
  } else if (t.type === 'boule-neige') {
    rond(ctx, t.x, t.y - 5, [
      ['#2a5a7a', 9],
      ['#c0e4f4', 7],
      ['#ffffff', 5],
    ]);
  } else if (t.type === 'spore') spore(ctx, t, temps);
  else if (t.type === 'moisi') goutte(ctx, t, '#8ab82e', '#e0f58a');
  else if (t.type === 'goutte') goutte(ctx, t, '#3fa8dc', '#e0f8ff');
  else if (t.type === 'sauce') goutte(ctx, t, '#ff7a1e', '#ffe08a');
  else if (t.type === 'salade') dessinerFeuille(ctx, t);
  else if (t.type === 'canette') {
    const angle = t.reste * 0.2;
    ctx.save();
    ctx.translate(Math.round(t.x), Math.round(t.y - 5));
    ctx.rotate(Math.round(angle * 4) / 4);
    for (const [couleur, d] of [
      [NOIR, 2],
      ['#c0c8d4', 0],
    ] as const) {
      ctx.fillStyle = couleur;
      ctx.fillRect(-6 - d, -8 - d, 12 + d * 2, 16 + d * 2);
    }
    ctx.fillStyle = '#e8483a';
    ctx.fillRect(-6, -4, 12, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, -7, 3, 14);
    ctx.restore();
  } else if (t.type === 'balle') duel(ctx, t, temps);
  else if (t.type === 'lasso') lasso(ctx, t, boss);
  else if (t.type === 'tentacule' && ou === 'cave') germe(ctx, t, temps);
  else if (t.type === 'geyser' && ou === 'cuisine') eau(ctx, t, temps);
  else return false;
  return true;
}
