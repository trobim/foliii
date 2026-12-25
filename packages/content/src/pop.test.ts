import { describe, expect, it } from 'vitest';
import { LOTS_POP, lotPop } from './pop';

describe('le loto de Popcorn Pop', () => {
  it('donne toujours un cadeau', () => {
    for (const l of LOTS_POP) expect(l.points + l.gouters).toBeGreaterThan(0);
  });
  it('respecte les chances, qui font 100', () => {
    expect(LOTS_POP.reduce((s, l) => s + l.chances, 0)).toBe(100);
    const tirages = Array.from({ length: 100 }, (_, i) => lotPop((i + 0.5) / 100).id);
    for (const l of LOTS_POP) expect(tirages.filter((id) => id === l.id)).toHaveLength(l.chances);
  });
});
