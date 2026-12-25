import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import { CadeauJourSchema, CreerCompteReponseSchema } from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const HEURE = 3_600_000;

/** Le monde de test commence le 12 décembre 2026, 16 h à Zurich. */
async function joueurs() {
  const m = mondeDeTest();
  const creer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    return CreerCompteReponseSchema.parse(r.corps).session.accessToken;
  };
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
  const appel = async (jeton: string, methode: string, fin = '') => {
    const r = await appeler(m.app, methode, `/api/cadeau-jour${fin}`, { jeton });
    return CadeauJourSchema.parse(r.corps);
  };
  return {
    ...m,
    zoe,
    tom,
    lire: (j: string) => appel(j, 'GET'),
    ouvrir: (j: string) => appel(j, 'POST', '/ouvrir'),
  };
}

describe('/api/cadeau-jour', () => {
  it('sans session : 401', async () => {
    const m = mondeDeTest();
    for (const [methode, fin] of [
      ['GET', ''],
      ['POST', '/ouvrir'],
    ] as const)
      expect((await appeler(m.app, methode, `/api/cadeau-jour${fin}`)).statut).toBe(401);
  });

  it('un seul par jour et par joueur, même en insistant', async () => {
    const m = await joueurs();
    expect(await m.lire(m.zoe)).toEqual({ numero: 0, aOuvrir: true });
    expect(await m.ouvrir(m.zoe)).toEqual({ numero: 1, aOuvrir: false });
    expect(await m.ouvrir(m.zoe)).toEqual({ numero: 1, aOuvrir: false });
    expect(await m.lire(m.zoe)).toEqual({ numero: 1, aOuvrir: false });
    expect(await m.lire(m.tom)).toEqual({ numero: 0, aOuvrir: true });
  });

  it('revient à minuit à Zurich, et trois jours d’absence ne font rien perdre', async () => {
    const m = await joueurs();
    await m.ouvrir(m.zoe);
    m.avancer(7.5 * HEURE);
    expect((await m.lire(m.zoe)).aOuvrir).toBe(false);
    m.avancer(HEURE);
    expect(await m.lire(m.zoe)).toEqual({ numero: 1, aOuvrir: true });
    m.avancer(72 * HEURE);
    expect((await m.ouvrir(m.zoe)).numero).toBe(2);
  });
});
