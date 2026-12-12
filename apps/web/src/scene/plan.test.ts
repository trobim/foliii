import { describe, expect, it } from 'vitest';
import {
  CABANE,
  departs,
  DEPARTS,
  ECART,
  ecartEntre,
  echelleFoule,
  ENCLOS,
  MARGE_ENCLOS,
  NID,
  PLACES_NID,
} from './plan';

describe('departs', () => {
  it('commence par les places choisies à la main', () => {
    expect(departs(3)).toEqual(DEPARTS.slice(0, 3));
  });

  it.each([1, 4, 5, 8, 12, 30, 80])('donne %i points distincts dans l’enclos', (n) => {
    const points = departs(n);
    expect(points).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i]!;
      expect(x).toBeGreaterThanOrEqual(ENCLOS.xMin);
      expect(x).toBeLessThanOrEqual(ENCLOS.xMax);
      expect(z).toBeGreaterThanOrEqual(ENCLOS.zMin);
      expect(z).toBeLessThanOrEqual(ENCLOS.zMax);
      for (let j = 0; j < i; j++) {
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0);
      }
    }
  });

  it('écarte bien les premiers cochons d’Inde au-delà des places fixes', () => {
    const points = departs(6);
    for (let i = 4; i < 6; i++) {
      for (let j = 0; j < i; j++) {
        const [x, z] = points[i]!;
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0.9);
      }
    }
  });
});

describe('8 cochons d’Inde (capacité de la cabane)', () => {
  it('rapetissent un peu quand ils sont nombreux, jamais trop', () => {
    expect(echelleFoule(2)).toBe(1);
    expect(echelleFoule(4)).toBe(1);
    expect(echelleFoule(6)).toBeCloseTo(0.9);
    expect(echelleFoule(8)).toBeCloseTo(0.8);
    expect(echelleFoule(10)).toBeCloseTo(0.7);
    expect(echelleFoule(30)).toBe(0.7);
  });

  it('tiennent à 8 adultes dans l’enclos, chacun à sa distance des autres', () => {
    // Grille de 3 × 3 dans la zone de promenade : au moins 9 places à l'écart voulu.
    const e = ecartEntre(echelleFoule(8), echelleFoule(8));
    const largeur = ENCLOS.xMax - ENCLOS.xMin - 2 * MARGE_ENCLOS;
    const profondeur = ENCLOS.zMax - ENCLOS.zMin - 2 * MARGE_ENCLOS;
    expect((Math.floor(largeur / e) + 1) * (Math.floor(profondeur / e) + 1)).toBeGreaterThanOrEqual(
      9,
    );
  });

  it('tiennent à 12 adultes dans l’enclos (cabane agrandie, J3)', () => {
    const e = ecartEntre(echelleFoule(12), echelleFoule(12));
    const largeur = ENCLOS.xMax - ENCLOS.xMin - 2 * MARGE_ENCLOS;
    const profondeur = ENCLOS.zMax - ENCLOS.zMin - 2 * MARGE_ENCLOS;
    expect((Math.floor(largeur / e) + 1) * (Math.floor(profondeur / e) + 1)).toBeGreaterThanOrEqual(
      12,
    );
  });

  it('un bébé laisse approcher ses copains de plus près', () => {
    expect(ecartEntre(1, 1)).toBe(ECART);
    expect(ecartEntre(0.55, 1)).toBeLessThan(ECART);
  });
});

describe('nid douillet', () => {
  it('est à côté de la cabane, hors de l’enclos', () => {
    expect(Math.hypot(NID.x - CABANE.x, NID.z - CABANE.z)).toBeLessThan(3);
    expect(NID.z + NID.rayon).toBeLessThan(ENCLOS.zMin + MARGE_ENCLOS);
  });

  it('a deux places côte à côte dans le panier, tournées vers la caméra', () => {
    const [a, b] = PLACES_NID;
    for (const [x, z, angle] of [a, b]) {
      expect(Math.hypot(x - NID.x, z - NID.z)).toBeLessThan(NID.rayon);
      expect(Math.abs(angle - Math.PI / 4)).toBeLessThan(0.5);
    }
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.8);
  });
});
