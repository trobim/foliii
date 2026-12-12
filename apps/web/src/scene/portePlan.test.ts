import { describe, expect, it } from 'vitest';
import { PORTE, distancePlan, entreeDans, pointDevant, presDe, sortieDe } from './portePlan';
import { HAUT_VILLAGEOIS } from './Villageois';

const POSES = [
  { x: 0, z: 0, angle: 0 },
  { x: -3, z: 5, angle: Math.PI / 2 },
  { x: 5, z: -3, angle: 0 },
  { x: 1.5, z: 2.5, angle: -2.2 },
];

/** Rayon d'un villageois vu de dessus (zone d'appui comprise). */
const RAYON_VILLAGEOIS = 0.55;

describe('porte magique', () => {
  it('on sort de derrière la porte jusque devant elle, et on rentre de devant jusque derrière', () => {
    for (const p of POSES) {
      const [debut, fin] = sortieDe(p);
      expect(distancePlan(p, ...debut!)).toBeCloseTo(-PORTE.derriere);
      expect(distancePlan(p, ...fin!)).toBeCloseTo(PORTE.devant);
      const [avant, apres] = entreeDans(p);
      expect(distancePlan(p, ...avant!)).toBeCloseTo(PORTE.devant);
      expect(distancePlan(p, ...apres!)).toBeCloseTo(-PORTE.derriere);
      // Le passage se fait par le milieu de la porte (dans l'axe de son avant).
      const [mx, mz] = pointDevant(p, 0);
      expect(mx).toBeCloseTo(p.x);
      expect(mz).toBeCloseTo(p.z);
    }
  });

  it('un villageois caché derrière la porte tient entier dans le monde caché', () => {
    const c = PORTE.cache;
    // Tout le villageois est derrière le plan de la porte et dans la profondeur de la boîte.
    expect(PORTE.derriere - RAYON_VILLAGEOIS).toBeGreaterThan(0);
    expect(PORTE.derriere + RAYON_VILLAGEOIS).toBeLessThanOrEqual(c.profondeur + 0.1);
    expect(RAYON_VILLAGEOIS).toBeLessThan(c.demiLargeur);
    expect(HAUT_VILLAGEOIS).toBeLessThan(c.hauteur);
    // Et il passe sous l'arche sans baisser la tête.
    expect(HAUT_VILLAGEOIS).toBeLessThan(PORTE.hauteur);
  });

  it('la porte s’éveille quand on approche, des deux côtés', () => {
    for (const p of POSES) {
      expect(presDe(p, ...pointDevant(p, PORTE.devant))).toBe(true);
      expect(presDe(p, ...pointDevant(p, -PORTE.derriere))).toBe(true);
      expect(presDe(p, ...pointDevant(p, 3))).toBe(false);
    }
  });
});
