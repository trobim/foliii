import { describe, expect, it, vi } from 'vitest';
import { AuthIndisponible, creerAuthSupabase } from './auth.ts';
import { creerApp } from './app.ts';
import { FauxDepot, appeler } from './faux.ts';

/**
 * Le vrai adaptateur supabase-js, branché sur un faux réseau : on vérifie qu'un refus d'Auth
 * donne null et qu'une panne lève `AuthIndisponible` (l'API répond alors 503).
 */
type Reponse = { statut: number; corps?: unknown } | 'reseau';

function fauxReseau(reponse: (chemin: string) => Reponse) {
  const appels: string[] = [];
  const f: typeof fetch = async (entree) => {
    const u = new URL(typeof entree === 'string' ? entree : (entree as Request).url);
    appels.push(u.pathname);
    const r = reponse(u.pathname);
    if (r === 'reseau') throw new TypeError('fetch failed');
    return new Response(JSON.stringify(r.corps ?? {}), {
      status: r.statut,
      headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' },
    });
  };
  return { f, appels };
}

const auth = (reponse: (chemin: string) => Reponse) => {
  const reseau = fauxReseau(reponse);
  return { auth: creerAuthSupabase('http://auth.test', 'cle-test', reseau.f), ...reseau };
};

const b64 = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
/** Un jeton bien formé (signature bidon), avec ou sans `kid` (clé asymétrique → JWKS). */
const jeton = (kid?: string) =>
  `${b64({ alg: kid ? 'ES256' : 'HS256', typ: 'JWT', ...(kid ? { kid } : {}) })}.${b64({
    sub: '11111111-1111-4111-8111-111111111111',
    role: 'authenticated',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
  })}.${Buffer.from('signature').toString('base64url')}`;

const erreurAuth = (statut: number, code: string) => ({
  statut,
  corps: { code, msg: code, error_code: code },
});

describe('creerAuthSupabase : refus ou panne', () => {
  it.each([
    [400, 'invalid_credentials'],
    [401, 'no_authorization'],
    [403, 'forbidden'],
  ])('connexion refusée (%i) : null', async (statut, code) => {
    const { auth: a } = auth(() => erreurAuth(statut, code));
    expect(await a.seConnecter('x@joueurs.foliii.invalid', 'secret1')).toBeNull();
  });

  it.each<[string, Reponse]>([
    ['réseau coupé', 'reseau'],
    ['500', erreurAuth(500, 'unexpected_failure')],
    ['503', { statut: 503 }],
    ['429', erreurAuth(429, 'over_request_rate_limit')],
  ])('connexion en panne (%s) : AuthIndisponible', async (_, r) => {
    const { auth: a } = auth(() => r);
    await expect(a.seConnecter('x@joueurs.foliii.invalid', 'secret1')).rejects.toBeInstanceOf(
      AuthIndisponible,
    );
  });

  it('rafraîchir : jeton refusé → null ; panne → AuthIndisponible', async () => {
    const refuse = auth(() => erreurAuth(400, 'refresh_token_not_found')).auth;
    expect(await refuse.rafraichir('vieux')).toBeNull();
    const panne = auth(() => erreurAuth(429, 'over_request_rate_limit')).auth;
    await expect(panne.rafraichir('vieux')).rejects.toBeInstanceOf(AuthIndisponible);
  });

  it('rafraîchir, réseau coupé : supabase-js réessaie (~25 s) puis AuthIndisponible', async () => {
    vi.useFakeTimers();
    try {
      const { auth: a, appels } = auth(() => 'reseau');
      const resultat = a.rafraichir('vieux').catch((e: unknown) => e);
      await vi.runAllTimersAsync();
      expect(await resultat).toBeInstanceOf(AuthIndisponible);
      expect(appels.length).toBeGreaterThan(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('vérifier : jeton illisible ou expiré → null, sans appel réseau', async () => {
    const { auth: a, appels } = auth(() => 'reseau');
    expect(await a.verifier('pas-un-jeton')).toBeNull();
    expect(await a.verifier('a.b.c')).toBeNull();
    const expire = `${b64({ alg: 'HS256' })}.${b64({ sub: 'x', role: 'authenticated', exp: 1 })}.${b64('s')}`;
    expect(await a.verifier(expire)).toBeNull();
    expect(appels).toEqual([]);
  });

  it('vérifier (clé symétrique) : Auth dit 401/403 → null ; 5xx ou réseau → AuthIndisponible', async () => {
    expect(await auth(() => erreurAuth(401, 'bad_jwt')).auth.verifier(jeton())).toBeNull();
    expect(await auth(() => erreurAuth(403, 'bad_jwt')).auth.verifier(jeton())).toBeNull();
    await expect(auth(() => ({ statut: 502 })).auth.verifier(jeton())).rejects.toBeInstanceOf(
      AuthIndisponible,
    );
    await expect(auth(() => 'reseau').auth.verifier(jeton())).rejects.toBeInstanceOf(
      AuthIndisponible,
    );
  });

  it('vérifier (clé asymétrique) : JWKS injoignable → AuthIndisponible', async () => {
    const { auth: a, appels } = auth(() => ({ statut: 503 }));
    await expect(a.verifier(jeton('cle-1'))).rejects.toBeInstanceOf(AuthIndisponible);
    expect(appels).toContain('/auth/v1/.well-known/jwks.json');
  });

  it('API branchée sur Auth en panne : 503 interne et aucun échec compté', async () => {
    const t = Date.UTC(2026, 11, 12, 15);
    const depot = new FauxDepot(() => t);
    const { auth: a } = auth(() => erreurAuth(500, 'unexpected_failure'));
    const app = creerApp({
      depot,
      auth: a,
      site: '',
      apercu: false,
      pousser: async () => 'ok',
      maintenant: () => t,
    });
    const r = await appeler(app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Zoe', codeSecret: 'secret1' },
    });
    expect(r.statut).toBe(503);
    expect(r.corps).toEqual({ erreur: 'interne' });
    expect(depot.echecs).toHaveLength(0);
    const moi = await appeler(app, 'GET', '/api/compte/moi', { jeton: jeton() });
    expect(moi.statut).toBe(503);
  });
});
