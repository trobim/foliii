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
  const progresser = async (
    { id, jeton }: { id: string; jeton: string },
    farm: number,
    metal: number,
    pop: number,
  ) => {
    await m.depot.ecrireClassement(id, { xp: 0, carnet: 0, niveau: farm, majLe: m.horloge() });
    for (const niveau of NIVEAUX_METAL.slice(0, metal)) {
      m.depot.recordsMetal.set(`${id}|${niveau}`, {
        joueurId: id,
        niveau,
        score: 100,
        heros: 'popcorn',
        // Le premier niveau en facile, le deuxième en difficile, la suite en moyen.
        difficulte:
          ({ potager: 'facile', serre: 'difficile' } as const)[niveau as string] ?? 'moyen',
      });
    }
    // `pop` niveaux gagnés, par la vraie route du jeu.
    const gagnes = Array.from({ length: pop }, () => 1);
    const progression = {
      version: 1,
      niveau: pop + 1,
      graines: gagnes,
      scores: gagnes,
      echecs: 0,
    };
    const r = await appeler(m.app, 'PUT', '/api/pop/progression', {
      jeton,
      corps: { progression },
    });
    expect(r.statut).toBe(200);
  };
  return { ...m, zoe, tom, demander, accepter, lire, progresser };
}

const AVATAR = expect.stringMatching(/^feutrine-/);

describe('/api/champions', () => {
  it('sans session : 401', async () => {
    expect((await appeler(mondeDeTest().app, 'GET', '/api/champions')).statut).toBe(401);
  });

  it('un nouveau joueur part de zéro partout', async () => {
    const m = await deuxJoueurs();
    expect(await m.lire()).toEqual([
      {
        pseudo: 'Zoe',
        avatar: AVATAR,
        moi: true,
        niveaux: {
          farm: 0,
          metal: 0,
          metalFacile: 0,
          metalDifficile: 0,
          pop: 0,
          guard: 0,
          tricycle: 0,
          machine: 0,
          steam: 0,
          cannon: 0,
        },
      },
    ]);
  });

  it('compte les niveaux gagnés, seulement les miens et ceux de mes amis acceptés', async () => {
    const m = await deuxJoueurs();
    await m.progresser(m.zoe, 9, 2, 30);
    await m.progresser(m.tom, 4, 5, 0);
    const zoe = {
      pseudo: 'Zoe',
      avatar: AVATAR,
      moi: true,
      niveaux: {
        farm: 8,
        metal: 2,
        metalFacile: 1,
        metalDifficile: 1,
        pop: 30,
        guard: 0,
        tricycle: 0,
        machine: 0,
        steam: 0,
        cannon: 0,
      },
    };
    await m.demander();
    expect(await m.lire()).toEqual([zoe]);
    expect((await m.accepter()).statut).toBe(200);
    const brut = await appeler(m.app, 'GET', '/api/champions', { jeton: m.zoe.jeton });
    // Égalité stricte : aucun identifiant ne sort.
    expect(brut.corps).toEqual({
      lignes: [
        zoe,
        {
          pseudo: 'Tom',
          avatar: AVATAR,
          moi: false,
          niveaux: {
            farm: 3,
            metal: 5,
            metalFacile: 1,
            metalDifficile: 1,
            pop: 0,
            guard: 0,
            tricycle: 0,
            machine: 0,
            steam: 0,
            cannon: 0,
          },
        },
      ],
    });
  });

  it('une progression abîmée ou absurde ne casse pas la course', async () => {
    const m = await deuxJoueurs();
    const lirePop = async (niveau: number) => {
      m.depot.niveauxPopDe = async () => new Map([[m.zoe.id, niveau]]);
      return (await m.lire())[0]?.niveaux.pop;
    };
    expect(await lirePop(Number.NaN)).toBe(0);
    expect(await lirePop(0)).toBe(0);
    expect(await lirePop(1e12)).toBe(NIVEAUX_CHAMPIONS_MAX);
  });

  it('les niveaux gagnés dans Popcorn Guard comptent aussi', async () => {
    const m = await deuxJoueurs();
    const progression = { version: 1, niveau: 3, etoiles: [1, 3], echecs: 0 };
    const { jeton } = m.zoe;
    await appeler(m.app, 'PUT', '/api/guard/progression', { jeton, corps: { progression } });
    expect((await m.lire())[0]?.niveaux.guard).toBe(2);
  });

  it('les niveaux gagnés dans Popcorn Tricycle aussi', async () => {
    const m = await deuxJoueurs();
    const progression = { version: 1, etoiles: [1, 3, 2] };
    const { jeton } = m.zoe;
    await appeler(m.app, 'PUT', '/api/tricycle/progression', { jeton, corps: { progression } });
    expect((await m.lire())[0]?.niveaux.tricycle).toBe(3);
  });

  it('les niveaux gagnés dans Popcorn Steam aussi', async () => {
    const m = await deuxJoueurs();
    const progression = { version: 1, etoiles: [1, 3, 2] };
    const { jeton } = m.zoe;
    await appeler(m.app, 'PUT', '/api/steam/progression', { jeton, corps: { progression } });
    expect((await m.lire())[0]?.niveaux.steam).toBe(3);
  });

  it('les casse-têtes de Popcorn Machine aussi', async () => {
    const m = await deuxJoueurs();
    const { jeton } = m.zoe;
    await appeler(m.app, 'PUT', '/api/machine/progression', { jeton, corps: { finis: 4 } });
    expect((await m.lire())[0]?.niveaux.machine).toBe(4);
  });
});
