import { describe, expect, it } from 'vitest';
import { creerFerme, mesuresFerme } from './index';

describe('mesuresFerme', () => {
  it('une ferme neuve n’a ni bébé ni Givre : le duo de départ ne compte que comme cochons', () => {
    expect(mesuresFerme(creerFerme(0))).toEqual({
      niveau: 1,
      bebes: 0,
      cochons: 2,
      sortes: 2,
      givres: 0,
    });
  });

  it('compte dans le carnet, donc aussi ceux qui sont partis', () => {
    const ferme = creerFerme(0);
    const types = { ...ferme.carnet.types, americain: 3, givre: 1 };
    const m = mesuresFerme({ ...ferme, carnet: { types, recettes: [] } });
    // Un Givre apprivoisé n'est pas un bébé.
    expect(m).toMatchObject({ bebes: 3, cochons: 6, sortes: 4 });
  });
});
