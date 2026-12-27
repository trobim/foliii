import { describe, expect, it } from 'vitest';
import { POINTS_CHAMPIONS, POINTS_METAL } from '@foliii/content';
import { classerChampions } from './course';

const ligne = (pseudo: string, niveaux: Record<string, number>, moi = false) => ({
  pseudo,
  avatar: 'peinture-chef' as const,
  moi,
  niveaux,
});

describe('classement des champions', () => {
  it('additionne les points de chaque jeu et range du premier au dernier', () => {
    const [un, deux] = classerChampions([
      ligne(
        'Lulu',
        { farm: 1, metal: 1, pop: 1, guard: 1, tricycle: 1, machine: 1, steam: 1, cannon: 1 },
        true,
      ),
      ligne('Tom', {
        farm: 2,
        metal: 2,
        pop: 2,
        guard: 2,
        tricycle: 2,
        machine: 2,
        steam: 2,
        cannon: 2,
      }),
    ]);
    const { farm, metal, pop, guard, tricycle, machine, steam, cannon } = POINTS_CHAMPIONS;
    const somme = farm + metal + pop + guard + tricycle + machine + steam + cannon;
    expect(un).toEqual({
      pseudo: 'Tom',
      avatar: 'peinture-chef',
      moi: false,
      rang: 1,
      points: 2 * somme,
    });
    expect(deux).toEqual({
      pseudo: 'Lulu',
      avatar: 'peinture-chef',
      moi: true,
      rang: 2,
      points: somme,
    });
  });

  it('dans un seul jeu : ses points seulement, ceux qui y ont joué, et toujours moi', () => {
    const lignes = [
      ligne('Lulu', { farm: 9 }, true),
      ligne('Tom', { farm: 1, pop: 4 }),
      ligne('Zoe', { farm: 2 }),
    ];
    expect(classerChampions(lignes, 'pop')).toEqual([
      {
        pseudo: 'Tom',
        avatar: 'peinture-chef',
        moi: false,
        rang: 1,
        points: 4 * POINTS_CHAMPIONS.pop,
      },
      { pseudo: 'Lulu', avatar: 'peinture-chef', moi: true, rang: 2, points: 0 },
    ]);
    expect(classerChampions(lignes, 'farm').map((c) => c.pseudo)).toEqual(['Lulu', 'Zoe', 'Tom']);
  });

  it('Popcorn Metal rapporte plus en difficile, moins en facile', () => {
    const points = (niveaux: Record<string, number>) =>
      classerChampions([ligne('Tom', niveaux)])[0]?.points;
    expect(points({ metal: 3 })).toBe(3 * POINTS_METAL.moyen);
    expect(points({ metal: 3, metalFacile: 1, metalDifficile: 1 })).toBe(
      POINTS_METAL.facile + POINTS_METAL.moyen + POINTS_METAL.difficile,
    );
  });

  it('à égalité, même rang ; le suivant saute une place', () => {
    const rangs = classerChampions([
      ligne('Tom', { farm: 3 }),
      ligne('Zoe', { farm: 1 }),
      ligne('Lulu', { farm: 3 }),
    ]).map((c) => [c.pseudo, c.rang]);
    expect(rangs).toEqual([
      ['Lulu', 1],
      ['Tom', 1],
      ['Zoe', 3],
    ]);
  });

  it('personne n’a de points : tout le monde est premier', () => {
    expect(classerChampions([ligne('Tom', {})])[0]).toMatchObject({ points: 0, rang: 1 });
    expect(classerChampions([])).toEqual([]);
  });

  it('un jeu que cette page ne connaît pas encore ne compte pas', () => {
    expect(classerChampions([ligne('Tom', { farm: 1, surprise: 50 })])[0]?.points).toBe(
      POINTS_CHAMPIONS.farm,
    );
  });
});
