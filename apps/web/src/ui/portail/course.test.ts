import { describe, expect, it } from 'vitest';
import { POINTS_CHAMPIONS, POINTS_METAL } from '@foliii/content';
import { courseDesChampions } from './course';

const ligne = (pseudo: string, niveaux: Record<string, number>, moi = false) => ({
  pseudo,
  moi,
  niveaux,
});

describe('course des champions', () => {
  it('additionne les points de chaque jeu et range du premier au dernier', () => {
    const [un, deux] = courseDesChampions([
      ligne('Lulu', { farm: 1, metal: 1, pop: 1, guard: 1, tricycle: 1, machine: 1 }, true),
      ligne('Tom', { farm: 2, metal: 2, pop: 2, guard: 2, tricycle: 2, machine: 2 }),
    ]);
    const { farm, metal, pop, guard, tricycle, machine } = POINTS_CHAMPIONS;
    expect(un).toMatchObject({
      pseudo: 'Tom',
      rang: 1,
      total: 2 * (farm + metal + pop + guard + tricycle + machine),
      avance: 1,
    });
    expect(deux).toMatchObject({ pseudo: 'Lulu', moi: true, rang: 2, avance: 0.5 });
    expect(deux?.points).toEqual([
      { jeu: 'farm', points: farm },
      { jeu: 'metal', points: metal },
      { jeu: 'pop', points: pop },
      { jeu: 'guard', points: guard },
      { jeu: 'tricycle', points: tricycle },
      { jeu: 'machine', points: machine },
    ]);
  });

  it('Popcorn Metal rapporte plus en difficile, moins en facile', () => {
    const points = (niveaux: Record<string, number>) =>
      courseDesChampions([ligne('Tom', niveaux)])[0]?.total;
    expect(points({ metal: 3 })).toBe(3 * POINTS_METAL.moyen);
    expect(points({ metal: 3, metalFacile: 1, metalDifficile: 1 })).toBe(
      POINTS_METAL.facile + POINTS_METAL.moyen + POINTS_METAL.difficile,
    );
  });

  it('à égalité, même rang ; le suivant saute une place', () => {
    const rangs = courseDesChampions([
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

  it('personne n’a de points : tout le monde est au départ', () => {
    expect(courseDesChampions([ligne('Tom', {})])[0]).toMatchObject({ total: 0, avance: 0 });
    expect(courseDesChampions([])).toEqual([]);
  });

  it('un jeu que cette page ne connaît pas encore ne compte pas', () => {
    expect(courseDesChampions([ligne('Tom', { farm: 1, surprise: 50 })])[0]?.total).toBe(
      POINTS_CHAMPIONS.farm,
    );
  });
});
