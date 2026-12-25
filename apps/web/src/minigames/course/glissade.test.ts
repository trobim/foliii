import { describe, expect, it } from 'vitest';
import { COURSE, GLISSADE } from '@foliii/content';
import { avancerCourse, demarrerCourse, genererPiste, jouerCourse } from './logique';

const GRAINES = Array.from({ length: 60 }, (_, k) => k * 7919 + 13);

describe('la glissade de Poupi', () => {
  it('un seul rival ; des glaçons, mais toujours un couloir libre ; aucun sur la course', () => {
    expect(demarrerCourse(1, GLISSADE).rivaux).toHaveLength(1);
    let glacons = 0;
    for (const g of GRAINES) {
      const rangees = new Map<number, number>();
      for (const o of genererPiste(g, GLISSADE)) {
        if (o.genre === 'glacon') rangees.set(o.z, (rangees.get(o.z) ?? 0) + 1);
      }
      for (const n of rangees.values()) expect(n).toBeLessThan(GLISSADE.couloirs);
      glacons += rangees.size;
      expect(genererPiste(g, COURSE).some((o) => o.genre === 'glacon')).toBe(false);
    }
    expect(glacons).toBeGreaterThan(GRAINES.length);
  });

  it('un glaçon ne se saute pas', () => {
    let e = demarrerCourse(1, GLISSADE);
    e = {
      ...e,
      obstacles: [{ id: 0, genre: 'glacon', couloir: e.joueur.couloir, z: 3 }],
    };
    for (let k = 0; k < 90 && e.heurtes.size === 0; k++) {
      e = avancerCourse(e, 1 / 60, { sauter: true }, GLISSADE);
    }
    expect(e.heurtes.size).toBe(1);
  });

  it('bien glisser bat Poupi, rater une fois sur trois le bat rarement, ne rien faire jamais', () => {
    const victoires = (genre: 'parfait' | 'distrait' | 'inactif') =>
      GRAINES.filter((g) => jouerCourse(g, genre, 1 / 60, GLISSADE).place === 1).length /
      GRAINES.length;
    expect(victoires('parfait')).toBeGreaterThan(0.8);
    expect(victoires('distrait')).toBeLessThan(0.7);
    expect(victoires('inactif')).toBe(0);
  });
});
