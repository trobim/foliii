import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ClassementJeuSchema,
  CreerCompteReponseSchema,
  lireEtatJeu,
  SAUVEGARDES,
  type ProgressionGuard,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

/** L'avatar tiré de l'identifiant, au hasard dans ces essais. */
const AVATAR = expect.stringMatching(/^feutrine-/);

const JOUR = 24 * 60 * 60 * 1000;
const progression = (...etoiles: number[]): ProgressionGuard => ({
  version: 1,
  niveau: etoiles.length + 1,
  etoiles,
  echecs: 0,
});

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
    lireEtatJeu(
      SAUVEGARDES.guard,
      (await appeler(m.app, 'GET', '/api/guard/moi', { jeton })).corps,
    )!.progression;
  const ranger = async (jeton: string, p: unknown) => {
    const corps = { progression: p };
    return appeler(m.app, 'PUT', '/api/guard/progression', { jeton, corps });
  };
  const classement = async (jeton: string) =>
    ClassementJeuSchema.parse(
      (await appeler(m.app, 'GET', '/api/guard/classement', { jeton })).corps,
    ).lignes;
  return { ...m, zoe, tom, lire, ranger, classement };
}

describe('/api/guard', () => {
  it('sans session : 401', async () => {
    const { app } = mondeDeTest();
    expect((await appeler(app, 'GET', '/api/guard/moi')).statut).toBe(401);
    expect((await appeler(app, 'GET', '/api/guard/classement')).statut).toBe(401);
    expect((await appeler(app, 'PUT', '/api/guard/progression')).statut).toBe(401);
  });

  it('garde le meilleur de deux appareils', async () => {
    const m = await deuxJoueurs();
    const { jeton } = m.zoe;
    expect(await m.lire(jeton)).toBeNull();
    await m.ranger(jeton, progression(1, 3));
    const r = await m.ranger(jeton, progression(2, 1, 1));
    expect(r.corps).toEqual({ progression: progression(2, 3, 1) });
    expect(await m.lire(jeton)).toEqual(progression(2, 3, 1));
    expect(await m.lire(m.tom.jeton)).toBeNull();
  });

  it('deux appareils en même temps : rien ne se perd', async () => {
    const m = await deuxJoueurs();
    const { jeton } = m.zoe;
    m.depot.avantEcritureJeu = () => m.ranger(jeton, progression(3));
    await m.ranger(jeton, progression(1, 2));
    expect(await m.lire(jeton)).toEqual(progression(3, 2));
  });

  it('refuse une progression impossible, et remplace une progression abîmée', async () => {
    const m = await deuxJoueurs();
    const { jeton, id } = m.zoe;
    expect((await m.ranger(jeton, { ...progression(1), niveau: 40 })).statut).toBe(400);
    expect((await m.ranger(jeton, progression(4))).statut).toBe(400);
    await m.depot.enregistrerJeu(
      'guard',
      id,
      { progression: { bizarre: true }, gagnes: 0, points: 0 },
      0,
      '2026-12-07',
    );
    expect(await m.lire(jeton)).toBeNull();
    await m.ranger(jeton, progression(2));
    expect(await m.lire(jeton)).toEqual(progression(2));
  });

  it('le classement : moi et mes amis acceptés ; la semaine repart le lundi', async () => {
    const m = await deuxJoueurs();
    const [zoe, tom] = [m.zoe.jeton, m.tom.jeton];
    await m.ranger(zoe, progression(1));
    await m.ranger(tom, progression(3, 3));
    await m.depot.demanderAmi(m.zoe.id, 'tom', '2026-12-12', 9, 9, 9);
    expect((await m.classement(zoe)).map((l) => l.pseudo)).toEqual(['Zoe']);
    await m.depot.accepterAmi(m.tom.id, m.zoe.id, 9);
    // Dimanche : même semaine. Un niveau rejoué ne compte que ce qu'il ajoute.
    m.avancer(JOUR);
    await m.ranger(zoe, progression(3));
    expect(await m.classement(zoe)).toEqual([
      { pseudo: 'Zoe', avatar: AVATAR, moi: true, semaine: 3, toujours: 3 },
      { pseudo: 'Tom', avatar: AVATAR, moi: false, semaine: 6, toujours: 6 },
    ]);
    m.avancer(JOUR);
    await m.ranger(zoe, progression(3, 2));
    expect(await m.classement(zoe)).toEqual([
      { pseudo: 'Zoe', avatar: AVATAR, moi: true, semaine: 2, toujours: 5 },
      { pseudo: 'Tom', avatar: AVATAR, moi: false, semaine: 0, toujours: 6 },
    ]);
  });
});
