import { HAUTEUR_VUE, MEDUSE, SOL, SOUFFLE, TENTACULE, type Ennemi, type Tir } from '../regles';
import type { Planches } from './sprites';
import { poser } from './sprites';

/** Une bulle : un rond clair, creux, avec son reflet. */
export function dessinerBulle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha = 0.8,
): void {
  const [cx, cy, d] = [Math.round(x), Math.round(y), Math.max(1, Math.round(r))];
  ctx.fillStyle = `rgba(190, 240, 255, ${alpha})`;
  if (d < 2) {
    ctx.fillRect(cx, cy, 2, 2);
    return;
  }
  const demi = Math.max(1, Math.round(d * 0.5));
  ctx.fillRect(cx - demi, cy - d, demi * 2, 1);
  ctx.fillRect(cx - demi, cy + d - 1, demi * 2, 1);
  ctx.fillRect(cx - d, cy - demi, 1, demi * 2);
  ctx.fillRect(cx + d - 1, cy - demi, 1, demi * 2);
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.fillRect(cx - demi, cy - demi, d > 3 ? 2 : 1, d > 3 ? 2 : 1);
}

/** Les rayons du soleil qui descendent dans l'eau et se balancent. */
export function dessinerRayons(
  ctx: CanvasRenderingContext2D,
  l: number,
  cam: number,
  t: number,
  force: number,
): void {
  if (force <= 0) return;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const large = 26 + ((i * 17) % 40);
    const tour = l + 340;
    const x = ((((i * 197 - cam * 0.16) % tour) + tour) % tour) - 100;
    const penche = 70 + Math.sin(t / 130 + i) * 16;
    ctx.fillStyle = `rgba(120, 220, 235, ${force * (0.5 + 0.5 * Math.sin(t / 70 + i * 2))})`;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.lineTo(x + large, -4);
    ctx.lineTo(x + large * 1.7 - penche, SOL);
    ctx.lineTo(x - penche, SOL);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

export const ECART_BULLES = 17;
/**
 * Une faille : le sable s'arrête, et du noir monte un rideau de bulles qui nous rendra. `premiere` :
 * le numéro de sa première bulle à l'écran, pour que chacune reste à sa place quand on avance.
 */
export function dessinerFaille(
  ctx: CanvasRenderingContext2D,
  { x, l, premiere }: { x: number; l: number; premiere: number },
  t: number,
): void {
  // Au-dessus de la ligne du sol : le sable dessiné dessous ne doit pas dépasser.
  const haut = SOL - 17;
  for (const [i, couleur] of ['#0f4a60', '#0b3a52', '#082a40', '#051a2c'].entries()) {
    ctx.fillStyle = couleur;
    ctx.fillRect(x, haut + i * 14, l, HAUTEUR_VUE);
  }
  for (let n = 0; n * ECART_BULLES < l - 16; n++) {
    const i = premiere + n;
    const h = (t * (0.7 + (i % 3) * 0.35) + i * 41) % 84;
    const px = x + 10 + n * ECART_BULLES + Math.sin(t / 15 + i) * 3;
    dessinerBulle(ctx, px, SOL + 58 - h, 1 + (i % 4), 0.75 * (1 - h / 110));
  }
  // La roche des deux bords, en marches, soulignée de corail clair : on voit de loin où sauter.
  for (const [bord, sens] of [
    [x, 1],
    [x + l, -1],
  ] as const)
    for (let k = 0; k < 6; k++) {
      const large = [13, 9, 11, 6, 8, 4][k]!;
      const y = haut + k * 11;
      const px = sens > 0 ? bord - 4 : bord + 4 - large;
      ctx.fillStyle = '#0a1c2c';
      ctx.fillRect(sens > 0 ? px : px - 2, y, large + 2, 12);
      ctx.fillStyle = k % 2 ? '#2c5a6a' : '#376c78';
      ctx.fillRect(px, y, large, 11);
      ctx.fillStyle = k === 0 ? '#ff9a6a' : '#5c98a0';
      ctx.fillRect(px, y, large, k === 0 ? 3 : 2);
    }
}

/** Une source : une colonne de bulles qui porte le nageur. */
export function dessinerSource(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  t: number,
): void {
  for (let i = 0; i < 16; i++) {
    const monte = (t * (2 + (i % 3) * 0.6) + i * 31) % SOUFFLE.h;
    const px = x - 18 + ((i * 13) % 37) + Math.sin((t + i * 30) / 12) * 3;
    dessinerBulle(ctx, px, SOL - 26 - monte, 1 + (i % 5), 0.85 * (1 - monte / SOUFFLE.h));
  }
  poser(ctx, p, 'source-bulles', x, SOL + 5);
}

const FEUILLE = { noir: '#12240e', vert: '#5fae3c', clair: '#a8dc6a', ventouse: '#f0f6d0' };

/** Une tige de fenouil qui jaillit du sable et se tortille. `reste` : comme pour un geyser. */
export function dessinerTentacule(
  ctx: CanvasRenderingContext2D,
  x: number,
  reste: number,
  t: number,
): void {
  const { duree, alerte, h, l } = TENTACULE;
  if (reste > duree) {
    // Le sable bouillonne, de plus en plus haut.
    const part = 1 - (reste - duree) / alerte;
    for (let i = 0; i < 7; i++) {
      const monte = (t * 1.4 + i * 13) % (12 + part * 26);
      dessinerBulle(ctx, x - 14 + i * 5, SOL - 4 - monte, 1 + (i % 3));
    }
    ctx.fillStyle = '#d8c08a';
    const bosse = Math.round(3 + part * 7);
    ctx.fillRect(Math.round(x - 14), SOL - 3, 28, 4);
    ctx.fillRect(Math.round(x - 8), SOL - bosse, 16, bosse);
    return;
  }
  const pousse = Math.min(1, (duree - reste) / 5 + 0.2, reste / 7);
  const haut = h * pousse;
  for (const passe of [0, 1, 2] as const)
    for (let i = 0; i < haut; i += 4) {
      const part = i / haut;
      const r = Math.round((l / 2 + 2) * (1 - part * 0.75));
      const px = Math.round(x + Math.sin(i / 17 + t / 6) * 9 * part);
      const y = Math.round(SOL + 2 - i);
      if (passe === 0) {
        ctx.fillStyle = FEUILLE.noir;
        ctx.fillRect(px - r - 2, y - 6, r * 2 + 4, 8);
      } else if (passe === 1) {
        ctx.fillStyle = FEUILLE.vert;
        ctx.fillRect(px - r, y - 4, r * 2, 5);
        ctx.fillStyle = FEUILLE.clair;
        ctx.fillRect(px - r, y - 4, Math.max(1, r - 2), 5);
      } else if (i % 16 === 8 && r > 4) {
        ctx.fillStyle = FEUILLE.ventouse;
        ctx.fillRect(px + r - 6, y - 4, 5, 5);
      }
    }
  // Le plumet de fenouil, tout au bout.
  const bout = Math.round(x + Math.sin(haut / 17 + t / 6) * 9);
  for (let k = -3; k <= 3; k++) {
    ctx.fillStyle = k % 2 ? FEUILLE.clair : FEUILLE.vert;
    ctx.fillRect(bout + k * 3 - 1, Math.round(SOL - haut - 9 + Math.abs(k) * 2), 2, 9);
  }
}

/** La décharge d'une méduse : le rond montre jusqu'où, puis les éclairs partent. */
export function dessinerDecharge(ctx: CanvasRenderingContext2D, e: Ennemi): void {
  if (e.etat !== 'elan' && e.etat !== 'frappe') return;
  const [x, y, r] = [e.x, e.y - MEDUSE.coeur, MEDUSE.rayon];
  if (e.etat === 'elan') {
    const plein = e.t / MEDUSE.elan;
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + e.t / 40;
      ctx.fillStyle = i / 28 < plein ? '#fff3a0' : 'rgba(255, 223, 94, 0.6)';
      ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, 3, 3);
    }
    return;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (e.t >> 2);
    for (let d = 14; d < r; d += 5) {
      const zig = Math.sin(d * 1.7 + i * 3 + e.t) * 5;
      const [px, py] = [x + Math.cos(a) * d - Math.sin(a) * zig, y + Math.sin(a) * d + zig];
      ctx.fillStyle = d % 10 < 5 ? '#ffffff' : '#ffe45e';
      ctx.fillRect(Math.round(px) - 2, Math.round(py) - 2, 4, 4);
    }
  }
}

/** Le tourbillon qui file dans la gueule du kraken. */
export function dessinerTourbillon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: number,
): void {
  for (let i = 0; i < 26; i++) {
    const part = 1 - ((t * 2.2 + i * 17) % 100) / 100;
    const a = i * 2.4 + t / 14;
    const px = x - part * 330;
    dessinerBulle(ctx, px, y + Math.sin(a) * 74 * part, 1 + (i % 4), 0.9 - part * 0.5);
  }
}

/** Les tirs de la mer ; rend faux si ce n'en est pas un. */
export function dessinerTirMer(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  t: Tir,
  temps: number,
): boolean {
  const angle = Math.atan2(t.vy, t.vx);
  if (t.type === 'harpon') {
    for (let k = 1; k < 5; k++)
      dessinerBulle(ctx, t.x - t.vx * k * 2.4, t.y - t.vy * k * 2.4, 1 + (k % 2), 0.6);
    poser(ctx, p, 'harpon', t.x, t.y, { angle, teinte: t.ami ? 'blanc' : 'normal' });
  } else if (t.type === 'torpille') {
    for (let k = 1; k < 6; k++)
      dessinerBulle(
        ctx,
        t.x - t.vx * k * 6,
        t.y - t.vy * k * 6 + Math.sin(temps + k) * 2,
        1 + (k % 3),
      );
    poser(ctx, p, 'torpille', t.x, t.y, { angle });
  } else if (t.type === 'piquant') {
    for (const [couleur, e] of [
      ['#3a1230', 3],
      ['#ff8ac0', 2],
      ['#fff6dc', 1],
    ] as const) {
      ctx.fillStyle = couleur;
      for (let k = -3; k <= 3; k++) {
        const demi = Math.max(1, e - (k > 1 ? 1 : 0));
        const [px, py] = [t.x + Math.cos(angle) * k * 3, t.y + Math.sin(angle) * k * 3];
        ctx.fillRect(Math.round(px) - demi, Math.round(py) - demi, demi * 2, demi * 2);
      }
    }
  } else if (t.type === 'encre' || t.type === 'grenade' || t.type === 'perle') {
    if (t.type === 'grenade') {
      dessinerBulle(ctx, t.x + 3, t.y - 16 - (temps % 12), 2);
      poser(ctx, p, 'boule-pics', t.x, t.y, {
        angle: t.reste * 0.05,
        echelleX: 0.7,
        echelleY: 0.7,
      });
      return true;
    }
    const [noir, corps, clair] =
      t.type === 'encre' ? ['#160c2a', '#5a3a9a', '#a88ae8'] : ['#4a3a5a', '#f4e6f0', '#ffffff'];
    const r = t.type === 'encre' ? 9 + Math.round(Math.sin(temps / 3)) : 9;
    for (const [couleur, d, dx] of [
      [noir, r + 1, 0],
      [corps, r, 0],
      [clair, Math.round(r * 0.35), -3],
    ] as const) {
      ctx.fillStyle = couleur;
      for (let i = -d; i <= d; i++) {
        const demi = Math.round(Math.sqrt(d * d - i * i));
        ctx.fillRect(Math.round(t.x + dx) - demi, Math.round(t.y + dx) + i, demi * 2, 1);
      }
    }
    if (t.type === 'encre')
      for (let k = 1; k < 4; k++) {
        ctx.fillStyle = noir;
        ctx.fillRect(Math.round(t.x - t.vx * k * 4), Math.round(t.y - t.vy * k * 4), 6 - k, 6 - k);
      }
  } else return false;
  return true;
}

/** La cage du bout du niveau ; gagné, elle s'ouvre et le cochon d'Inde saute de joie. */
export function dessinerCage(
  ctx: CanvasRenderingContext2D,
  p: Planches,
  x: number,
  ouverte: boolean,
  t: number,
): void {
  if (!ouverte) {
    // De temps en temps, il secoue ses barreaux.
    poser(ctx, p, 'cage', x + (t % 150 < 24 ? (t % 6 < 3 ? 1 : -1) : 0), SOL + 4);
    return;
  }
  poser(ctx, p, 'cage-ouverte', x, SOL + 4);
  poser(ctx, p, 'cochon-libre', x - 44, SOL + 4 - Math.abs(Math.sin(t / 9)) * 20);
}
