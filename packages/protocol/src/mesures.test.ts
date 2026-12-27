import { describe, expect, it } from 'vitest';
import { ProgressionCannonSchema } from './cannon';
import { mesuresCannon, mesuresEtoiles, mesuresMetal, mesuresPop } from './mesures';

describe('mesures pour l’album', () => {
  it('compte les niveaux gagnés et ceux à trois étoiles', () => {
    expect(mesuresEtoiles({ etoiles: [3, 1, 3, 2] })).toEqual({ niveaux: 4, parfaits: 2 });
    expect(mesuresPop({ graines: [3] }, 7)).toEqual({ niveaux: 1, parfaits: 1, fleurs: 7 });
    const { ameliorations } = ProgressionCannonSchema.shape;
    const p = {
      etoiles: [3],
      ameliorations: {
        ...ameliorations.parse({ murs: 0, taille: 0, canon: 0, munitions: 0 }),
        canons: 1,
      },
    };
    expect(mesuresCannon(p)).toEqual({ niveaux: 1, parfaits: 1, canons: 1 });
  });

  it('Metal : toutes les parties ensemble, un niveau difficile ne compte qu’une fois', () => {
    const dur = { medailles: [], score: 1, difficulte: 'difficile' as const };
    const m = mesuresMetal([
      { niveaux: { potager: dur, serre: { medailles: [], score: 1 } } },
      null,
      { niveaux: { potager: dur, volcan: dur } },
    ]);
    expect(m).toEqual({ potager: 1, serre: 1, volcan: 1, difficiles: 2 });
  });
});
