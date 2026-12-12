import { expect, it } from 'vitest';
import { SanteSchema } from '@foliii/protocol';
import { app } from './app';
import { ALPHABET_CODES, empreinte, nouveauCodeInvitation } from './codes.ts';

it('GET /api/health respecte le contrat', async () => {
  const res = await app.request('/api/health');
  expect(res.status).toBe(200);
  expect(SanteSchema.parse(await res.json()).jeu).toBe('Guinea Pig Foliii');
});

it('sans SUPABASE_URL ni SUPABASE_SECRET_KEY : health répond, le reste 503 interne', async () => {
  expect(process.env.SUPABASE_URL ?? '').toBe('');
  expect((await app.request('/api/health')).status).toBe(200);
  const res = await app.request('/api/ferme');
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ erreur: 'interne' });
});

it('codes : alphabet sans 0/O/1/I/L, empreinte SHA-256 du code en majuscules', async () => {
  expect(ALPHABET_CODES).not.toMatch(/[0O1IL]/);
  const codes = new Set(Array.from({ length: 200 }, nouveauCodeInvitation));
  expect(codes.size).toBe(200);
  expect(await empreinte(' abcd-efgh ')).toBe(await empreinte('ABCD-EFGH'));
  expect(await empreinte('ABC')).not.toBe(await empreinte('ABD'));
  expect(await empreinte('abc')).toBe(
    'b5d4045c3f466fa91fe2cc6abe79232a1a57cdf104f7a26e716e0a1e2789df78',
  );
});
