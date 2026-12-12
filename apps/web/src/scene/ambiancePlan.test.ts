import { describe, expect, it } from 'vitest';
import { CAILLOUX, CHAMPIGNONS, HERBES_HAUTES, estLibre } from './ambiancePlan';
import { CACTUS, ENCLOS } from './plan';

describe('détails d’ambiance', () => {
  it('pose assez de détails pour habiller la ferme, sans en mettre partout', () => {
    // J3 : le chemin du portillon, la mangeoire et l'abreuvoir prennent une partie des coins libres
    // (l'abreuvoir, posé devant le cactus pour ne plus être sous les grandes cabanes, en prend un). J5 : la boîte aux lettres aussi.
    expect(HERBES_HAUTES.length).toBeGreaterThanOrEqual(18);
    expect(HERBES_HAUTES.length).toBeLessThan(120);
    expect(CAILLOUX.length).toBeGreaterThanOrEqual(3);
    expect(CHAMPIGNONS.length).toBeGreaterThanOrEqual(10);
  });

  it('ne pose jamais rien dans l’enclos où marchent les cochons d’Inde', () => {
    for (const d of [...HERBES_HAUTES, ...CAILLOUX, ...CHAMPIGNONS]) {
      const dedans =
        d.x > ENCLOS.xMin && d.x < ENCLOS.xMax && d.z > ENCLOS.zMin && d.z < ENCLOS.zMax;
      expect(dedans).toBe(false);
    }
  });

  it('laisse libres le cactus, le chemin et la cabane', () => {
    expect(estLibre(CACTUS.x, CACTUS.z)).toBe(false);
    expect(estLibre(-2.5, 1.5)).toBe(false); // chemin
    expect(estLibre(-2.5, -2.85)).toBe(false); // cabane
    expect(estLibre(3.4, 2.4, 0.05)).toBe(true); // coin libre devant
  });

  it('est toujours pareil (pas de hasard qui change)', async () => {
    const autre = await import('./ambiancePlan');
    expect(autre.HERBES_HAUTES).toEqual(HERBES_HAUTES);
  });
});

describe('buissons', () => {
  it('pose au moins trois gros buissons dans des coins libres', async () => {
    const { BUISSONS } = await import('./ambiancePlan');
    expect(BUISSONS.length).toBeGreaterThanOrEqual(3);
    for (const b of BUISSONS) expect(estLibre(b.x, b.z, 0.2)).toBe(true);
  });
});
