import { describe, expect, it } from 'vitest';
import { compterPas, PAS } from './pas';

describe('les pas du jeu', () => {
  it.each([50, 60, 75, 90, 100, 120, 144, 165])('va à la même vitesse à %i Hz', (hz) => {
    let reste = 0;
    let joue = 0;
    for (let i = 0; i < hz * 10; i++) {
      const pas = compterPas(reste, 1 / hz);
      reste = pas.reste;
      joue += pas.n * PAS;
    }
    expect(joue).toBeCloseTo(10, 1);
  });

  it('ralentit après un à-coup au lieu de sauter', () => {
    expect(compterPas(0, 3)).toEqual({ n: 4, reste: 0 });
  });
});
