import { describe, expect, it } from 'vitest';
import {
  cadeauNumero,
  CADEAUX_JOUR,
  cadeauxNonRecus,
  rangCadeau,
  TEXTES_CADEAU_JOUR,
} from './cadeauJour';

describe('cadeau du jour', () => {
  it('grossit toute la semaine, puis recommence', () => {
    const pieces = CADEAUX_JOUR.map((c) => c.farm.pieces);
    expect(pieces).toEqual([...new Set(pieces)].sort((a, b) => a - b));
    const secondes = CADEAUX_JOUR.map((c) => c.metal.secondes);
    expect(secondes).toEqual([...secondes].sort((a, b) => a - b));
    expect([1, 7, 8, 15].map(rangCadeau)).toEqual([1, 7, 1, 1]);
    expect(cadeauNumero(14)).toBe(CADEAUX_JOUR[6]);
  });

  it('donne ce qui n’a pas été reçu, les plus récents seulement', () => {
    expect(cadeauxNonRecus(0, 0, 3)).toEqual([]);
    expect(cadeauxNonRecus(2, 4, 3)).toEqual([3, 4]);
    expect(cadeauxNonRecus(0, 10, 3)).toEqual([8, 9, 10]);
    expect(cadeauxNonRecus(5, 4, 3)).toEqual([]);
  });

  it('ne gronde jamais', () => {
    for (const t of Object.values(TEXTES_CADEAU_JOUR)) expect(t).not.toMatch(/perdu|dommage|raté/i);
  });
});
