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

  it('Poupi contourne les glaçons, lui aussi', () => {
    for (const g of GRAINES) {
      let e = demarrerCourse(g, GLISSADE);
      const glacons = e.obstacles.filter((o) => o.genre === 'glacon');
      for (let k = 0; k < 60 * 60 && e.rivaux[0]!.arrive === null; k++) {
        const avant = e.rivaux[0]!.z;
        e = avancerCourse(e, 1 / 60, {}, GLISSADE);
        const p = e.rivaux[0]!;
        for (const o of glacons) {
          if (o.z > avant && o.z <= p.z) expect(Math.abs(p.x - o.couloir)).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('bien glisser bat presque toujours Poupi, distrait un peu moins souvent, ne rien faire jamais', () => {
    const victoires = (genre: 'parfait' | 'distrait' | 'inactif') =>
      GRAINES.filter((g) => jouerCourse(g, genre, 1 / 60, GLISSADE).place === 1).length /
      GRAINES.length;
    expect(victoires('parfait')).toBeGreaterThan(0.8);
    expect(victoires('distrait')).toBeLessThan(0.75);
    expect(victoires('distrait')).toBeGreaterThan(0.4);
    expect(victoires('inactif')).toBe(0);
  });
});
