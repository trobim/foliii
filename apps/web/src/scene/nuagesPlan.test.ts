import { describe, expect, it } from 'vitest';
import { DEMI_PASSAGE, nuagesDe } from './nuagesPlan';
import { ileDeTaille } from './plan';

describe('clairière dans les nuages', () => {
  it.each([8, 10, 12, 14])('ferme de %i : passages et dormeurs au fond, séparés', (t) => {
    const ile = ileDeTaille(t);
    const n = nuagesDe(ile);
    expect(n.passages.map((p) => p.id).sort()).toEqual(['arrivee', 'course', 'depart', 'neige']);
    expect(n.dormeurs.map((d) => d.id).sort()).toEqual(['espace', 'jungle', 'volcan']);
    const tous = [...n.passages, ...n.dormeurs];
    for (const o of tous) {
      expect(['gauche', 'fond']).toContain(o.bord);
      // Sur le bord de l'île, pas aux coins.
      if (o.bord === 'gauche') {
        expect(o.x).toBe(ile.xMin);
        expect(o.z).toBeGreaterThan(ile.zMin);
        expect(o.z).toBeLessThan(ile.zMax);
      } else {
        expect(o.z).toBe(ile.zMin);
        expect(o.x).toBeGreaterThan(ile.xMin);
        expect(o.x).toBeLessThan(ile.xMax);
      }
    }
    // Deux ouvertures d'un même bord ne se touchent pas.
    for (const a of tous)
      for (const b of tous) {
        if (a === b || a.bord !== b.bord) continue;
        const d = a.bord === 'gauche' ? Math.abs(a.z - b.z) : Math.abs(a.x - b.x);
        expect(d).toBeGreaterThan(DEMI_PASSAGE[a.id] + DEMI_PASSAGE[b.id]);
      }
  });

  it('l’anneau ferme la clairière hors des passages, et aucune boule ne mord sur la ferme', () => {
    const ile = ileDeTaille(8);
    const n = nuagesDe(ile);
    expect(n.bouffees.length).toBeGreaterThan(100);
    expect(n.bouffees.length).toBeLessThan(1500);
    for (const b of n.bouffees) {
      const dedans = b.x > ile.xMin && b.x < ile.xMax && b.z > ile.zMin && b.z < ile.zMax;
      // Le centre est dehors (le bord des premières boules peut juste couvrir le bord de l'île).
      expect(dedans).toBe(false);
    }
    // Rien dans le passage de la course.
    const c = n.passages.find((p) => p.id === 'course')!;
    for (const b of n.bouffees)
      if (b.x < ile.xMin && b.x > ile.xMin - 3)
        expect(Math.abs(b.z - c.z) >= DEMI_PASSAGE.course || b.z < ile.zMin).toBe(true);
  });
});
