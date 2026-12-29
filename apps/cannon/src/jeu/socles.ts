import {
  BLOC,
  BORD,
  courseDe,
  enFalaise,
  FALAISE,
  LARGEUR,
  murDe,
  ROUES,
  SOL,
  surRoues,
  type Camp,
  type Partie,
} from '../regles';
import { memoire } from './chateau';

const NOIR = '#34201e';
const BOIS = ['#e0a868', '#c98a4b', '#8f5a2e'] as const;
const RAYON = 11;
const POSES = 16;

type Boite = (couleur: string, x: number, y: number, l: number, h: number) => void;
const boite =
  (ctx: CanvasRenderingContext2D): Boite =>
  (couleur, x, y, l, h) => {
    ctx.fillStyle = couleur;
    ctx.fillRect(x, y, l, h);
  };

/** Le bord gauche et le bord droit d'un château sur roues. */
export function bordsDuChariot(p: Partie, camp: Camp): [number, number] {
  const a = BORD + p.roule[camp];
  const b = a + p.niveau.bases[camp].colonnes * BLOC;
  return camp === 0 ? [a, b] : [LARGEUR - b, LARGEUR - a];
}

const roues = memoire<HTMLCanvasElement>();
/** Une grande roue à rayons, en vrais pixels. Huit rayons : un huitième de tour suffit. */
function roue(pose: number): HTMLCanvasElement {
  return roues(String(pose), () => {
    const c = document.createElement('canvas');
    c.width = c.height = RAYON * 2;
    const trait = boite(c.getContext('2d')!);
    const angle = (pose / POSES) * (Math.PI / 4);
    for (let y = 0; y < RAYON * 2; y++)
      for (let x = 0; x < RAYON * 2; x++) {
        const [dx, dy] = [x - RAYON + 0.5, y - RAYON + 0.5];
        const d = Math.hypot(dx, dy);
        if (d > RAYON) continue;
        // L'écart, en pixels, au rayon de bois le plus proche.
        const part = (Math.atan2(dy, dx) - angle + Math.PI * 4) % (Math.PI / 4);
        const ecart = Math.sin(Math.min(part, Math.PI / 4 - part)) * d;
        const couleur =
          d > RAYON - 1.2
            ? NOIR
            : d > RAYON - 3.6
              ? dy < -3
                ? BOIS[0]
                : BOIS[1]
              : d > RAYON - 4.6
                ? NOIR
                : d < 2.3
                  ? '#ffd23f'
                  : d < 3.4
                    ? NOIR
                    : ecart < 0.8
                      ? BOIS[0]
                      : null;
        if (couleur) trait(couleur, x, y, 1, 1);
      }
    return c;
  });
}

/** Le plancher du chariot et ses roues, sous le château. */
export function dessinerChariot(ctx: CanvasRenderingContext2D, p: Partie, camp: Camp): void {
  if (!surRoues(p.niveau)) return;
  const trait = boite(ctx);
  const [a, b] = bordsDuChariot(p, camp);
  const y = SOL - ROUES.haut;
  trait('rgba(40,24,30,.28)', a - 2, SOL - 1, b - a + 4, 3);
  trait(NOIR, a - 4, y, b - a + 8, 9);
  trait(BOIS[1], a - 3, y + 1, b - a + 6, 7);
  trait(BOIS[0], a - 3, y + 1, b - a + 6, 2);
  trait(BOIS[2], a - 3, y + 6, b - a + 6, 2);
  for (let x = a + 10; x < b - 4; x += 14) trait(NOIR, x, y + 4, 2, 2);
  const tour = (camp === 0 ? 1 : -1) * p.roule[camp];
  const pose = Math.floor((tour / RAYON / (Math.PI / 4)) * POSES);
  const image = roue(((pose % POSES) + POSES) % POSES);
  const centres = [a + 9, b - 9];
  if (b - a > 80) centres.push(Math.round((a + b) / 2));
  for (const x of centres) ctx.drawImage(image, x - RAYON, SOL + 1 - RAYON * 2);
}

/** Les deux flèches au sol : de quel côté mon chariot peut encore rouler. */
export function dessinerFleches(
  ctx: CanvasRenderingContext2D,
  p: Partie,
  camp: Camp,
  t: number,
): void {
  const trait = boite(ctx);
  const [min, max] = courseDe(p.niveau, camp);
  const [a, b] = bordsDuChariot(p, camp);
  const bouge = Math.round(Math.abs(Math.sin(t * 3)) * 2);
  for (const s of [-1, 1] as const) {
    const avance = (s === 1) === (camp === 0);
    if (avance ? p.roule[camp] >= max : p.roule[camp] <= min) continue;
    // Devant le ventilateur, pas derrière.
    const loin = avance && p.atouts[camp].ventilateur ? 20 : 0;
    const x = (s === 1 ? b + 8 + loin : a - 8 - loin) + s * bouge;
    const y = SOL - 9;
    const pixel = (c: string, k: number, dy: number, l: number, h: number): void =>
      trait(c, s === 1 ? x + k : x - k - l, y + dy, l, h);
    for (let k = 0; k < 7; k++) pixel(NOIR, k + 4, k - 7, 3, 15 - k * 2);
    pixel(NOIR, -3, -3, 8, 7);
    for (let k = 0; k < 5; k++) pixel('#ffffff', k + 5, k - 5, 1, 11 - k * 2);
    pixel('#ffffff', -2, -2, 7, 5);
  }
}

/** Le mur de planches cloué à la falaise, ses ferrures, ses étais et ses cordes. */
export function dessinerPlanches(ctx: CanvasRenderingContext2D, p: Partie, camp: Camp): void {
  if (!enFalaise(p.niveau)) return;
  const { colonnes, hauteur } = p.niveau.bases[camp];
  const bas = FALAISE.bas;
  const haut = bas - colonnes * BLOC;
  ctx.save();
  // Dans ce repère, x s'éloigne toujours de la roche.
  ctx.translate(murDe(p.niveau, camp), 0);
  if (camp === 0) ctx.scale(-1, 1);
  const trait = boite(ctx);
  const poutre = (x0: number, y0: number, x1: number, y1: number, gros: number): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (const [couleur, bord] of [
      [NOIR, 1],
      [BOIS[1], 0],
    ] as const)
      for (let i = 0; i <= n; i++)
        trait(
          couleur,
          Math.round(x0 + ((x1 - x0) * i) / n) - bord,
          Math.round(y0 + ((y1 - y0) * i) / n) - bord,
          gros + bord * 2,
          gros + bord * 2,
        );
  };
  const corde = (x0: number, y0: number, x1: number, y1: number): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    // Le trait sombre d'abord, le chanvre par-dessus.
    for (const dessus of [false, true])
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const x = Math.round(x0 + (x1 - x0) * u);
        const y = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * 4);
        if (dessus) trait(i % 4 < 2 ? '#f0d9a0' : '#c9a25e', x, y, 2, 2);
        else trait(NOIR, x - 1, y - 1, 4, 4);
      }
  };
  const loin = (hauteur + 1) * BLOC;
  poutre(-6, bas + 44, Math.round(loin * 0.72), bas + 4, 4);
  poutre(-6, bas + 26, Math.round(loin * 0.36), bas + 4, 4);
  // La planche du dessous, où s'appuie la tour.
  trait(NOIR, -6, bas, loin + 6, 7);
  trait(BOIS[1], -6, bas + 1, loin + 5, 5);
  trait(BOIS[0], -6, bas + 1, loin + 5, 1);
  // La corde tient le bloc le plus loin de la rangée du haut, tant qu'il est là.
  const bouts = p.blocs
    .filter((b) => b.camp === camp && Math.abs(b.y - haut) < 2)
    .map((b) => Math.abs(b.x + BLOC / 2 - murDe(p.niveau, camp)));
  if (bouts.length) corde(-14, haut - 26, Math.round(Math.max(...bouts)), haut + 1);
  trait(NOIR, -9, haut - 7, 10, bas - haut + 14);
  for (let y = haut - 6; y < bas + 6; y += 9) {
    const h = Math.min(8, bas + 6 - y);
    trait(BOIS[1], -8, y, 8, h);
    trait(BOIS[0], -8, y, 8, 2);
    trait(BOIS[2], -8, y + h - 1, 8, 1);
  }
  for (let y = haut + 2; y < bas; y += 28) {
    trait(NOIR, -17, y, 15, 7);
    trait('#8a8d9c', -16, y + 1, 13, 5);
    trait('#c3c7d6', -16, y + 1, 13, 1);
    trait(NOIR, -13, y + 3, 2, 2);
    trait(NOIR, -6, y + 3, 2, 2);
  }
  ctx.restore();
}
