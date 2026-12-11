import { describe, expect, it } from 'vitest';
import { distanceAmortie } from './CameraLibre';

describe('zoom amorti', () => {
  it('glisse vers la distance voulue sans la dépasser, puis s’y pose', () => {
    let d = 10;
    const vues: number[] = [];
    for (let i = 0; i < 120; i++) {
      d = distanceAmortie(d, 20, 1 / 60, 9);
      vues.push(d);
    }
    expect(vues[0]).toBeGreaterThan(10);
    expect(vues[0]).toBeLessThan(12);
    expect(vues.every((v, i) => i === 0 || v >= (vues[i - 1] ?? 0))).toBe(true);
    expect(d).toBe(20);
  });

  it('ne fait pas de bond après une image très lente', () => {
    expect(distanceAmortie(10, 20, 2, 9)).toBeLessThan(20);
  });
});
