import { describe, expect, it } from 'vitest';
import { FIN_SAUT, echelleVolume, poseSaut } from './etirement';

describe('squash & stretch', () => {
  it('se tasse avant de sauter, s’étire en l’air, s’écrase en atterrissant', () => {
    expect(poseSaut(0.1).vertical).toBeLessThan(0.9);
    expect(poseSaut(0.1).hauteur).toBe(0);
    expect(poseSaut(0.57).hauteur).toBeCloseTo(1, 1);
    expect(poseSaut(0.9).vertical).toBeGreaterThan(1.05);
    expect(poseSaut(1.1).vertical).toBeLessThan(0.9);
    expect(poseSaut(1.1).hauteur).toBe(0);
  });

  it('est posé et normal avant et après le saut', () => {
    expect(poseSaut(FIN_SAUT)).toEqual({ hauteur: 0, vertical: 1 });
    expect(poseSaut(Number.POSITIVE_INFINITY)).toEqual({ hauteur: 0, vertical: 1 });
  });

  it('pas de saut brusque d’une image à l’autre', () => {
    let avant = poseSaut(0);
    for (let u = 0.005; u < FIN_SAUT + 0.1; u += 0.005) {
      const p = poseSaut(u);
      expect(Math.abs(p.vertical - avant.vertical)).toBeLessThan(0.05);
      expect(Math.abs(p.hauteur - avant.hauteur)).toBeLessThan(0.05);
      avant = p;
    }
  });

  it('garde le volume', () => {
    const [x, y, z] = echelleVolume(0.8);
    expect(x * y * z).toBeCloseTo(1, 6);
  });
});
