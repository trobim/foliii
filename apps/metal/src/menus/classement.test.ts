import { describe, expect, it } from 'vitest';
import type { LigneClassementMetal } from '@foliii/protocol';
import { astuce, classer } from './classement';

const popcorn = (score: number) => ({ score, heros: 'popcorn' as const });
const chocolat = (score: number) => ({ score, heros: 'chocolat' as const });
const AVATAR = 'feutrine-popcorn' as const;
const ZOE: LigneClassementMetal = {
  pseudo: 'Zoe',
  avatar: 'dessin-rock',
  moi: true,
  records: { potager: popcorn(5000), serre: chocolat(7000) },
};
const TOM = { pseudo: 'Tom', avatar: AVATAR, moi: false, records: { potager: chocolat(6000) } };
const LINA = { pseudo: 'Lina', avatar: AVATAR, moi: false, records: {} };

describe('classer', () => {
  it('additionne les niveaux au total, avec le héros du plus gros score', () => {
    expect(classer([TOM, LINA, ZOE], 'total')).toEqual([
      {
        rang: 1,
        pseudo: 'Zoe',
        avatar: 'dessin-rock',
        moi: true,
        heros: 'chocolat',
        score: 12000,
        difficulte: null,
      },
      {
        rang: 2,
        pseudo: 'Tom',
        avatar: AVATAR,
        moi: false,
        heros: 'chocolat',
        score: 6000,
        difficulte: null,
      },
    ]);
  });

  it('classe un seul niveau, et donne le même rang à égalité', () => {
    const ana = { ...TOM, pseudo: 'Ana' };
    const rangs = classer([ZOE, TOM, ana], 'potager').map((r) => [r.rang, r.pseudo]);
    expect(rangs).toEqual([
      [1, 'Ana'],
      [1, 'Tom'],
      [3, 'Zoe'],
    ]);
  });
});

describe('astuce', () => {
  it('dit qui doubler, ou ce qui manque', () => {
    expect(astuce([ZOE, TOM], 'total')).toMatch('Personne devant toi');
    expect(astuce([ZOE, TOM], 'potager')).toBe('Encore 1 001 points pour doubler Tom.');
    expect(astuce([ZOE, TOM], 'grotte')).toMatch('Finis ce niveau');
    expect(astuce([ZOE], 'total')).toMatch('page des jeux');
    expect(astuce('panne', 'total')).toMatch('connexion');
  });
});
