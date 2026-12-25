import { describe, expect, it } from 'vitest';
import { RECETTES, RECETTES_HYBRIDES, TEXTES_HYBRIDES, TYPES, TYPES_HYBRIDES } from './index';

const type = (id: string) => TYPES.find((t) => t.id === id)!;

describe('hybrides Neige × Prairie', () => {
  it('chaque race de la ferme a son hybride, et un seul', () => {
    const races = TYPES.filter((t) => t.source === 'naissance').map((t) => t.id);
    expect(TYPES_HYBRIDES.map((t) => t.heritage).sort()).toEqual([...races].sort());
  });

  it('un hybride garde le poil de sa race et n’est jamais plus courant qu’elle', () => {
    const ordre = ['commun', 'peu-commun', 'rare', 'epique', 'legendaire'];
    for (const h of TYPES_HYBRIDES) {
      const race = type(h.heritage!);
      const poil = ({ duvet, rosettes, couronne, frise }: typeof h.visuel) => ({
        duvet,
        rosettes,
        couronne,
        frise,
      });
      expect(poil(h.visuel), h.id).toEqual(poil(race.visuel));
      expect(h.nourriturePreferee, h.id).toBe(race.nourriturePreferee);
      expect(ordre.indexOf(h.rarete), h.id).toBeGreaterThanOrEqual(ordre.indexOf(race.rarete));
      expect(h.source).toBe('hybride');
      expect(h.origine).toBe('neige');
    }
  });

  it('un secret du carnet par hybride : Givre + sa race', () => {
    for (const h of TYPES_HYBRIDES) {
      const r = RECETTES.filter((x) => x.resultat === h.id);
      expect(r, h.id).toHaveLength(1);
      expect(r[0]!.parents).toEqual(['givre', h.heritage]);
      expect(r[0]!.chance).toBeGreaterThan(0);
      expect(r[0]!.chance).toBeLessThan(100);
    }
    expect(RECETTES_HYBRIDES).toHaveLength(TYPES_HYBRIDES.length);
  });

  it('l’indice du carnet est court', () => {
    expect(TEXTES_HYBRIDES.indice.length).toBeLessThanOrEqual(70);
  });
});
