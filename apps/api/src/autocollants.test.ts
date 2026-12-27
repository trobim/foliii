import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import { AutocollantsSchema, CreerCompteReponseSchema } from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

describe('/api/autocollants', () => {
  it('sans session : 401', async () => {
    expect((await appeler(mondeDeTest().app, 'GET', '/api/autocollants')).statut).toBe(401);
  });

  it('se lisent dans mes sauvegardes, jamais dans celles d’un autre', async () => {
    const m = mondeDeTest();
    const creer = async (pseudo: string, invitation: string) => {
      await m.depot.ajouterInvitation(invitation);
      const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
      const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
      return CreerCompteReponseSchema.parse(r.corps).session.accessToken;
    };
    const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
    const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
    const lire = async (jeton: string) =>
      AutocollantsSchema.parse((await appeler(m.app, 'GET', '/api/autocollants', { jeton })).corps)
        .gagnes;
    expect(await lire(zoe)).toEqual([]);

    const etoiles = Array.from({ length: 10 }, () => 3);
    const envoyer = async (jeu: string, progression: unknown) => {
      const r = await appeler(m.app, 'PUT', `/api/${jeu}/progression`, {
        jeton: zoe,
        corps: jeu === 'machine' ? progression : { progression },
      });
      expect(r.statut, jeu).toBe(200);
    };
    await envoyer('guard', { version: 1, niveau: 11, etoiles, echecs: 0 });
    await envoyer('tricycle', { version: 1, etoiles: [1] });
    await envoyer('steam', { version: 1, etoiles: [1] });
    await envoyer('machine', { finis: 3 });
    await envoyer('pop', {
      version: 1,
      niveau: 6,
      graines: [1, 1, 1, 1, 1],
      scores: [1, 1, 1, 1, 1],
      echecs: 0,
    });
    expect(await lire(zoe)).toEqual([
      'pop-1',
      'guard-1',
      'guard-2',
      'guard-5',
      'tricycle-1',
      'machine-1',
      'steam-1',
    ]);
    expect(await lire(tom)).toEqual([]);
  });
});
