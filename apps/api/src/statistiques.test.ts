import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  CreerCompteReponseSchema,
  StatistiquesSchema,
  type JeuANiveaux,
  type PartieFinie,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const partie = (jeu: JeuANiveaux, niveau: string, gagne: boolean, jour = '2026-12-12') =>
  ({ id: crypto.randomUUID(), jeu, niveau, gagne, jour }) satisfies PartieFinie;

/** Samedi 12 décembre 2026 : Zoé est admin, Tom non. */
async function monde() {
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
  m.depot.joueurs.get(zoe.id)!.admin = true;
  const noter = (jeton: string, parties: unknown) =>
    appeler(m.app, 'POST', '/api/parties', { jeton, corps: { parties } });
  const lire = async (jours: number) =>
    StatistiquesSchema.parse(
      (
        await appeler(m.app, 'GET', `/api/admin/statistiques?jours=${jours}`, {
          jeton: zoe.jeton,
        })
      ).corps,
    );
  return { ...m, zoe, tom, noter, lire };
}

describe('statistiques', () => {
  it('réservées à l’admin ; noter demande un compte', async () => {
    const m = await monde();
    const adresse = '/api/admin/statistiques?jours=7';
    expect((await appeler(m.app, 'GET', adresse)).statut).toBe(401);
    expect((await appeler(m.app, 'GET', adresse, { jeton: m.tom.jeton })).statut).toBe(403);
    expect((await appeler(m.app, 'POST', '/api/parties', { corps: {} })).statut).toBe(401);
    const autre = '/api/admin/statistiques?jours=365';
    expect((await appeler(m.app, 'GET', autre, { jeton: m.zoe.jeton })).statut).toBe(400);
  });

  it('dit où l’on bloque, sans aucun nom ; une partie renvoyée ne compte qu’une fois', async () => {
    const m = await monde();
    const rates = [1, 2, 3].map(() => partie('guard', '4', false));
    await m.noter(m.tom.jeton, rates);
    await m.noter(m.tom.jeton, rates);
    await m.noter(m.zoe.jeton, [partie('guard', '4', false), partie('guard', '4', true)]);
    expect(await m.lire(7)).toEqual({
      joueurs: 2,
      gagnes: 1,
      jeux: { guard: 2 },
      bloques: [{ jeu: 'guard', niveau: '4', joueurs: 2, bloques: 1, pasGagne: 1 }],
    });
  });

  it('dans Popcorn Machine, tâtonner n’est pas bloquer', async () => {
    const m = await monde();
    const rater = (n: number) => Array.from({ length: n }, () => partie('machine', '9', false));
    await m.noter(m.tom.jeton, rater(9));
    expect((await m.lire(7)).bloques).toEqual([]);
    await m.noter(m.tom.jeton, rater(1));
    expect((await m.lire(7)).bloques).toHaveLength(1);
  });

  it('7 ou 30 jours ; oublie après un mois ; jamais dans le futur', async () => {
    const m = await monde();
    await m.noter(m.tom.jeton, [
      partie('pop', '1', true, '2026-10-01'),
      partie('pop', '2', true, '2026-12-05'),
      partie('pop', '3', true, '2026-12-06'),
      partie('pop', '4', true, '2031-01-01'),
    ]);
    expect((await m.lire(7)).gagnes).toBe(2);
    expect((await m.lire(30)).gagnes).toBe(3);
    expect(m.depot.parties.map((p) => p.jour)).toEqual(['2026-12-05', '2026-12-06', '2026-12-12']);
  });

  it('écarte un niveau inventé ou une date absurde, et garde le reste', async () => {
    const m = await monde();
    const r = await m.noter(m.tom.jeton, [
      partie('metal', 'motbete', false),
      partie('pop', '0', true),
      partie('guard', '99999', true),
      partie('pop', '1', true, '0000-01-01'),
      partie('metal', 'potager', true),
    ]);
    expect(r.statut).toBe(200);
    expect(m.depot.parties.map((p) => p.niveau)).toEqual(['potager']);
  });

  it('refuse ce qui n’est pas une partie', async () => {
    const m = await monde();
    const bonne = partie('pop', '1', true);
    for (const parties of [
      [],
      [{ ...bonne, jeu: 'farm' }],
      [{ ...bonne, niveau: 'a b' }],
      [{ ...bonne, jour: 'hier' }],
      Array.from({ length: 51 }, () => partie('pop', '1', true)),
    ])
      expect((await m.noter(m.tom.jeton, parties)).statut).toBe(400);
  });
});
