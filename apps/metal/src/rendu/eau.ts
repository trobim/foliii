import { HAUTEUR_VUE } from '../regles';

/** Du fond vers la crête. */
const MER = ['#0e3a4a', '#12536a', '#1c7a88', '#7fd6cc'] as const;

/** La mer entre `x0` et `x1` : trois rangs de vagues qui glissent, et leur écume. */
export function dessinerMer(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  t: number,
  decalage = 0,
): void {
  if (x1 <= x0) return;
  const pas = 4;
  for (const [i, [creux, long, vitesse]] of (
    [
      [2.5, 23, 0.03],
      [3, 31, -0.022],
      [3.5, 41, 0.017],
    ] as const
  ).entries()) {
    const haut = y + i * 9;
    for (let x = x0; x < x1; x += pas) {
      const l = Math.min(pas, x1 - x);
      const v = Math.round(
        haut +
          Math.sin((x + decalage) / long + t * vitesse + i * 2) * creux +
          Math.sin((x + decalage) / 9 + t * 0.05),
      );
      ctx.fillStyle = MER[2 - i]!;
      ctx.fillRect(x, v, l, HAUTEUR_VUE - v);
      ctx.fillStyle = i === 0 ? MER[3] : '#2f9aa0';
      ctx.fillRect(x, v, l, i === 0 ? 2 : 1);
    }
  }
}
