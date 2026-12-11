import { expect, it } from 'vitest';
import { HEROS, NOURRITURES } from './index';

it('les quatre héros sont là, chacun dans son monde', () => {
  expect(HEROS.map((h) => h.nom)).toEqual(['Mimou', 'Poupi', 'Popcorn', 'Chocolat']);
  expect(new Set(HEROS.map((h) => h.monde)).size).toBe(4);
});

it('les identifiants de nourriture sont uniques', () => {
  expect(new Set(NOURRITURES.map((n) => n.id)).size).toBe(NOURRITURES.length);
});
