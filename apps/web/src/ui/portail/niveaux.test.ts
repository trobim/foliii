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
  it('rien à la première visite, ni pour un nouveau copain', () => {
    const un = comparer(VIDE, [ligne('Zoe', { pop: 3 }, true), ligne('Tom', { pop: 9 })], JOUR);
    expect(un).toMatchObject({ moi: { pop: 4 }, nouvelle: null });
    const deux = comparer(un, [ligne('Tom', { pop: 9 }), ligne('constructor', { pop: 5 })], JOUR);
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
    expect(lireVus({ getItem: () => '{oups', setItem: () => undefined }, 'x')).toEqual(VIDE);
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
