import { describe, expect, it } from 'vitest';
import { AVENTURES } from '@foliii/content';
import { CASES_PLACE, aventureDe, colonnesDans, largeurBande } from './aventurePlan';
import { ileDeTaille } from './plan';

describe('coin des aventures : la place et la course glissent dans la bande', () => {
  it('garde les colonnes valides telles quelles', () => {
    expect(colonnesDans({ place: 0, course: 5 }, 16)).toEqual({ place: 0, course: 5 });
    expect(colonnesDans({ place: 9, course: 0 }, 16)).toEqual({ place: 9, course: 0 });
  });

  it('ramène dans la bande et sépare ce qui se chevauche', () => {
    // Trop loin à droite : la course recule jusqu'au bout de la bande.
    expect(colonnesDans({ place: 0, course: 30 }, 16)).toEqual({ place: 0, course: 9 });
    // Chevauchement : la seconde est poussée après la première (écart compris).
    expect(colonnesDans({ place: 2, course: 3 }, 16)).toEqual({ place: 2, course: 7 });
    // Poussée au bout : la première recule.
    expect(colonnesDans({ place: 8, course: 9 }, 16)).toEqual({ place: 4, course: 9 });
  });

  it('pose la place et la piste aux colonnes demandées, dans la bande de l’île', () => {
    for (const t of [8, 10, 12, 14]) {
      const ile = ileDeTaille(t);
      const l = largeurBande(ile);
      const a = aventureDe(ile, { place: l - CASES_PLACE, course: 0 });
      expect(a.place.xMax).toBe(ile.route.xMin + l);
      expect(a.piste.xMin).toBe(ile.route.xMin);
      expect(a.piste.xMax - a.piste.xMin).toBe(AVENTURES.largeurs.course);
      expect(a.piste.xMax).toBeLessThanOrEqual(a.place.xMin - AVENTURES.ecart);
    }
  });
});
