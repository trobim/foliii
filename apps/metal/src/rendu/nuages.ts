import { AVION, HAUTEUR_VUE, SOL, SOUFFLE, type Joueur, type Niveau } from '../regles';
import type { Planches } from './sprites';
import { dessinerBulle } from './fondMarin';
import { poser } from './sprites';

/** Du fond vers le premier rang. */
const RANGS = [
  { haut: 0, large: 74, bosse: 15, vitesse: 0.14, corps: '#6c78ac', bord: '#8f9ac8' },
  { haut: 14, large: 58, bosse: 13, vitesse: 0.24, corps: '#97a0cc', bord: '#bcc3e4' },
  { haut: 28, large: 88, bosse: 16, vitesse: 0.4, corps: '#c8cbe6', bord: '#f2eefa' },
] as const;

/** Une bosse sur deux est plus petite : le motif revient toutes les deux bosses. */
const motifs = new Map<number, HTMLCanvasElement>();
function motif(rang: number): HTMLCanvasElement {
  const deja = motifs.get(rang);
  if (deja) return deja;
  const { large, bosse, corps, bord } = RANGS[rang]!;
  const toile = document.createElement('canvas');
  toile.width = large * 2;
  toile.height = bosse + 3;
  const ctx = toile.getContext('2d')!;
  for (let x = 0; x < toile.width; x += 2) {
    const part = (x % large) / large;
    const rond = Math.sqrt(Math.max(0, 1 - (part * 2 - 1) ** 2));
    const y = bosse - Math.round(rond * (x < large ? bosse * 0.65 : bosse));
    ctx.fillStyle = corps;
    ctx.fillRect(x, y, 2, toile.height);
    ctx.fillStyle = bord;
    ctx.fillRect(x, y, 2, 3);
  }
  motifs.set(rang, toile);
  return toile;
}

/** Une mer de nuages entre `x0` et `x1` : trois rangs tout ronds qui glissent. */
export function dessinerNuages(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  t: number,
  decalage = 0,
): void {
  if (x1 <= x0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, 0, x1 - x0, HAUTEUR_VUE);
  ctx.clip();
  RANGS.forEach(({ haut, bosse, vitesse, corps }, rang) => {
    const toile = motif(rang);
    const sommet = y + haut + 12 - bosse;
    const glisse = Math.round(decalage + t * vitesse);
    let x = Math.floor((x0 + glisse) / toile.width) * toile.width - glisse;
    for (; x < x1; x += toile.width) ctx.drawImage(toile, x, sommet);
    ctx.fillStyle = corps;
    ctx.fillRect(x0, sommet + toile.height, x1 - x0, HAUTEUR_VUE);
  });
  ctx.restore();
}

/** Le vide entre deux ponts : on voit de loin, à leurs bords rayés, où il faut sauter. */
export function dessinerVide(
  ctx: CanvasRenderingContext2D,
  trou: { x: number; l: number },
  t: number,
  falaise = false,
): void {
  const { x, l } = trou;
  ctx.fillStyle = '#4a5690';
  ctx.fillRect(x, SOL - 6, l, HAUTEUR_VUE);
  // Le premier rang commence au ras du pont : aucune ligne droite ne le coupe.
  dessinerNuages(ctx, x, x + l, SOL - 18, t);
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const) {
    ctx.fillStyle = '#140d14';
    ctx.fillRect(sens > 0 ? bord - 4 : bord - 6, SOL - 6, 10, HAUTEUR_VUE);
    ctx.fillStyle = falaise ? '#7a7058' : '#6a7690';
    ctx.fillRect(sens > 0 ? bord - 2 : bord - 4, SOL - 4, 6, HAUTEUR_VUE);
    if (falaise) continue;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#140d14' : '#ffc23e';
      ctx.fillRect(sens > 0 ? bord - 6 * (i + 1) : bord + 6 * i, SOL - 5, 6, 4);
    }
  }
}

/** Une bouche d'air : sa grille, et l'air qui file vers le haut. */
export function dessinerSouffle(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  t: number,
): void {
  for (let i = 0; i < 9; i++) {
    const monte = (t * (3 + (i % 3)) + i * 47) % SOUFFLE.h;
    const h = 16 + ((i * 7) % 14);
    ctx.fillStyle = `rgba(224, 244, 255, ${0.5 * (1 - monte / SOUFFLE.h)})`;
    const px = x - 20 + ((i * 11) % 40) + Math.sin((t + i * 30) / 14) * 2;
    ctx.fillRect(Math.round(px), Math.round(SOL - 14 - monte - h), 2, h);
  }
  poser(ctx, p, 'grille-air', x, SOL + 8);
}

/** L'avion : garé, sous le héros qui le pilote, ou qui repart tout seul. */
export function dessinerAvion(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  vol: NonNullable<Niveau['vol']>,
  j: Joueur,
  t: number,
): void {
  if (vol.engin === 'sous-marin') return dessinerSousMarin(ctx, p, vol, j, t);
  if (j.avion === 1) {
    if (j.ko) return;
    const [x, y] = [j.x + 4, j.y + 14 + Math.sin(t / 9) * 1.5];
    const angle = Math.max(-0.22, Math.min(0.22, j.vy * 0.05));
    poser(ctx, p, 'avion-rouge', x, y, { angle });
    helice(ctx, x + 60, y - 32, t);
  } else if (j.avion > 1) {
    // Il fait un looping de politesse, puis s'en va.
    const u = j.avion / AVION.part;
    const [x, y] = [vol.a + 40 + u * 620, SOL - 120 - u * 190];
    poser(ctx, p, 'avion-rouge', x, y, { angle: -0.25 });
    helice(ctx, x + 50, y - 46, t);
  } else if (j.x <= vol.de) {
    poser(ctx, p, 'avion-rouge', vol.de + 26, SOL + 3 + (t % 8 < 4 ? 1 : 0));
    helice(ctx, vol.de + 86, SOL - 28, t);
  }
}

/** Le petit sous-marin jaune : le héros tire depuis son écoutille. */
function dessinerSousMarin(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  vol: { de: number; a: number },
  j: Joueur,
  t: number,
): void {
  let [x, y, angle] = [vol.de + 40, SOL + 6 + Math.sin(t / 20) * 2, 0];
  if (j.avion === 1) {
    if (j.ko) return;
    [x, y] = [j.x - 7, j.y + 38 + Math.sin(t / 14) * 1.5];
    angle = Math.max(-0.16, Math.min(0.16, j.vy * 0.035));
  } else if (j.avion > 1) {
    const u = j.avion / AVION.part;
    [x, y] = [vol.a + 30 + u * 620, SOL - 40 - u * 60];
  } else if (j.x > vol.de) return;
  for (let i = 0; i < 9; i++) {
    const d = (t * 3 + i * 17) % 90;
    if (j.avion > 0)
      dessinerBulle(
        ctx,
        x - 60 - d,
        y - 34 - d * 0.2 + Math.sin(i + t / 9) * 8,
        1 + (i % 4),
        0.8 - d / 130,
      );
  }
  poser(ctx, p, 'sous-marin', x, y, { angle });
}

function helice(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  const h = [30, 14, 24, 8][Math.floor(t / 2) % 4]!;
  ctx.fillStyle = 'rgba(240, 246, 255, 0.55)';
  ctx.fillRect(Math.round(x), Math.round(y - h), 3, h * 2);
}

/** La ligne que va suivre un haricot-fusée : elle clignote pendant qu'il tremble. */
export function dessinerLigne(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  t: number,
): void {
  const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)];
  ctx.fillStyle = t % 8 < 4 ? 'rgba(255, 223, 94, 0.85)' : 'rgba(255, 90, 31, 0.7)';
  for (let x = a; x < b; x += 16) ctx.fillRect(Math.round(x), Math.round(y), 9, 2);
}
