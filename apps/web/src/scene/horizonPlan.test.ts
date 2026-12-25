import { describe, expect, it } from 'vitest';
import { FONDU, portailSur, portailsDe, rayonPortails } from './horizonPlan';
import { ileDeTaille } from './plan';

describe('pré sans fin et portails au milieu des côtés', () => {
  it.each([8, 10, 12, 14])('ferme de %i : course, Neige et monde suivant sur 3 côtés', (t) => {
    const ile = ileDeTaille(t);
    const portails = portailsDe(ile);
    expect(portails.map((p) => p.id).sort()).toEqual(['course', 'neige', 'volcan']);
    // Le côté gauche reste aux villageois.
    expect(portails.map((p) => p.bord).sort()).toEqual(['devant', 'droite', 'fond']);
    for (const p of [...portails, { ...portailSur(ile, 'gauche') }]) {
      // Hors de l'île, au milieu d'un côté, et son avant regarde vers la ferme.
      const dehors = p.x < ile.xMin || p.x > ile.xMax || p.z < ile.zMin || p.z > ile.zMax;
      expect(dehors).toBe(true);
      const vx = ile.centreX - p.x;
      const vz = ile.centreZ - p.z;
      expect(Math.hypot(vx, vz)).toBeCloseTo(rayonPortails(ile));
      expect(Math.min(Math.abs(vx), Math.abs(vz))).toBeCloseTo(0);
      expect(Math.sin(p.angle) * vx + Math.cos(p.angle) * vz).toBeGreaterThan(0);
    }
  });

  it('le fondu est long et commence au-delà du centre de l’écran', () => {
    expect(FONDU.debut).toBeGreaterThan(0);
    expect(FONDU.longueur).toBeGreaterThanOrEqual(1);
  });
});
