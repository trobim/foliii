import { describe, expect, it, vi } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import type { Session } from '@foliii/protocol';
import { creerApi } from './api';

const T0 = 1_800_000_000_000;
const ANCIENNE: Session = { accessToken: 'vieux', refreshToken: 'r1', expireLe: T0 };
const NOUVELLE: Session = { accessToken: 'neuf', refreshToken: 'r2', expireLe: T0 + 3_600_000 };

const repondre = (statut: number, corps: unknown) =>
  new Response(JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  });

type Appel = { url: string; init: RequestInit };

function monter(routes: (a: Appel, n: number) => Response | Promise<Response>) {
  let session: Session | null = ANCIENNE;
  const appels: Appel[] = [];
  const ecrireSession = vi.fn((s: Session | null) => {
    session = s;
  });
  const leFetch = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const a = { url: String(url), init: init ?? {} };
    appels.push(a);
    return routes(a, appels.length);
  }) as unknown as typeof fetch;
  const api = creerApi({ lireSession: () => session, ecrireSession, fetch: leFetch, delaiMs: 50 });
  const jeton = (i: number) => (appels[i]!.init.headers as Record<string, string>).Authorization;
  return { api, appels, ecrireSession, jeton, session: () => session };
}

describe('client de l’API', () => {
  it('lit une réponse avec son schéma et envoie le jeton', async () => {
    const m = monter(() => repondre(200, { ferme: null, revision: 0 }));
    const r = await m.api.lireFerme();
    expect(r).toEqual({ ok: true, donnees: { ferme: null, revision: 0 } });
    expect(m.appels[0]!.url).toBe('/api/ferme');
    expect(m.jeton(0)).toBe('Bearer vieux');
  });

  it('401 : rafraîchit la session une fois puis rejoue la requête', async () => {
    const m = monter((a, n) => {
      if (a.url === '/api/compte/rafraichir') {
        expect(JSON.parse(String(a.init.body))).toEqual({ refreshToken: 'r1' });
        return repondre(200, { session: NOUVELLE });
      }
      return n === 1 ? repondre(401, { erreur: 'nonConnecte' }) : repondre(200, { revision: 3 });
    });
    const r = await m.api.enregistrerFerme(creerFerme(T0), 2);
    expect(r).toEqual({ ok: true, donnees: { revision: 3 } });
    expect(m.appels.map((a) => a.url)).toEqual([
      '/api/ferme',
      '/api/compte/rafraichir',
      '/api/ferme',
    ]);
    expect(m.jeton(2)).toBe('Bearer neuf');
    expect(m.ecrireSession).toHaveBeenCalledWith(NOUVELLE, ANCIENNE);
  });

  it('rafraîchissement refusé : nonConnecte et session effacée (pas de boucle)', async () => {
    const m = monter((a) =>
      a.url === '/api/compte/rafraichir'
        ? repondre(401, { erreur: 'nonConnecte' })
        : repondre(401, { erreur: 'nonConnecte' }),
    );
    const r = await m.api.moi();
    expect(r).toEqual({ ok: false, erreur: 'nonConnecte' });
    expect(m.appels).toHaveLength(2);
    expect(m.ecrireSession).toHaveBeenCalledWith(null, ANCIENNE);
  });

  it('rafraîchissement en panne (503, 500 interne) : interne, la session reste', async () => {
    for (const panne of [
      () => repondre(503, {}),
      () => repondre(500, { erreur: 'interne' }),
      () => new Response('<html>oups</html>', { status: 502 }),
    ]) {
      const m = monter((a) =>
        a.url === '/api/compte/rafraichir' ? panne() : repondre(401, { erreur: 'nonConnecte' }),
      );
      expect(await m.api.lireFerme()).toEqual({ ok: false, erreur: 'interne' });
      expect(m.ecrireSession).not.toHaveBeenCalled();
      expect(m.session()).toBe(ANCIENNE);
    }
  });

  it('rafraîchissement 200 illisible : interne, pas de déconnexion', async () => {
    const m = monter((a) =>
      a.url === '/api/compte/rafraichir'
        ? repondre(200, { session: 'pas une session' })
        : repondre(401, { erreur: 'nonConnecte' }),
    );
    expect(await m.api.moi()).toEqual({ ok: false, erreur: 'interne' });
    expect(m.ecrireSession).not.toHaveBeenCalled();
    expect(m.session()).toBe(ANCIENNE);
  });

  it('une panne qui dit « nonConnecte » sans 401 reste une panne (interne)', async () => {
    const m = monter(() => repondre(503, { erreur: 'nonConnecte' }));
    expect(await m.api.lireFerme()).toEqual({ ok: false, erreur: 'interne' });
    expect(m.appels).toHaveLength(1);
    expect(m.ecrireSession).not.toHaveBeenCalled();
  });

  it('deux requêtes en 401 en même temps : un seul rafraîchissement', async () => {
    let rafraichi = false;
    const m = monter(async (a) => {
      if (a.url === '/api/compte/rafraichir') {
        await new Promise((ok) => setTimeout(ok, 5));
        rafraichi = true;
        return repondre(200, { session: NOUVELLE });
      }
      const auth = (a.init.headers as Record<string, string>).Authorization;
      return auth === 'Bearer neuf' && rafraichi
        ? repondre(200, {
            joueur: { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false },
          })
        : repondre(401, {});
    });
    const [a, b] = await Promise.all([m.api.moi(), m.api.moi()]);
    expect(a.ok && b.ok).toBe(true);
    expect(m.appels.filter((x) => x.url === '/api/compte/rafraichir')).toHaveLength(1);
  });

  it('erreur réseau ou délai dépassé : code « reseau »', async () => {
    const hors = monter(() => {
      throw new TypeError('Failed to fetch');
    });
    expect(await hors.api.lireFerme()).toEqual({ ok: false, erreur: 'reseau' });
    const lent = monter(
      (a) =>
        new Promise<Response>((_, non) => {
          a.init.signal?.addEventListener('abort', () => non(new Error('abort')));
        }),
    );
    expect(await lent.api.lireFerme()).toEqual({ ok: false, erreur: 'reseau' });
  });

  it('409 : rend la ferme du serveur ; erreur connue : son code ; réponse bizarre : interne', async () => {
    const ferme = JSON.parse(JSON.stringify(creerFerme(T0)));
    const m = monter((_, n) =>
      n === 1
        ? repondre(409, { erreur: 'conflit', ferme, revision: 8 })
        : n === 2
          ? repondre(400, { erreur: 'pseudoPris' })
          : repondre(200, { pas: 'ça' }),
    );
    const r = await m.api.enregistrerFerme(creerFerme(T0), 2);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.erreur).toBe('conflit');
      expect(r.conflit?.revision).toBe(8);
    }
    expect(await m.api.creer({ pseudo: 'Zoe', codeSecret: 'secret1', invitation: 'ABCD' })).toEqual(
      { ok: false, erreur: 'pseudoPris' },
    );
    expect(await m.api.lireFerme()).toEqual({ ok: false, erreur: 'interne' });
  });

  it('409 sans ferme lisible : conflit (sans ferme) ; 413 sans corps : fermeInvalide', async () => {
    const m = monter((_, n) =>
      n === 1
        ? repondre(409, { ferme: 'abîmée' })
        : n === 2
          ? new Response('trop gros', { status: 413 })
          : repondre(409, { erreur: 'pseudoPris' }),
    );
    expect(await m.api.enregistrerFerme(creerFerme(T0), 2)).toEqual({
      ok: false,
      erreur: 'conflit',
    });
    expect(await m.api.enregistrerFerme(creerFerme(T0), 2)).toEqual({
      ok: false,
      erreur: 'fermeInvalide',
    });
    // Un 409 qui porte un autre code (pseudo pris) garde son code.
    expect(
      await m.api.creer({ pseudo: 'Zoe', codeSecret: 'carotte7', invitation: 'ABCD' }),
    ).toEqual({ ok: false, erreur: 'pseudoPris' });
  });

  it('sans session : aucune requête authentifiée ne part', async () => {
    const m = monter(() => repondre(200, {}));
    m.ecrireSession(null);
    expect(await m.api.lireFerme()).toEqual({ ok: false, erreur: 'nonConnecte' });
    expect(m.appels).toHaveLength(0);
  });

  it('keepalive seulement pour un petit envoi', async () => {
    const m = monter(() => repondre(200, { revision: 1 }));
    await m.api.enregistrerFerme(creerFerme(T0), 0, { keepalive: true });
    expect(m.appels[0]!.init.keepalive).toBe(true);
    const grosse = {
      ...creerFerme(T0),
      cochons: Array.from({ length: 1000 }, () => creerFerme(T0).cochons[0]!),
    };
    await m.api.enregistrerFerme(grosse, 0, { keepalive: true });
    expect(m.appels[1]!.init.keepalive).toBe(false);
  });
});
