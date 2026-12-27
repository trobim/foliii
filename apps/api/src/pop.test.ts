import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import { BOUQUET_POP, LOTS_POP } from '@foliii/content';
import {
  ClassementPopSchema,
  CreerCompteReponseSchema,
  EtatPopSchema,
  FLEURS_PAR_BOUQUET,
  type ProgressionPop,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

/** L'avatar tiré de l'identifiant, au hasard dans ces essais. */
const AVATAR = expect.stringMatching(/^feutrine-/);

const JOUR = 24 * 60 * 60 * 1000;
const progression = (scores: number[], graines = scores.map(() => 1)): ProgressionPop => ({
  version: 1,
  niveau: scores.length + 1,
  graines,
  scores,
  echecs: 0,
});

/** Samedi 12 décembre 2026, 16 h à Zurich. */
async function deuxJoueurs() {
  const m = mondeDeTest();
  const creer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    return CreerCompteReponseSchema.parse(r.corps).session.accessToken;
  };
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
  const appel = (jeton: string, methode: string, fin: string, corps?: unknown) =>
    appeler(m.app, methode, `/api/pop/${fin}`, { jeton, corps });
  const etat = async (...a: Parameters<typeof appel>) => {
    const r = await appel(...a);
    expect(r.statut).toBe(200);
    return EtatPopSchema.parse(r.corps);
  };
  const ranger = (jeton: string, p: ProgressionPop) =>
    etat(jeton, 'PUT', 'progression', { progression: p });
  const classement = async (jeton: string) =>
    ClassementPopSchema.parse((await appel(jeton, 'GET', 'classement')).corps).lignes;
  const devenirAmis = async () => {
    const id = async (cle: string) => (await m.depot.joueurParCle(cle))!.id;
    const [a, b] = [await id('zoe'), await id('tom')];
    await m.depot.demanderAmi(a, 'tom', '2026-12-12', 9, 9, 9);
    await m.depot.accepterAmi(b, a, 9);
  };
  return { ...m, zoe, tom, appel, etat, ranger, classement, devenirAmis };
}

describe('/api/pop', () => {
  it('sans session : 401 partout', async () => {
    const m = mondeDeTest();
    for (const [methode, fin] of [
      ['GET', 'moi'],
      ['PUT', 'progression'],
      ['POST', 'loto'],
      ['POST', 'puzzle'],
      ['POST', 'gouter'],
      ['GET', 'classement'],
    ] as const)
      expect((await appeler(m.app, methode, `/api/pop/${fin}`)).statut).toBe(401);
  });

  it('un joueur neuf : rien de sauvegardé, le loto attend', async () => {
    const m = await deuxJoueurs();
    expect(await m.etat(m.zoe, 'GET', 'moi')).toEqual({
      jour: '2026-12-12',
      progression: null,
      bonus: 0,
      gouters: 0,
      fleurs: 0,
      loto: null,
      puzzle: 0,
    });
  });

  it('deux appareils : le meilleur de chaque niveau, dans les deux sens', async () => {
    const m = await deuxJoueurs();
    await m.ranger(m.zoe, progression([5000, 9000], [1, 3]));
    const e = await m.ranger(m.zoe, progression([7000], [2]));
    expect(e.progression).toEqual(progression([7000, 9000], [2, 3]));
    expect((await m.etat(m.tom, 'GET', 'moi')).progression).toBeNull();
  });

  it('un autre appareil écrit au même moment : rien ne se perd', async () => {
    const m = await deuxJoueurs();
    m.depot.avantEcriturePop = () => m.ranger(m.zoe, progression([1000, 2000]));
    const e = await m.ranger(m.zoe, progression([4000]));
    expect(e.progression?.scores).toEqual([4000, 2000]);
    expect((await m.classement(m.zoe))[0]?.toujours).toBe(6000);
  });

  it('refuse une progression bancale ou un score absurde', async () => {
    const m = await deuxJoueurs();
    for (const p of [
      { ...progression([10]), niveau: 5 },
      progression([1e9]),
      progression([10], [4]),
    ])
      expect((await m.appel(m.zoe, 'PUT', 'progression', { progression: p })).statut).toBe(400);
  });

  it('le loto : un cadeau par jour, le même si on rouvre', async () => {
    const m = await deuxJoueurs();
    const e = await m.etat(m.zoe, 'POST', 'loto');
    const { gain, bouquet } = e.loto!;
    expect(LOTS_POP).toContainEqual(expect.objectContaining(gain));
    expect(bouquet).toBeNull();
    expect(e).toMatchObject({ bonus: gain.points, gouters: gain.gouters, fleurs: 1 });
    expect(await m.etat(m.zoe, 'POST', 'loto')).toEqual(e);
    m.avancer(JOUR);
    expect((await m.etat(m.zoe, 'GET', 'moi')).loto).toBeNull();
  });

  it('la guirlande : le bouquet à la septième fleur, même après des jours manqués', async () => {
    const m = await deuxJoueurs();
    for (let k = 1; k < FLEURS_PAR_BOUQUET; k++) {
      expect((await m.etat(m.zoe, 'POST', 'loto')).loto?.bouquet).toBeNull();
      m.avancer(3 * JOUR);
    }
    const avant = await m.etat(m.zoe, 'GET', 'moi');
    const e = await m.etat(m.zoe, 'POST', 'loto');
    expect(e.loto?.bouquet).toEqual(BOUQUET_POP);
    expect(e.gouters).toBe(avant.gouters + e.loto!.gain.gouters + BOUQUET_POP.gouters);
    expect(e.bonus).toBe(avant.bonus + e.loto!.gain.points + BOUQUET_POP.points);
  });

  it('les goûters se mangent un par un, jamais en dessous de zéro', async () => {
    const m = await deuxJoueurs();
    const manger = (reserve: number) => m.appel(m.zoe, 'POST', 'gouter', { reserve });
    expect((await manger(2)).statut).toBe(409);
    expect((await manger(0)).statut).toBe(400);
    let gouters = 0;
    while (gouters === 0) {
      ({ gouters } = await m.etat(m.zoe, 'POST', 'loto'));
      m.avancer(JOUR);
    }
    // La réponse s'est perdue et le jeu redemande : un seul est mangé.
    for (let essai = 0; essai < 2; essai++)
      expect((await manger(gouters)).corps).toMatchObject({ gouters: gouters - 1 });
  });

  it('le puzzle : le meilleur score du jour, et celui d’hier passé minuit', async () => {
    const m = await deuxJoueurs();
    const jouer = (jour: string, score: number) => m.etat(m.zoe, 'POST', 'puzzle', { jour, score });
    await jouer('2026-12-12', 8000);
    expect(await jouer('2026-12-12', 5000)).toMatchObject({ puzzle: 8000, bonus: 8000 });
    expect(await jouer('2026-12-12', 9000)).toMatchObject({ puzzle: 9000, bonus: 9000 });
    expect(await jouer('2026-12-13', 9000)).toMatchObject({ bonus: 9000 });
    m.avancer(JOUR);
    expect(await jouer('2026-12-12', 9500)).toMatchObject({ puzzle: 0, bonus: 9500 });
    m.avancer(JOUR);
    expect(await jouer('2026-12-12', 20_000)).toMatchObject({ bonus: 9500 });
  });

  it('le classement : moi et mes amis ; la semaine repart le lundi', async () => {
    const m = await deuxJoueurs();
    await m.ranger(m.zoe, progression([5000]));
    await m.ranger(m.tom, progression([6000]));
    expect((await m.classement(m.zoe)).map((l) => l.pseudo)).toEqual(['Zoe']);
    await m.devenirAmis();
    // Dimanche : même semaine. Un niveau rejoué ne compte que ce qu'il ajoute.
    m.avancer(JOUR);
    await m.ranger(m.zoe, progression([7000]));
    expect(await m.classement(m.zoe)).toEqual([
      { pseudo: 'Zoe', avatar: AVATAR, moi: true, semaine: 7000, toujours: 7000, puzzle: 0 },
      { pseudo: 'Tom', avatar: AVATAR, moi: false, semaine: 6000, toujours: 6000, puzzle: 0 },
    ]);
    m.avancer(JOUR);
    await m.etat(m.tom, 'POST', 'puzzle', { jour: '2026-12-14', score: 3000 });
    expect(await m.classement(m.tom)).toEqual([
      { pseudo: 'Tom', avatar: AVATAR, moi: true, semaine: 3000, toujours: 9000, puzzle: 3000 },
      { pseudo: 'Zoe', avatar: AVATAR, moi: false, semaine: 0, toujours: 7000, puzzle: 0 },
    ]);
  });
});
