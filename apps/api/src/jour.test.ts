import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import { CreerCompteReponseSchema, FaitDuJourSchema } from '@foliii/protocol';
import { jourDe } from './classement.ts';
import { appeler, mondeDeTest } from './faux.ts';

const JOUR = 86_400_000;

async function unJoueur() {
  const m = mondeDeTest();
  await m.depot.ajouterInvitation('AAAA-BBBB-CCCC');
  const corps = {
    pseudo: 'Zoe',
    codeSecret: 'secret1',
    invitation: 'AAAA-BBBB-CCCC',
    ferme: creerFerme(m.horloge()),
  };
  const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
  const { session } = CreerCompteReponseSchema.parse(r.corps);
  const jeton = session.accessToken;
  const lire = async () =>
    FaitDuJourSchema.parse((await appeler(m.app, 'GET', '/api/jour', { jeton })).corps);
  return { ...m, jeton, lire };
}

const partie = (jour: string, faite: boolean) => ({
  id: crypto.randomUUID(),
  heros: 'popcorn',
  joue: 12,
  niveaux: {},
  enCours: null,
  jour: {
    cadeau: 0,
    caisses: [],
    mission: { jour, niveau: 'potager', defi: 'sansChute', but: 0, faite },
    reussies: faite ? 1 : 0,
  },
});

describe('/api/jour', () => {
  it('sans session : 401', async () => {
    expect((await appeler(mondeDeTest().app, 'GET', '/api/jour')).statut).toBe(401);
  });

  it('un joueur neuf n’a rien fait', async () => {
    expect(await (await unJoueur()).lire()).toEqual({ puzzle: false, mission: false });
  });

  it('le puzzle gagné et la mission réussie valent pour la journée', async () => {
    const m = await unJoueur();
    const aujourdhui = jourDe(m.horloge());
    const { jeton } = m;
    await appeler(m.app, 'POST', '/api/pop/puzzle', {
      jeton,
      corps: { jour: aujourdhui, score: 8000 },
    });
    const ranger = async (place: number, faite: boolean) => {
      const corps = { partie: partie(aujourdhui, faite), revision: 0 };
      const r = await appeler(m.app, 'PUT', `/api/metal/parties/${place}`, { jeton, corps });
      expect(r.statut).toBe(200);
    };
    await ranger(1, false);
    expect(await m.lire()).toEqual({ puzzle: true, mission: false });
    // Une seule de ses parties suffit.
    await ranger(2, true);
    expect(await m.lire()).toEqual({ puzzle: true, mission: true });
    m.avancer(JOUR);
    expect(await m.lire()).toEqual({ puzzle: false, mission: false });
  });
});
