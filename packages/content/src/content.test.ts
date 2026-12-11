import { expect, it } from 'vitest';
import { HEROS, NOURRITURES, SOINS } from './index';

it('les quatre héros sont là, chacun dans son monde', () => {
  expect(HEROS.map((h) => h.nom)).toEqual(['Mimou', 'Poupi', 'Popcorn', 'Chocolat']);
  expect(new Set(HEROS.map((h) => h.monde)).size).toBe(4);
});

it('les quatre nourritures du fils de Fabio, aux identifiants uniques', () => {
  expect(NOURRITURES.map((n) => n.id)).toEqual([
    'foin',
    'legumes',
    'granules',
    'champignons-exotiques',
  ]);
  expect(new Set(NOURRITURES.map((n) => n.id)).size).toBe(NOURRITURES.length);
});

it('les champignons exotiques rendent plus heureux que tout le reste', () => {
  const champi = NOURRITURES.find((n) => n.rare)!;
  for (const n of NOURRITURES) if (n !== champi) expect(champi.bonheur).toBeGreaterThan(n.bonheur);
});

it('les poids de la satisfaction font 1', () => {
  const total = Object.values(SOINS.poids).reduce((a, b) => a + b, 0);
  expect(total).toBeCloseTo(1);
});
