import { describe, expect, it } from 'vitest';
import { SERRE } from '@foliii/content';
import { tailleChampignon } from './GrandsObjets3D';

describe('serre à champignons dans la scène', () => {
  it('prêts : entiers ; le suivant grandit ; les autres restent de petits boutons', () => {
    const tailles = (prets: number, pousse: number) =>
      Array.from({ length: SERRE.max }, (_, n) => tailleChampignon({ prets, pousse }, n));
    expect(tailles(SERRE.max, 0)).toEqual([1, 1, 1]);
    const [a, b, c] = tailles(1, 0.5);
    expect(a).toBe(1);
    expect(b).toBeGreaterThan(c!);
    // Même presque prêt, il se distingue d'un champignon à cueillir.
    expect(tailles(1, 1)[1]).toBeLessThan(0.8);
    expect(tailleChampignon(null, 0)).toBe(c);
  });
});
