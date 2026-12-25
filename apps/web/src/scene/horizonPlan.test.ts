import { describe, expect, it } from 'vitest';
import { FONDU, portailSur, portailsDe, rayonPortails } from './horizonPlan';
import { ileDeTaille } from './plan';

describe('pré sans fin et portails autour de la ferme', () => {
  it.each([8, 10, 12, 14])('ferme de %i : tous les portails, sur les quatre côtés', (t) => {
    const ile = ileDeTaille(t);
    const portails = portailsDe(ile);
    expect(portails.map((p) => `${p.id} ${p.bord}`)).toEqual([
      'course fond',
      'neige droite',
      'volcan droite',
      'jungle devant',
      'espace devant',
    ]);
    // Le côté gauche reste aux villageois.
    const tous = [...portails, portailSur(ile, 'gauche')];
    for (const p of tous) {
      // Hors de l'île, face à elle (jamais au-delà d'un coin), et son avant regarde la ferme.
      const vx = ile.centreX - p.x;
      const vz = ile.centreZ - p.z;
      expect(Math.max(Math.abs(vx), Math.abs(vz))).toBeCloseTo(rayonPortails(ile));
      expect(Math.min(Math.abs(vx), Math.abs(vz))).toBeLessThan(ile.cote / 2 - 1);
      expect(Math.sin(p.angle) * vx + Math.cos(p.angle) * vz).toBeCloseTo(rayonPortails(ile));
      // La place de l'arche (1,94), de son panneau et de la pancarte du niveau.
      for (const q of tous) {
        if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(4.5);
      }
    }
  });

  it('le fondu est long et commence au-delà du centre de l’écran', () => {
    expect(FONDU.debut).toBeGreaterThan(0);
    expect(FONDU.longueur).toBeGreaterThanOrEqual(1);
  });
});
