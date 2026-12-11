import { expect, it } from 'vitest';
import { SanteSchema } from './index';

it('valide une réponse de santé', () => {
  expect(
    SanteSchema.parse({ ok: true, jeu: 'Guinea Pig Foliii', version: 'abc', env: 'preview' }).env,
  ).toBe('preview');
  expect(() => SanteSchema.parse({ ok: false })).toThrow();
});
