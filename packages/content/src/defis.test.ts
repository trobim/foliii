import { expect, it } from 'vitest';
import { direNombre, direScore } from './defis';

it('un score se lit dans l’unité de son jeu', () => {
  expect(direNombre('farm', 2966)).toBe('29,66 s');
  expect(direNombre('farm', 3000)).toBe('30,00 s');
  expect(direNombre('steam', 87)).toBe('1:27');
  expect(direScore('tricycle', 1)).toBe('1 servi');
  expect(direScore('machine', 1)).toBeNull();
});
