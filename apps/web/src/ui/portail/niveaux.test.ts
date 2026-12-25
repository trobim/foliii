import { describe, expect, it } from 'vitest';
import { NIVEAUX_METAL } from '@foliii/protocol';
import { comparer, lireVus, niveauxDe, type Vus } from './niveaux';
import { decorDe } from './saison';

const ligne = (pseudo: string, niveaux: Record<string, number>, moi = false) => ({
  pseudo,
  moi,
  niveaux,
});
const VIDE: Vus = { moi: {}, amis: null, nouvelle: null };
const JOUR = 'vendredi';

describe('mes niveaux', () => {
  it('un niveau gagné mène au suivant ; un jeu jamais joué n’a pas de pastille', () => {
    expect(niveauxDe({ farm: 22, metal: 0, pop: 30 })).toEqual({ farm: 23, pop: 31 });
  });
  it('Popcorn Metal s’arrête à son dernier niveau', () => {
    const tout = NIVEAUX_METAL.length;
    expect(niveauxDe({ metal: tout })).toEqual({ metal: tout });
  });
});

describe('les nouvelles des copains', () => {
  it('à la première visite, le copain qui est le plus loin', () => {
    const lignes = [ligne('Zoe', { pop: 30 }, true), ligne('Tom', { pop: 9 }), ligne('Lulu', {})];
    const { moi, nouvelle } = comparer(VIDE, lignes, JOUR);
    expect(moi).toEqual({ pop: 31 });
    expect(nouvelle).toEqual({ pseudo: 'Tom', jeu: 'pop', niveau: 10, jour: JOUR });
    expect(comparer(VIDE, [ligne('Lulu', {})], JOUR).nouvelle).toBeNull();
  });
  it('rien de plus pour un nouveau copain', () => {
    const un = comparer(VIDE, [ligne('Tom', {})], JOUR);
    const deux = comparer(un, [ligne('Tom', {}), ligne('constructor', { pop: 5 })], JOUR);
    expect(deux.nouvelle).toBeNull();
  });
  it('dit le plus grand progrès, le garde la journée, puis se tait', () => {
    const avant = comparer(VIDE, [ligne('Tom', { pop: 9 }), ligne('Lulu', {})], JOUR);
    const lignes = [ligne('Tom', { pop: 10 }), ligne('Lulu', { guard: 3 })];
    const apres = comparer(avant, lignes, JOUR);
    expect(apres.nouvelle).toEqual({ pseudo: 'Lulu', jeu: 'guard', niveau: 4, jour: JOUR });
    expect(comparer(apres, lignes, JOUR).nouvelle).toEqual(apres.nouvelle);
    expect(comparer(apres, lignes, 'samedi').nouvelle).toBeNull();
  });
  it('n’a jamais de nouvelle de quelqu’un qui n’est plus un copain', () => {
    const avant = comparer(VIDE, [ligne('Tom', {})], JOUR);
    const apres = comparer(avant, [ligne('Tom', { pop: 2 })], JOUR);
    expect(apres.nouvelle?.pseudo).toBe('Tom');
    expect(comparer(apres, [ligne('Zoe', {}, true)], JOUR).nouvelle).toBeNull();
  });
  it('une sauvegarde abîmée repart de zéro', () => {
    for (const abimee of [
      '{oups',
      '{"moi":null}',
      '{"moi":{},"amis":{"Tom":null},"nouvelle":null}',
    ])
      expect(lireVus({ getItem: () => abimee, setItem: () => undefined }, 'x')).toEqual(VIDE);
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
