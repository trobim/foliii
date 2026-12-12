import { describe, expect, it } from 'vitest';
import {
  CAILLOUX,
  CHAMPIGNONS,
  HERBES_HAUTES,
  caseDuDetail,
  detailVisible,
  estLibre,
} from './ambiancePlan';
import { CACTUS, ENCLOS, NID } from './plan';
import { casesOccupees, placementDepart } from './placementScene';

describe('détails d’ambiance', () => {
  it('pose assez de détails pour habiller la ferme, sans en mettre partout', () => {
    // J3 : le chemin du portillon et la place des grandes cabanes prennent une partie des coins
    // libres ; les objets déplaçables cachent les détails de leurs cases (detailVisible). J5 : la boîte aux lettres aussi.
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

  it('laisse libres le cactus, le nid, le chemin et la cabane', () => {
    // Piquou et le nid se déplacent : leurs cases cachent les détails (`detailVisible`).
    const prises = casesOccupees(placementDepart());
    expect(detailVisible(CACTUS, prises)).toBe(false);
    expect(detailVisible(NID, prises)).toBe(false);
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

describe('objets déplaçables', () => {
  it('cachent les détails de leurs cases, et seulement ceux-là', () => {
    const prises = new Set(['6,1']);
    expect(caseDuDetail({ x: 2.5, z: -2.5 })).toBe('6,1');
    expect(detailVisible({ x: 2.2, z: -2.9 }, prises)).toBe(false);
    expect(detailVisible({ x: 1.9, z: -2.5 }, prises)).toBe(true);
    expect(detailVisible({ x: 2.2, z: -2.9 }, new Set())).toBe(true);
  });

  it('cachent un gros buisson qui déborde sur leur case', () => {
    const prises = new Set(['6,1']);
    expect(detailVisible({ x: 1.8, z: -2.5 }, prises, 0.3)).toBe(false);
    expect(detailVisible({ x: 1.5, z: -2.5 }, prises, 0.3)).toBe(true);
  });

  it('laissent assez d’herbe haute autour de la ferme de départ', () => {
    const prises = new Set(['6,1', '5,2', '5,0']);
    expect(
      HERBES_HAUTES.filter((h) => detailVisible(h, prises, 0.12)).length,
    ).toBeGreaterThanOrEqual(18);
  });
});
