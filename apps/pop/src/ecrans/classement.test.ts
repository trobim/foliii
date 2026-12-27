import { describe, expect, it } from 'vitest';
import type { LigneClassementPop } from '@foliii/protocol';
import { classer } from '@foliii/navigateur';
import { astuce } from './classement';

const ligne = (pseudo: string, semaine: number, moi = false): LigneClassementPop => ({
  pseudo,
  avatar: 'feutrine-popcorn',
  moi,
  semaine,
  toujours: semaine * 2,
  puzzle: 0,
});

describe('le classement', () => {
  it('trie par onglet, met les ex æquo au même rang et cache les zéros', () => {
    const lignes = [ligne('Tom', 50), ligne('Zoe', 90, true), ligne('Ana', 50), ligne('Léo', 0)];
    expect(classer(lignes, (l) => l.semaine).map((r) => [r.rang, r.pseudo])).toEqual([
      [1, 'Zoe'],
      [2, 'Ana'],
      [2, 'Tom'],
    ]);
    expect(classer(lignes, (l) => l.puzzle)).toEqual([]);
  });
  it('dit toujours quoi faire ensuite', () => {
    expect(astuce([ligne('Zoe', 0, true)], 'semaine')).toMatch(/Gagne un niveau/);
    expect(astuce([ligne('Zoe', 9, true)], 'semaine')).toMatch(/Ajoute des copains/);
    expect(astuce([ligne('Zoe', 9, true), ligne('Tom', 20)], 'semaine')).toBe(
      'Encore 12 points pour doubler Tom.',
    );
    expect(astuce([ligne('Zoe', 9, true), ligne('Tom', 2)], 'semaine')).toMatch(/Personne devant/);
  });
});
