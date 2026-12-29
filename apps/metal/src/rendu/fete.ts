import {
  BALANCIER,
  boule,
  CERCEAU,
  chuteFusee,
  GEYSER,
  PRESSE,
  SOL,
  sousPresse,
  type Ennemi,
  type Joueur,
  type Niveau,
  type Plateforme,
  type Tir,
} from '../regles';
import { rond } from './pyramides';
import { morceau, poser, taille, type NomSprite, type Planches } from './sprites';
import type { Theme } from './decor';

/** La fête foraine : ses auvents, ses nacelles, ses trampolines, et les tirs de ses légumes. */

type Ctx = CanvasRenderingContext2D;
const NOIR = '#17121a';
const OR = '#ffd75e';
const ROUGE = '#d8322e';
const CREME = '#fff0d0';
const AMPOULES = ['#ffd75e', '#ff8a4a', '#8be04a', '#7cd8ff'] as const;

function cable(ctx: Ctx, x: number, bas: number, couleur = '#c98a4a'): void {
  ctx.fillStyle = NOIR;
  ctx.fillRect(Math.round(x) - 2, -8, 5, bas + 8);
  ctx.fillStyle = couleur;
  for (let y = -8; y < bas; y += 6) ctx.fillRect(Math.round(x) - 1, y, 3, 4);
}
/** Une rangée d'ampoules qui s'allument chacune son tour. */
function guirlande(ctx: Ctx, x: number, y: number, l: number, t: number): void {
  for (let i = 0; i * 13 < l - 6; i++) {
    const vif = (i + Math.floor(t / 14)) % 3 === 0;
    ctx.fillStyle = NOIR;
    ctx.fillRect(Math.round(x + 4 + i * 13), y, 6, 6);
    ctx.fillStyle = vif ? '#fffbe0' : AMPOULES[i % 4]!;
    ctx.fillRect(Math.round(x + 5 + i * 13), y + 1, 4, 4);
  }
}

// --- Le décor qui bouge -------------------------------------------------------------------------

/** Dehors, l'auvent d'un stand sur ses poteaux ; dedans, une planche pendue ; là-haut, des rails. */
export function dessinerAuvent(
  ctx: Ctx,
  p: Planches,
  f: Plateforme,
  ou: NonNullable<Theme['fete']>,
  t: number,
): void {
  const [x, y, l] = [Math.round(f.x), Math.round(f.y), f.l];
  if (ou === 'manoir' || ou === 'cirque') {
    const cirque = ou === 'cirque';
    for (const px of [x + 12, x + l - 12]) cable(ctx, px, y, cirque ? '#e8c888' : '#7a7090');
    ctx.fillStyle = NOIR;
    ctx.fillRect(x - 2, y - 2, l + 4, 18);
    ctx.fillStyle = cirque ? ROUGE : '#5a3a6a';
    ctx.fillRect(x, y, l, 14);
    ctx.fillStyle = cirque ? '#ff7a5a' : '#8a62a0';
    ctx.fillRect(x, y, l, 3);
    ctx.fillStyle = cirque ? OR : '#c9a24a';
    for (let i = 10; i < l - 6; i += 20) ctx.fillRect(x + i, y + 6, 6, 5);
    return;
  }
  const nom = ou === 'rails' ? 'rail-fete' : 'auvent';
  const { l: large, h } = taille(nom);
  for (const px of [x + 10, x + l - 18]) {
    ctx.fillStyle = NOIR;
    ctx.fillRect(px, y + 8, 9, SOL - y - 6);
    for (let k = y + 8; k < SOL; k += 12) {
      ctx.fillStyle = ou === 'rails' ? '#8a5a36' : (k - y) % 24 < 12 ? ROUGE : CREME;
      ctx.fillRect(px + 2, k, 5, Math.min(12, SOL - k));
    }
  }
  // Son début et sa fin, collés : il a toujours la bonne longueur.
  const debut = Math.min(large - 14, l - 38);
  const fin = l + 4 - debut;
  morceau(ctx, p, nom, { x: 0, y: 0, l: debut, h }, x - 2, y - 2);
  morceau(ctx, p, nom, { x: large - fin, y: 0, l: fin, h }, x - 2 + debut, y - 2);
  if (ou === 'dehors') guirlande(ctx, x, y + h - 6, l, t);
}

/** Une nacelle au-dessus du vide : on voyage sur son toit. */
export function dessinerGondole(ctx: Ctx, p: Planches, f: Plateforme, t: number): void {
  const y = Math.round(f.y - 2 + Math.sin(t / 22));
  for (const px of [f.x + 8, f.x + f.l - 8]) cable(ctx, px, y + 2, '#a2a9bc');
  const { l, h } = taille('gondole');
  poser(ctx, p, 'gondole', f.x + f.l / 2, y + h, { echelleX: f.l / l });
  guirlande(ctx, f.x, y + 5, f.l, t);
}

/** Sous la fête, un filet de cirque nous renvoie en haut. */
export function dessinerFilet(ctx: Ctx, { x, l }: { x: number; l: number }, t: number): void {
  for (let y = 0; y < 76; y += 6) {
    const part = y / 76;
    ctx.fillStyle = `rgb(${12 + part * 50}, ${10 + part * 22}, ${34 + part * 40})`;
    ctx.fillRect(x, SOL - 6 + y, l, 6);
  }
  const creux = (k: number): number =>
    SOL + 38 + Math.sin((Math.PI * k) / l) * 14 + Math.sin(t / 16 + k / 40) * 1.5;
  ctx.fillStyle = '#e8c888';
  for (let k = 0; k < l; k += 3) {
    ctx.fillRect(x + k, Math.round(creux(k)), 3, 3);
    for (const d of [0, 14])
      ctx.fillRect(
        x + k,
        Math.round(creux(k) + 4 + ((d ? 28 - (k % 28) : k % 28) * 12) / 14),
        2,
        2,
      );
  }
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const)
    for (let y = 0; y < 76; y += 12) {
      ctx.fillStyle = NOIR;
      ctx.fillRect(sens > 0 ? bord - 3 : bord - 10, SOL - 5 + y, 13, 12);
      ctx.fillStyle = (y / 12) % 2 ? ROUGE : CREME;
      ctx.fillRect(sens > 0 ? bord - 1 : bord - 8, SOL - 4 + y, 9, 11);
    }
}

/** Le gros poids du jeu de force : il tremble, ses ampoules rougissent, il tombe, puis remonte. */
export function dessinerPoids(ctx: Ctx, x: number, avant: number, t: number): void {
  const alerte = avant > PRESSE.chute && avant <= PRESSE.alerte;
  const px = Math.round(x + (alerte ? (avant % 4 < 2 ? 1 : -1) : 0));
  const bas = Math.round(SOL + 2 - sousPresse(avant));
  const [l, h] = [PRESSE.l, 50];
  ctx.fillStyle = NOIR;
  ctx.fillRect(px - 7, -8, 14, bas - h + 12);
  for (let y = bas - h - 14; y > -20; y -= 14) {
    ctx.fillStyle = Math.round((bas - y) / 14) % 2 ? ROUGE : CREME;
    ctx.fillRect(px - 5, y, 10, 14);
  }
  ctx.fillStyle = NOIR;
  ctx.fillRect(px - l / 2, bas - h, l, h);
  ctx.fillStyle = '#8a2420';
  ctx.fillRect(px - l / 2 + 2, bas - h + 2, l - 4, h - 4);
  ctx.fillStyle = ROUGE;
  ctx.fillRect(px - l / 2 + 2, bas - h + 2, l - 10, h - 12);
  ctx.fillStyle = OR;
  ctx.fillRect(px - l / 2 + 2, bas - h + 2, l - 4, 4);
  ctx.fillRect(px - l / 2 + 2, bas - 7, l - 4, 5);
  // Une étoile, comme sur tous les poids de cirque.
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const [a, r] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? 6 : 15];
    ctx.lineTo(px + Math.cos(a) * r, bas - h / 2 - 1 + Math.sin(a) * r);
  }
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = alerte
      ? avant % 10 < 6
        ? '#ff5a1f'
        : '#fff0a8'
      : AMPOULES[(i + (t >> 4)) % 4]!;
    ctx.fillRect(px - l / 2 + 5 + (i * (l - 14)) / 4, bas - 6, 4, 4);
  }
}

/** Une boule à facettes au bout de son câble. */
export function dessinerFacettes(ctx: Ctx, b: { x: number; decalage: number }, t: number): void {
  const { x, y } = boule(b, t);
  const { r, haut } = BALANCIER;
  ctx.fillStyle = NOIR;
  ctx.fillRect(b.x - 12, 0, 24, haut);
  ctx.fillStyle = OR;
  ctx.fillRect(b.x - 9, haut - 8, 18, 5);
  const n = Math.round(Math.hypot(x - b.x, y - haut) / 4);
  for (const [couleur, d] of [
    [NOIR, 3],
    ['#c9cfdd', 1],
  ] as const) {
    ctx.fillStyle = couleur;
    for (let i = 0; i < n; i++)
      ctx.fillRect(
        Math.round(b.x + ((x - b.x) * i) / n) - d,
        Math.round(haut + ((y - haut) * i) / n) - d,
        d * 2,
        d * 2 + 2,
      );
  }
  rond(ctx, x, y, [
    [NOIR, r + 2],
    ['#5a78a8', r],
  ]);
  for (let dy = -r + 2; dy < r - 3; dy += 7)
    for (let dx = -r + 2; dx < r - 3; dx += 7) {
      if (Math.hypot(dx + 3, dy + 3) > r - 3) continue;
      const i = Math.abs(Math.floor((dx * 3 + dy * 5) / 7) + (t >> 3)) % 7;
      ctx.fillStyle = ['#8ab0dc', '#c9e4ff', '#6a8cc0', '#ffffff', '#8ab0dc', '#ffd98a', '#a8ecff'][
        i
      ]!;
      ctx.fillRect(Math.round(x + dx), Math.round(y + dy), 6, 6);
    }
}

/** Un trampoline : sa toile se creuse, puis tremble. */
export function dessinerTrampoline(ctx: Ctx, p: Planches, x: number, saut: number): void {
  const e = saut < 7 ? 0.62 : 1 + Math.sin(saut / 2.4) * 0.18 * Math.max(0, 1 - saut / 30);
  poser(ctx, p, 'trampoline', x, SOL + 3, { echelleY: e, echelleX: saut < 7 ? 1.1 : 1 });
}

/** Les rails du grand huit, sauf au-dessus du vide. */
export function dessinerRails(ctx: Ctx, n: Niveau, cam: number, l: number): void {
  const { de, a } = n.monture!;
  const debut = Math.max(de - 60, Math.floor(cam / 22) * 22);
  for (let x = debut; x < Math.min(a + 60, cam + l); x += 22) {
    if (n.boue.some((b) => x + 22 > b.x && x < b.x + b.l)) continue;
    ctx.fillStyle = NOIR;
    ctx.fillRect(x, SOL - 6, 22, 8);
    ctx.fillStyle = '#ff9a3e';
    ctx.fillRect(x, SOL - 5, 22, 3);
    ctx.fillStyle = '#8a4a24';
    ctx.fillRect(x + 7, SOL - 2, 8, 8);
  }
}

/** Le wagonnet : il attend en gare, puis se cabre et plonge avec le héros. */
export function dessinerWagonnet(
  ctx: Ctx,
  p: Planches,
  { de, a }: NonNullable<Niveau['monture']>,
  j: Joueur,
  t: number,
): void {
  if (!j.selle || j.ko) {
    poser(ctx, p, 'nacelle-rail-a', (j.x >= a ? a : j.x > de ? j.x - 30 : de) + 6, SOL + 3);
    return;
  }
  if (j.invincible > 14 && t % 6 < 2) return;
  const nom = j.auSol
    ? t % 10 < 5
      ? 'nacelle-rail-a'
      : 'nacelle-rail-b'
    : j.vy < -1
      ? 'nacelle-rail-monte'
      : j.vy > 1
        ? 'nacelle-rail-descend'
        : 'nacelle-rail-a';
  poser(ctx, p, nom, j.x + 4, j.y + 4 - (j.auSol && t % 10 < 5 ? 1 : 0));
}

// --- Les légumes --------------------------------------------------------------------------------

/** Quand la Grande Roue Pâtisson charge, elle roule pour de bon. */
export function dessinerRoulade(ctx: Ctx, p: Planches, e: Ennemi, visee: boolean): boolean {
  if (e.type !== 'patisson' || e.etat !== 'charge') return false;
  const r = taille('patisson-roule').h / 2;
  const angle = visee ? Math.sin(e.t * 0.7) * 0.12 : e.x / r;
  const teinte = e.touche > 3 ? 'pale' : 'normal';
  const [dx, dy] = [-Math.sin(angle) * r, Math.cos(angle) * r];
  poser(ctx, p, 'patisson-roule', e.x + dx, e.y + 4 - r + dy, { angle, teinte });
  return true;
}

/** La cible de la fusée : une croix au sol, et un cercle qui se referme. */
export function dessinerCible(ctx: Ctx, e: Ennemi, t: number): void {
  const c = chuteFusee(e);
  if (!c) return;
  const r = 14 + c.avant * 0.8;
  ctx.fillStyle = t % 8 < 4 ? '#ff5a1f' : OR;
  for (let i = 0; i < 14; i++) {
    const a = (i * Math.PI) / 7 + t / 20;
    ctx.fillRect(
      Math.round(c.x + Math.cos(a) * r) - 2,
      Math.round(SOL - 2 + (Math.sin(a) * r) / 5),
      4,
      3,
    );
  }
  ctx.fillRect(Math.round(c.x) - 1, SOL - 10, 3, 9);
}

// --- Les tirs -----------------------------------------------------------------------------------

/** Du popcorn jaillit du sol : ça crépite sur son repère, puis ça monte. */
function popcorn(ctx: Ctx, t: Tir, temps: number): void {
  const pret = t.reste > GEYSER.duree;
  const h = pret
    ? 20
    : Math.round(GEYSER.h * Math.min(1, (GEYSER.duree - t.reste) / 5 + 0.15, t.reste / 6));
  if (!pret) {
    ctx.fillStyle = '#c87a1e';
    ctx.fillRect(Math.round(t.x) - 12, SOL - h, 24, h);
    ctx.fillStyle = OR;
    ctx.fillRect(Math.round(t.x) - 9, SOL - h, 18, h);
  }
  const n = pret ? 8 : Math.round(h / 4);
  for (let i = 0; i < n; i++) {
    const y = (temps * (pret ? 1.3 : 5) + i * 23) % h;
    const x = Math.round(t.x - 13 + ((i * 11) % 24));
    ctx.fillStyle = '#e0a838';
    ctx.fillRect(x - 1, Math.round(SOL - 5 - y), 8, 7);
    ctx.fillStyle = CREME;
    ctx.fillRect(x, Math.round(SOL - 5 - y), 6, 5);
  }
}

/** Un cerceau en feu : vert et fléché quand il faut sauter dedans. */
function cerceau(ctx: Ctx, t: Tir, temps: number, devant: boolean): void {
  const { r } = CERCEAU;
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    // Il est vu de trois quarts : une moitié passe derrière le héros.
    if (Math.sin(a + Math.PI / 2) > 0 !== devant) continue;
    const [x, y] = [t.x + Math.cos(a) * r * 0.45, t.y + Math.sin(a) * r];
    const flamme = 5 + Math.abs(Math.sin(i * 2.3 + temps * 0.35)) * 6;
    ctx.fillStyle = '#ff6a1e';
    ctx.fillRect(Math.round(x) - 4, Math.round(y - flamme), 8, Math.round(flamme) + 4);
    ctx.fillStyle = OR;
    ctx.fillRect(Math.round(x) - 2, Math.round(y - flamme / 2), 4, Math.round(flamme / 2) + 3);
  }
  if (!devant || !t.gros) return;
  // Une flèche : par ici, on saute dedans.
  const y = Math.round(t.y - 4 + Math.sin(temps / 5) * 3);
  for (let k = 0; k < 9; k++) {
    ctx.fillStyle = '#c8ffb0';
    ctx.fillRect(Math.round(t.x) - k, y + k, k * 2 + 1, 1);
  }
}

const BRUME = { l: 96, h: 96 };
let brume: HTMLCanvasElement | null = null;
/** Notre double : le même héros, tout en brume bleue. Il scintille avant de se mettre en route. */
function double(ctx: Ctx, p: Planches, t: Tir, temps: number, heros: string): void {
  const attend = t.attend !== undefined;
  const pas = temps % 20 < 10 ? 'course1' : 'course3';
  const pose = attend ? 'repos' : t.y < SOL - 3 ? 'saut' : pas;
  const { l, h } = BRUME;
  brume ??= Object.assign(document.createElement('canvas'), { width: l, height: h });
  const c = brume.getContext('2d')!;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, l, h);
  poser(c, p, `${heros}-${pose}` as NomSprite, l / 2, h - 8, { retourne: t.vx < 0 });
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(60, 190, 255, 0.62)';
  c.fillRect(0, 0, l, h);
  const [x, y] = [Math.round(t.x - l / 2), Math.round(t.y + 3 - h + 8)];
  ctx.globalAlpha = attend ? 0.4 + Math.sin(temps / 4) * 0.2 : 0.9;
  ctx.drawImage(brume, x, y);
  ctx.globalAlpha = 1;
  for (let i = 0; i < 6; i++) {
    const h = (temps * 0.8 + i * 13) % 62;
    ctx.fillStyle = `rgba(124, 240, 255, ${1 - h / 62})`;
    ctx.fillRect(Math.round(t.x + Math.sin(i * 5 + temps / 14) * 19), Math.round(t.y - h), 3, 3);
  }
}

function chauveSouris(ctx: Ctx, t: Tir, temps: number): void {
  const [x, y] = [Math.round(t.x), Math.round(t.y)];
  const aile = temps % 10 < 5 ? -6 : 4;
  for (const [couleur, d] of [
    ['#e8c8ff', 1],
    ['#3a1a4e', 0],
  ] as const) {
    ctx.fillStyle = couleur;
    ctx.fillRect(x - 5 - d, y - 5 - d, 10 + d * 2, 10 + d * 2);
    for (const s of [-1, 1]) {
      ctx.fillRect(x + s * 9 - 5 - d, y - 3 + aile / 2 - d, 10 + d * 2, 5 + d * 2);
      ctx.fillRect(x + s * 16 - 4 - d, y - 3 + aile - d, 8 + d * 2, 4 + d * 2);
      ctx.fillRect(x + s * 3 - 1 - d, y - 9 - d, 3 + d * 2, 5);
    }
  }
  ctx.fillStyle = '#ffb02e';
  ctx.fillRect(x - 3, y - 2, 2, 3);
  ctx.fillRect(x + 2, y - 2, 2, 3);
}

/** Un halo net, pour ce qu'il faut regarder en premier. */
function halo(ctx: Ctx, x: number, y: number, r: number, couleur: string, temps: number): void {
  ctx.fillStyle = couleur;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + temps / 18;
    ctx.fillRect(Math.round(x + Math.cos(a) * r) - 2, Math.round(y + Math.sin(a) * r) - 2, 4, 4);
  }
}

/** Les tirs de la fête ; faux si ce n'en est pas un. */
export function dessinerTirFete(
  ctx: Ctx,
  p: Planches,
  t: Tir,
  temps: number,
  { fete, heros, boss }: { fete: boolean; heros: string; boss: Ennemi | undefined },
): boolean {
  const vers = Math.atan2(t.vy, t.vx);
  if (t.type === 'petard') poser(ctx, p, 'petard', t.x, t.y - 4, { angle: t.reste * 0.05 });
  else if (t.type === 'jongle') {
    const e = t.gros ? 1.3 : 1.05;
    halo(ctx, t.x, t.y - 3, t.gros ? 21 : 17, t.gros ? '#7cf0ff' : '#ff9a3e', temps);
    poser(ctx, p, 'petard', t.x, t.y - 3, { angle: t.reste * 0.08, echelleX: e, echelleY: e });
  } else if (t.type === 'tarte') poser(ctx, p, 'tarte-creme', t.x, t.y - 3, { angle: vers / 5 });
  else if (t.type === 'noyau') poser(ctx, p, 'noyau', t.x, t.y - 5, { angle: t.reste * 0.12 });
  else if (t.type === 'auto') {
    if (temps % 6 < 3) {
      ctx.fillStyle = OR;
      ctx.fillRect(Math.round(t.x - Math.sign(t.vx) * 26), SOL - 4 - (temps % 5), 4, 3);
    }
    poser(ctx, p, 'auto-vide', t.x, SOL + 2 - (temps % 8 < 4 ? 1 : 0), { retourne: t.vx < 0 });
  } else if (t.type === 'haltere')
    poser(ctx, p, 'haltere', t.x, t.y - 6, { angle: Math.sin(t.reste / 9) * 0.5 });
  else if (t.type === 'flamme-bleue') {
    for (let k = 1; k < 4; k++) {
      ctx.fillStyle = `rgba(124, 240, 255, ${0.7 - k * 0.18})`;
      ctx.fillRect(Math.round(t.x - t.vx * k * 6) - 3, Math.round(t.y - t.vy * k * 6) - 3, 6, 6);
    }
    poser(ctx, p, 'flamme-bleue', t.x, t.y, { angle: vers });
  } else if (t.type === 'nuee') chauveSouris(ctx, t, temps);
  else if (t.type === 'nacelle') {
    // Elles se détachent de la roue ; sous la piste, on ne les voit plus tourner.
    if (t.y > SOL - 2 || t.large! < 44) return true;
    if (boss) {
      ctx.fillStyle = t.gros ? 'rgba(255, 170, 60, 0.7)' : 'rgba(255, 240, 200, 0.28)';
      for (let d = 60; d < t.large! - 16; d += 14)
        ctx.fillRect(
          Math.round(boss.x + Math.cos(t.phase!) * d) - 1,
          Math.round(boss.y - 64 + Math.sin(t.phase!) * d) - 1,
          4,
          4,
        );
    }
    if (t.gros) halo(ctx, t.x, t.y, 21, temps % 8 < 4 ? '#ff8a24' : OR, temps);
    poser(ctx, p, 'gondole', t.x, t.y + 17, { echelleX: 0.56, echelleY: 0.56 });
  } else if (t.type === 'homme') {
    const haut = Math.abs(t.vy) < 2.2;
    if (haut) poser(ctx, p, 'homme-vole', t.x, t.y, { retourne: t.vx < 0 });
    else poser(ctx, p, 'homme-boule', t.x, t.y, { angle: vers });
  } else if (t.type === 'carte')
    poser(ctx, p, 'carte-tarot', t.x, t.y, { angle: t.reste * 0.22, echelleX: 1.1, echelleY: 1.1 });
  else if (t.type === 'colombe')
    poser(ctx, p, 'colombe', t.x, t.y + Math.sin(temps / 4) * 2, {
      retourne: t.vx < 0,
      echelleY: temps % 12 < 6 ? 1.1 : 0.8,
      echelleX: 1.1,
    });
  else if (t.type === 'cerceau') {
    cerceau(ctx, t, temps, false);
    cerceau(ctx, t, temps, true);
  } else if (t.type === 'double') double(ctx, p, t, temps, heros);
  else if (t.type === 'geyser' && fete) popcorn(ctx, t, temps);
  else return false;
  return true;
}

/** Sous l'haltère qui vient de tomber, le sol se fend : la secousse va partir. */
export function dessinerSecousse(ctx: Ctx, t: Tir, temps: number): void {
  ctx.fillStyle = temps % 6 < 3 ? '#ff5a1f' : OR;
  for (let i = 0; i < 4; i++)
    ctx.fillRect(Math.round(t.x - 12 + i * 7), SOL - 3 - ((temps + i * 3) % 7), 4, 4);
}
