import { describe, expect, it } from 'vitest';
import { AVENTURES } from '@foliii/content';
import {
  CASES_PLACE,
  COULOIRS,
  aventureDe,
  colonnesDans,
  dans,
  largeurBande,
} from './aventurePlan';
import { ileDeTaille, planDe } from './plan';
import { genreSurIle } from './tuiles';

const TAILLES = [8, 10, 12, 14] as const;

describe('coin des aventures : place des cristaux et course', () => {
  it.each(TAILLES)(
    'ferme de %i : tout tient dans le coin, sur la grille, hors de l’enclos',
    (t) => {
      const p = planDe(t);
      const a = aventureDe(p.ile);
      const { aventure, route } = p.ile;
      for (const r of [a.place, a.piste]) {
        expect(r.xMin).toBeGreaterThanOrEqual(aventure.xMin);
        expect(r.xMax).toBeLessThanOrEqual(aventure.xMax);
        expect(r.zMin).toBeGreaterThanOrEqual(aventure.zMin);
        expect(r.zMax).toBeLessThanOrEqual(aventure.zMax);
        for (const v of [r.xMin, r.xMax, r.zMin, r.zMax]) expect(Number.isInteger(v)).toBe(true);
        // Hors de la clôture.
        expect(r.zMax).toBeLessThanOrEqual(p.rect.zMin);
      }
      // La place est un carré collé à la route, sur sa colonne de gauche : la route y mène.
      expect(a.place.xMax - a.place.xMin).toBe(CASES_PLACE);
      expect(a.place.zMax - a.place.zMin).toBe(CASES_PLACE);
      expect(a.place.zMax).toBe(route.zMin);
      expect(a.place.xMin).toBe(route.xMin);
      // La piste : trois couloirs le long de la route, à côté de la place, sans la toucher.
      expect(a.piste.zMax - a.piste.zMin).toBe(COULOIRS);
      expect(a.piste.xMin).toBeGreaterThan(a.place.xMax);
      expect(a.piste.xMax - a.piste.xMin).toBeGreaterThanOrEqual(5);
    },
  );

  it('un cristal par monde, un sur chaque coin de la place ; la Neige à gauche de l’écran', () => {
    const a = aventureDe(planDe(8).ile);
    expect(a.cristaux.map((c) => c.monde).sort()).toEqual(['espace', 'jungle', 'neige', 'volcan']);
    for (const c of a.cristaux) expect(dans(a.place, c.x, c.z)).toBe(true);
    const neige = a.cristaux.find((c) => c.monde === 'neige')!;
    // À l'écran, la gauche est (−x, +z) : x − z le plus petit.
    for (const c of a.cristaux) expect(neige.x - neige.z).toBeLessThanOrEqual(c.x - c.z);
  });

  it('tuiles : dalles sur la place, sable de piste sur les couloirs', () => {
    const p = planDe(8);
    const a = aventureDe(p.ile);
    const vide = new Set<string>();
    expect(genreSurIle(p.ile, vide, a.place.xMin + 0.5, a.place.zMin + 0.5)).toBe('dalle');
    expect(genreSurIle(p.ile, vide, a.piste.xMin + 0.5, a.piste.zMin + 0.5)).toBe('piste');
    // L'herbe entre la place et la piste.
    expect(genreSurIle(p.ile, vide, a.place.xMax + 0.5, a.place.zMin + 0.5)).toBe('herbe');
  });
});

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
