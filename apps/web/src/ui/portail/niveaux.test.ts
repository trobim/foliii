import { describe, expect, it } from 'vitest';
import { NIVEAUX_METAL } from '@foliii/protocol';
import { banniereFermee, fermerBanniere, lireNiveaux, niveauxDe } from './niveaux';
import { decorDe } from './saison';

describe('mes niveaux', () => {
  it('un niveau gagné mène au suivant ; un jeu jamais joué n’a pas de pastille', () => {
    expect(niveauxDe({ farm: 22, metal: 0, pop: 30 })).toEqual({ farm: 23, pop: 31 });
  });
  it('Popcorn Metal s’arrête à son dernier niveau', () => {
    const tout = NIVEAUX_METAL.length;
    expect(niveauxDe({ metal: tout })).toEqual({ metal: tout });
  });
  it('une sauvegarde abîmée repart de zéro', () => {
    for (const abimee of ['{oups', 'null'])
      expect(lireNiveaux({ getItem: () => abimee, setItem: () => undefined }, 'x')).toEqual({});
  });
});

describe('la bannière des défis', () => {
  it('se ferme pour un joueur, pas pour les autres de la tablette', () => {
    const range = new Map<string, string>();
    const stockage = {
      getItem: (c: string) => range.get(c) ?? null,
      setItem: (c: string, v: string) => void range.set(c, v),
    };
    expect(banniereFermee(stockage, 'zoe')).toBe(-1);
    fermerBanniere(stockage, 'zoe', 42);
    expect(banniereFermee(stockage, 'zoe')).toBe(42);
    expect(banniereFermee(stockage, 'tom')).toBe(-1);
  });
  it('un stockage abîmé la montre', () => {
    for (const abime of ['{oups', 'null', '"x"'])
      expect(banniereFermee({ getItem: () => abime, setItem: () => undefined }, 'x')).toBe(-1);
  });
});

describe('le décor', () => {
  it('suit la saison et l’heure', () => {
    expect(decorDe(new Date(2026, 11, 25, 12))).toEqual({ saison: 'hiver', moment: 'jour' });
    expect(decorDe(new Date(2026, 11, 25, 17))).toEqual({ saison: 'hiver', moment: 'nuit' });
    expect(decorDe(new Date(2027, 1, 28, 6))).toEqual({ saison: 'hiver', moment: 'nuit' });
    expect(decorDe(new Date(2027, 2, 1, 19))).toEqual({ saison: 'printemps', moment: 'jour' });
    expect(decorDe(new Date(2027, 7, 31, 20))).toEqual({ saison: 'ete', moment: 'jour' });
    expect(decorDe(new Date(2027, 8, 1, 19))).toEqual({ saison: 'automne', moment: 'nuit' });
  });
});
