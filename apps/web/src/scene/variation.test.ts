import { describe, expect, it } from 'vitest';
import { hasard, variationCochon } from './variation';

describe('variation de chaque cochon d’Inde', () => {
  it('la même graine donne toujours le même cochon d’Inde', () => {
    expect(variationCochon('mimou')).toEqual(variationCochon('mimou'));
  });

  it('deux graines différentes donnent deux cochons d’Inde différents', () => {
    const a = variationCochon('mimou');
    const b = variationCochon('poupi');
    expect(a.motif.decalage).not.toEqual(b.motif.decalage);
    expect(a.echelle).not.toEqual(b.echelle);
  });

  it('reste dans des bornes douces (pas de cochon déformé)', () => {
    for (let k = 0; k < 200; k++) {
      const v = variationCochon(`bebe-${k}`);
      for (const e of v.echelle) {
        expect(e).toBeGreaterThan(0.9);
        expect(e).toBeLessThan(1.1);
      }
      expect(v.motif.seuil).toBeGreaterThanOrEqual(0.42);
      expect(v.motif.seuil).toBeLessThanOrEqual(0.58);
      expect(v.epi.nombre).toBeGreaterThanOrEqual(3);
      expect(v.epi.nombre).toBeLessThanOrEqual(5);
    }
  });

  it('le hasard est réparti entre 0 et 1', () => {
    const r = hasard('test');
    const tirages = Array.from({ length: 1000 }, r);
    expect(Math.min(...tirages)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tirages)).toBeLessThan(1);
    const moyenne = tirages.reduce((a, b) => a + b, 0) / tirages.length;
    expect(moyenne).toBeGreaterThan(0.45);
    expect(moyenne).toBeLessThan(0.55);
  });
});
