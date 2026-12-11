import { expect, it } from 'vitest';
import { SanteSchema } from '@foliii/protocol';
import { app } from './app';

it('GET /api/health respecte le contrat', async () => {
  const res = await app.request('/api/health');
  expect(res.status).toBe(200);
  expect(SanteSchema.parse(await res.json()).jeu).toBe('Guinea Pig Foliii');
});
