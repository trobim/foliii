import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ClassementJeuSchema,
  CreerCompteReponseSchema,
  lireEtatJeu,
  SAUVEGARDES,
  ProgressionCannonSchema,
  type ProgressionCannon,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

/** L'avatar tiré de l'identifiant, au hasard dans ces essais. */
const AVATAR = expect.stringMatching(/^feutrine-/);

const JOUR = 24 * 60 * 60 * 1000;
const progression = (...etoiles: number[]): ProgressionCannon =>
  ProgressionCannonSchema.parse({
    version: 1,
    etoiles,
    gagnees: 100 * etoiles.length,
    ameliorations: { murs: 0, taille: 0, canon: 0, munitions: 0 },
    equipe: ['popcorn'],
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
      SAUVEGARDES.cannon,
      (await appeler(m.app, 'GET', '/api/cannon/moi', { jeton })).corps,
    )!.progression;
  const ranger = async (jeton: string, p: unknown) => {
    const corps = { progression: p };
    return appeler(m.app, 'PUT', '/api/cannon/progression', { jeton, corps });
  };
  const classement = async (jeton: string) =>
    ClassementJeuSchema.parse(
      (await appeler(m.app, 'GET', '/api/cannon/classement', { jeton })).corps,
    ).lignes;
  return { ...m, zoe, tom, lire, ranger, classement };
}

describe('/api/cannon', () => {
  it('sans session : 401', async () => {
    const { app } = mondeDeTest();
    expect((await appeler(app, 'GET', '/api/cannon/moi')).statut).toBe(401);
    expect((await appeler(app, 'GET', '/api/cannon/classement')).statut).toBe(401);
    expect((await appeler(app, 'PUT', '/api/cannon/progression')).statut).toBe(401);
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
    expect((await m.ranger(jeton, { ...progression(1), version: 2 })).statut).toBe(400);
    expect((await m.ranger(jeton, { ...progression(1), etoiles: [4] })).statut).toBe(400);
    await m.depot.enregistrerJeu(
      'cannon',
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
