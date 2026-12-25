import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ChampionsSchema,
  CreerCompteReponseSchema,
  NIVEAUX_CHAMPIONS_MAX,
  NIVEAUX_METAL,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

async function deuxJoueurs() {
  const m = mondeDeTest();
  const creer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    const { session, joueur } = CreerCompteReponseSchema.parse(r.corps);
    return { jeton: session.accessToken, id: joueur.id };
  };
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
  const demander = () =>
    appeler(m.app, 'POST', '/api/amis/demandes', { jeton: zoe.jeton, corps: { pseudo: 'Tom' } });
  const accepter = () =>
    appeler(m.app, 'POST', `/api/amis/demandes/${zoe.id}/accepter`, { jeton: tom.jeton });
  const lire = async () =>
    ChampionsSchema.parse(
      (await appeler(m.app, 'GET', '/api/champions', { jeton: zoe.jeton })).corps,
    ).lignes;
  const progresser = async (id: string, farm: number, metal: number, pop: number) => {
    await m.depot.ecrireClassement(id, { xp: 0, carnet: 0, niveau: farm, majLe: m.horloge() });
    for (const niveau of NIVEAUX_METAL.slice(0, metal)) {
      m.depot.recordsMetal.set(`${id}|${niveau}`, {
        joueurId: id,
        niveau,
        score: 100,
        heros: 'popcorn',
      });
    }
    m.depot.niveauxPop.set(id, pop);
  };
  return { ...m, zoe, tom, demander, accepter, lire, progresser };
}

describe('/api/champions', () => {
  it('sans session : 401', async () => {
    expect((await appeler(mondeDeTest().app, 'GET', '/api/champions')).statut).toBe(401);
  });

  it('un nouveau joueur part de zéro partout', async () => {
    const m = await deuxJoueurs();
    expect(await m.lire()).toEqual([
      { pseudo: 'Zoe', moi: true, niveaux: { farm: 0, metal: 0, pop: 0 } },
    ]);
  });

  it('compte les niveaux gagnés, seulement les miens et ceux de mes amis acceptés', async () => {
    const m = await deuxJoueurs();
    await m.progresser(m.zoe.id, 9, 2, 31);
    await m.progresser(m.tom.id, 4, 5, 1);
    const zoe = { pseudo: 'Zoe', moi: true, niveaux: { farm: 8, metal: 2, pop: 30 } };
    await m.demander();
    expect(await m.lire()).toEqual([zoe]);
    expect((await m.accepter()).statut).toBe(200);
    const brut = await appeler(m.app, 'GET', '/api/champions', { jeton: m.zoe.jeton });
    // Égalité stricte : aucun identifiant ne sort.
    expect(brut.corps).toEqual({
      lignes: [zoe, { pseudo: 'Tom', moi: false, niveaux: { farm: 3, metal: 5, pop: 0 } }],
    });
  });

  it('une progression abîmée ou absurde ne casse pas la course', async () => {
    const m = await deuxJoueurs();
    await m.progresser(m.zoe.id, 1, 0, Number.NaN);
    expect((await m.lire())[0]?.niveaux.pop).toBe(0);
    await m.progresser(m.zoe.id, 1, 0, 1e12);
    expect((await m.lire())[0]?.niveaux.pop).toBe(NIVEAUX_CHAMPIONS_MAX);
  });
});
