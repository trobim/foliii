import { describe, expect, it } from 'vitest';
import { departs, DEPARTS, ENCLOS } from './plan';

describe('departs', () => {
  it('commence par les places choisies à la main', () => {
    expect(departs(3)).toEqual(DEPARTS.slice(0, 3));
  });

  it.each([1, 4, 5, 8, 12, 30, 80])('donne %i points distincts dans l’enclos', (n) => {
    const points = departs(n);
    expect(points).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i]!;
      expect(x).toBeGreaterThanOrEqual(ENCLOS.xMin);
      expect(x).toBeLessThanOrEqual(ENCLOS.xMax);
      expect(z).toBeGreaterThanOrEqual(ENCLOS.zMin);
      expect(z).toBeLessThanOrEqual(ENCLOS.zMax);
      for (let j = 0; j < i; j++) {
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0.05);
      }
    }
  });

  it('écarte bien les premiers cochons d’Inde au-delà des places fixes', () => {
    const points = departs(6);
    for (let i = 4; i < 6; i++) {
      for (let j = 0; j < i; j++) {
        const [x, z] = points[i]!;
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0.9);
      }
    }
  });
});
