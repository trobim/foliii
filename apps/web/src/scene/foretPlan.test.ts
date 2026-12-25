import { describe, expect, it } from 'vitest';
import { arbresDe, bordForet, clairiereDe } from './foretPlan';
import { portailsDe, rayonPortails } from './horizonPlan';
import { ileDeTaille } from './plan';

describe('forêt sans fin et clairière', () => {
  it.each([8, 10, 12, 14])(
    'ferme de %i : les arbres laissent la clairière et les portails libres',
    (t) => {
      const ile = ileDeTaille(t);
      const arbres = arbresDe(ile);
      expect(arbres.length).toBeGreaterThan(300);
      expect(arbres.length).toBeLessThan(2600);
      const portails = portailsDe(ile);
      for (const a of arbres) {
        const dx = Math.abs(a.x - ile.centreX);
        const dz = Math.abs(a.z - ile.centreZ);
        // Loin de l'île et des portails (le côté gauche, celui des villageois, compris).
        expect(Math.max(dx, dz)).toBeGreaterThan(ile.cote / 2 + 3);
        for (const p of portails) expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(2.8);
        expect(
          Math.hypot(a.x - (ile.centreX - rayonPortails(ile)), a.z - ile.centreZ),
        ).toBeGreaterThan(2.8);
      }
      // Toujours le même tirage.
      expect(arbresDe(ile)).toEqual(arbres);
    },
  );

  it('le décor de la clairière reste hors de l’île et loin des portails', () => {
    const ile = ileDeTaille(8);
    const decor = clairiereDe(ile);
    expect(decor.length).toBeGreaterThan(20);
    expect(decor.filter((d) => d.genre === 'banc')).toHaveLength(2);
    for (const d of decor) {
      const dedans = d.x > ile.xMin && d.x < ile.xMax && d.z > ile.zMin && d.z < ile.zMax;
      expect(dedans).toBe(false);
      expect(Math.max(Math.abs(d.x - ile.centreX), Math.abs(d.z - ile.centreZ))).toBeLessThan(
        bordForet(ile) + 0.5,
      );
      for (const p of portailsDe(ile)) {
        if (d.genre !== 'banc' && d.genre !== 'souche')
          expect(Math.hypot(d.x - p.x, d.z - p.z)).toBeGreaterThan(2);
      }
    }
  });
});
