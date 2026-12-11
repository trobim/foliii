import { describe, expect, it } from 'vitest';
import { HEROS } from '@foliii/content';
import { TYPES_ROBE, hasard, nuancer, variationCochon } from './variation';

describe('variation de chaque cochon d’Inde', () => {
  it('la même graine donne toujours le même cochon d’Inde', () => {
    expect(variationCochon('bebe-1')).toEqual(variationCochon('bebe-1'));
  });

  it('deux graines différentes donnent deux cochons d’Inde différents', () => {
    const a = variationCochon('bebe-1');
    const b = variationCochon('bebe-2');
    expect(a.robe.decalage).not.toEqual(b.robe.decalage);
    expect(a.echelle).not.toEqual(b.echelle);
  });

  it('reste dans des bornes douces (pas de cochon déformé)', () => {
    for (let k = 0; k < 200; k++) {
      const v = variationCochon(`bebe-${k}`);
      for (const e of v.echelle) {
        expect(e).toBeGreaterThan(0.9);
        expect(e).toBeLessThan(1.1);
      }
      expect(v.robe.seuil).toBeGreaterThanOrEqual(0.42);
      expect(v.robe.seuil).toBeLessThanOrEqual(0.58);
      for (const c of v.robe.couleurs) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('tire toutes les robes de vrais cochons d’Inde, avec des couleurs variées', () => {
    const types = new Set<string>();
    const couleurs = new Set<string>();
    for (let k = 0; k < 300; k++) {
      const v = variationCochon(`bebe-${k}`);
      types.add(v.robe.type);
      couleurs.add(v.robe.couleurs[0]);
    }
    expect([...types].sort()).toEqual([...TYPES_ROBE].sort());
    expect(couleurs.size).toBeGreaterThan(100);
  });

  it('les héros gardent leur robe et leurs couleurs', () => {
    const robe = (id: string) => {
      const h = HEROS.find((x) => x.id === id);
      if (!h) throw new Error(id);
      return variationCochon(id, h.couleurs).robe;
    };
    expect(robe('popcorn').type).toBe('masque');
    expect(robe('popcorn').couleurs.slice(0, 2)).toEqual(['#fbf8f2', '#8e9aae']);
    expect(robe('chocolat').liste).toBe(false);
    expect(robe('mimou').liste).toBe(true);
  });

  it('nuancer fonce ou éclaircit sans sortir des couleurs', () => {
    expect(nuancer('#808080', 0.5)).toBe('#404040');
    expect(nuancer('#f0f0f0', 2)).toBe('#ffffff');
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
