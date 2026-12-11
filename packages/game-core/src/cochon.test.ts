import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { NOURRITURES, TEMPS } from '@foliii/content';
import { avancer, nourrir, satisfaction, type Cochon } from './cochon';

const HEURE = 3_600_000;
const mimou: Cochon = { id: 'mimou', nom: 'Mimou', faim: 80, bonheur: 70, majLe: 0 };

describe('avancer', () => {
  it('fait baisser la faim avec le temps', () => {
    expect(avancer(mimou, 2 * HEURE).faim).toBe(80 - 2 * TEMPS.faimParHeure);
  });

  it('plafonne le temps hors-jeu', () => {
    expect(avancer(mimou, 1000 * HEURE).faim).toBe(
      avancer(mimou, TEMPS.plafondHeures * HEURE).faim,
    );
  });
});

describe('nourrir', () => {
  it('le foin rassasie', () => {
    expect(nourrir({ ...mimou, faim: 10 }, 'foin', 0).faim).toBe(35);
  });
});

describe('invariants', () => {
  const arbCochon = fc.record({
    id: fc.constant('x'),
    nom: fc.constant('X'),
    faim: fc.integer({ min: 0, max: 100 }),
    bonheur: fc.integer({ min: 0, max: 100 }),
    majLe: fc.integer({ min: 0, max: 1e12 }),
  });

  it('faim, bonheur et satisfaction restent entre 0 et 100', () => {
    fc.assert(
      fc.property(
        arbCochon,
        fc.integer({ min: 0, max: 1e12 }),
        fc.constantFrom(...NOURRITURES.map((n) => n.id)),
        (c, t, n) => {
          const r = nourrir(c, n, t);
          for (const v of [r.faim, r.bonheur, satisfaction(r)]) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(100);
          }
        },
      ),
    );
  });

  it('le temps ne recule jamais', () => {
    fc.assert(
      fc.property(arbCochon, fc.integer({ min: 0, max: 1e12 }), (c, t) => {
        expect(avancer(c, t).majLe).toBeGreaterThanOrEqual(c.majLe);
      }),
    );
  });
});
