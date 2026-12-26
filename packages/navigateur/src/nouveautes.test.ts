import { describe, expect, it } from 'vitest';
import { Nouveautes } from './nouveautes';

const appareil = () => {
  const m = new Map<string, string>();
  return {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
};

describe('les nouveautés d’un jeu', () => {
  it('se montrent une fois à qui jouait déjà, puis à la prochaine mise à jour', () => {
    const s = appareil();
    const noel = new Nouveautes(s, 'guard', 'noel');
    expect(noel.aMontrer(false)).toBe(false);
    expect(noel.aMontrer(true)).toBe(true);
    noel.noter();
    expect(noel.aMontrer(true)).toBe(false);
    expect(new Nouveautes(s, 'pop', 'noel').aMontrer(true)).toBe(true);
    expect(new Nouveautes(s, 'guard', 'printemps').aMontrer(true)).toBe(true);
  });
  it('se taisent sans nouveauté, et quand l’appareil est plein', () => {
    expect(new Nouveautes(appareil(), 'guard', undefined).aMontrer(true)).toBe(false);
    const plein = {
      getItem: () => null,
      setItem: () => {
        throw new Error('plein');
      },
    };
    expect(() => new Nouveautes(plein, 'guard', 'noel').noter()).not.toThrow();
  });
});
