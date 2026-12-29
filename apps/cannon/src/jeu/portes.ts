import { DEMI_PORTE, type Multiple, type Porte } from '../regles';

const RIDEAU: Record<Multiple, readonly [string, string]> = {
  2: ['120,240,140', '225,255,225'],
  5: ['110,190,255', '225,244,255'],
  10: ['255,214,90', '255,250,214'],
};
/** Les chiffres, en vrais pixels. */
const SIGNES: Record<string, readonly string[]> = {
  x: ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  '0': ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
  '1': ['.##.', '###.', '.##.', '.##.', '.##.', '.##.', '####'],
  '2': ['.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'],
  '5': ['#####', '##...', '####.', '...##', '...##', '##.##', '.###.'],
};
/** « x5 », blanc cerné de brun, le chiffre en grand. `miroir` : l'écran est retourné, pas les chiffres. */
export function ecrireMultiple(
  ctx: CanvasRenderingContext2D,
  n: Multiple,
  x: number,
  y: number,
  miroir: boolean,
): void {
  const pixels: { a: number; b: number; cote: number }[] = [];
  let a = 0;
  for (const c of `x${n}`) {
    const cote = c === 'x' ? 1 : 2;
    const signe = SIGNES[c]!;
    signe.forEach((ligne, j) =>
      [...ligne].forEach((point, i) => {
        if (point === '#') pixels.push({ a: a + i * cote, b: j * cote - 7 * (cote - 1), cote });
      }),
    );
    a += signe[0]!.length * cote + 1;
  }
  const milieu = Math.round((a - 1) / 2);
  for (const bord of [1, 0]) {
    ctx.fillStyle = bord ? '#34201e' : '#ffffff';
    for (const { a: i, b: j, cote } of pixels) {
      const de = miroir ? milieu - i - cote : i - milieu;
      ctx.fillRect(x + de - bord, y + j - bord, cote + bord * 2, cote + bord * 2);
    }
  }
}

/** Une porte et son rideau de lumière ; fermée, il s'éteint. `eclat` : un tir vient de passer. */
export function dessinerPorte(
  ctx: CanvasRenderingContext2D,
  cadre: HTMLImageElement,
  p: Porte,
  o: { ouverte: boolean; t: number; eclat: number; miroir: boolean },
): void {
  const demi = DEMI_PORTE[p.multiple];
  const flotte = o.eclat > 0 ? 0 : Math.round(Math.sin(o.t * 1.7 + p.x));
  const haut = Math.round(p.y - p.haut / 2) + flotte;
  const [teinte, clair] = RIDEAU[p.multiple];
  if (o.ouverte) {
    ctx.fillStyle = `rgba(${teinte},${0.45 + o.eclat * 0.45})`;
    ctx.fillRect(p.x - demi, haut, demi * 2, p.haut);
    for (let k = 0; k < demi; k++) {
      // Des fils de lumière qui descendent, chacun à son pas.
      const long = 6 + ((k * 7) % 9);
      const y = (o.t * (14 + ((k * 5) % 11)) + k * 13) % (p.haut + long);
      const de = Math.max(0, y - long);
      ctx.fillStyle = `rgba(${clair},${0.35 + (k % 3) * 0.15})`;
      ctx.fillRect(
        p.x - demi + k * 2,
        Math.round(haut + de),
        1,
        Math.round(Math.min(y, p.haut) - de),
      );
    }
  }
  const alpha = ctx.globalAlpha;
  if (!o.ouverte) ctx.globalAlpha = alpha * 0.6;
  // Les pieds du cadre sont au bas de la porte.
  ctx.drawImage(cadre, Math.round(p.x - cadre.width / 2), haut + p.haut + 2 - cadre.height);
  ecrireMultiple(ctx, p.multiple, p.x, Math.round(p.y) + flotte, o.miroir);
  ctx.globalAlpha = alpha;
}
