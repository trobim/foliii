import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ClassementMachineSchema,
  CreerCompteReponseSchema,
  ProgressionMachineSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

/** L'avatar tiré de l'identifiant, au hasard dans ces essais. */
const AVATAR = expect.stringMatching(/^feutrine-/);

const JOUR = 24 * 60 * 60 * 1000;

/** Samedi 12 décembre 2026, 16 h à Zurich. */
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
  const lire = async (jeton: string) =>
    ProgressionMachineSchema.parse(
      (await appeler(m.app, 'GET', '/api/machine/moi', { jeton })).corps,
    ).finis;
  const ranger = (jeton: string, finis: unknown) =>
    appeler(m.app, 'PUT', '/api/machine/progression', { jeton, corps: { finis } });
  const classement = async (jeton: string) =>
    ClassementMachineSchema.parse(
      (await appeler(m.app, 'GET', '/api/machine/classement', { jeton })).corps,
    ).lignes;
  return { ...m, zoe, tom, lire, ranger, classement };
}

describe('/api/machine', () => {
  it('sans session : 401', async () => {
    const { app } = mondeDeTest();
    expect((await appeler(app, 'GET', '/api/machine/moi')).statut).toBe(401);
    expect((await appeler(app, 'GET', '/api/machine/classement')).statut).toBe(401);
    expect((await appeler(app, 'PUT', '/api/machine/progression')).statut).toBe(401);
  });

  it('garde le plus loin de deux appareils', async () => {
    const m = await deuxJoueurs();
    const { jeton } = m.zoe;
    expect(await m.lire(jeton)).toBe(0);
    await m.ranger(jeton, 12);
    expect((await m.ranger(jeton, 5)).corps).toEqual({ finis: 12 });
    expect(await m.lire(jeton)).toBe(12);
    expect(await m.lire(m.tom.jeton)).toBe(0);
  });

  it('refuse une progression impossible', async () => {
    const m = await deuxJoueurs();
    for (const finis of [-1, 1.5, '3', 1e9, null])
      expect((await m.ranger(m.zoe.jeton, finis)).statut).toBe(400);
  });

  it('le classement : moi et mes amis acceptés ; la semaine repart le lundi', async () => {
    const m = await deuxJoueurs();
    const [zoe, tom] = [m.zoe.jeton, m.tom.jeton];
    await m.ranger(zoe, 1);
    await m.ranger(tom, 6);
    await m.depot.demanderAmi(m.zoe.id, 'tom', '2026-12-12', 9, 9, 9);
    expect((await m.classement(zoe)).map((l) => l.pseudo)).toEqual(['Zoe']);
    await m.depot.accepterAmi(m.tom.id, m.zoe.id, 9);
    // Dimanche : même semaine.
    m.avancer(JOUR);
    await m.ranger(zoe, 3);
    expect(await m.classement(zoe)).toEqual([
      { pseudo: 'Zoe', avatar: AVATAR, moi: true, semaine: 3, toujours: 3 },
      { pseudo: 'Tom', avatar: AVATAR, moi: false, semaine: 6, toujours: 6 },
    ]);
    m.avancer(JOUR);
    await m.ranger(zoe, 5);
    expect(await m.classement(zoe)).toEqual([
      { pseudo: 'Zoe', avatar: AVATAR, moi: true, semaine: 2, toujours: 5 },
      { pseudo: 'Tom', avatar: AVATAR, moi: false, semaine: 0, toujours: 6 },
    ]);
  });
});
