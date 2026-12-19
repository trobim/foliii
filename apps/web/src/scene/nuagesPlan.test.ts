import { describe, expect, it } from 'vitest';
import { MARGE, nuagesDe } from './nuagesPlan';
import { ileDeTaille } from './plan';

describe('clairière dans les nuages', () => {
  it.each([8, 10, 12, 14])(
    'ferme de %i : un portail par monde et la course, sur les 4 côtés',
    (t) => {
      const ile = ileDeTaille(t);
      const { portails } = nuagesDe(ile);
      expect(portails.map((p) => p.id).sort()).toEqual([
        'course',
        'espace',
        'jungle',
        'neige',
        'volcan',
      ]);
      expect(new Set(portails.map((p) => p.bord)).size).toBe(4);
      for (const p of portails) {
        // Dans la bande d'herbe, hors de l'île, et son avant regarde vers la ferme.
        const dehors = p.x < ile.xMin || p.x > ile.xMax || p.z < ile.zMin || p.z > ile.zMax;
        expect(dehors).toBe(true);
        const vx = ile.centreX - p.x;
        const vz = ile.centreZ - p.z;
        expect(Math.sin(p.angle) * vx + Math.cos(p.angle) * vz).toBeGreaterThan(0);
      }
    },
  );

  it('les nuages laissent la bande d’herbe libre, et restent peu nombreux', () => {
    const ile = ileDeTaille(8);
    const { bouffees } = nuagesDe(ile);
    expect(bouffees.length).toBeGreaterThan(60);
    expect(bouffees.length).toBeLessThan(500);
    for (const b of bouffees) {
      const dx = Math.max(ile.xMin - b.x, b.x - ile.xMax, 0);
      const dz = Math.max(ile.zMin - b.z, b.z - ile.zMax, 0);
      // Le pied de la boule commence après la bande d'herbe (à peu de chose près).
      expect(Math.max(dx, dz) - b.r * 0.75).toBeGreaterThan(MARGE - 0.6);
    }
  });
});
