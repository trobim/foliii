import { joursAvant } from './classement.ts';
import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  CodeEssayeSchema,
  CreerCompteReponseSchema,
  LienParentsSchema,
  PageParentsSchema,
  TempsReponseSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const TABLETTE = '00000000-0000-4000-8000-000000000001';
const TELEPHONE = '00000000-0000-4000-8000-000000000002';
const JOUR = '2026-12-12';
const MINUTE = 60_000;

/** Samedi 12 décembre 2026, 16 h à Zurich : Zoé est admin, Tom joue. */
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
  const noter = async (appareil: string, lignes: unknown[], jour = JOUR) =>
    TempsReponseSchema.parse(
      (
        await appeler(m.app, 'POST', '/api/temps', {
          jeton: tom.jeton,
          corps: { appareil, jour, lignes },
        })
      ).corps,
    );
  const lien = async (methode: string, jeton = zoe.jeton) =>
    appeler(m.app, methode, `/api/admin/joueurs/${tom.id}/parents`, { jeton });
  const creerLien = async () => LienParentsSchema.parse((await lien('PUT')).corps).jeton!;
  const parents = (jeton: string, methode = 'GET', quoi = '', corps?: unknown) =>
    appeler(m.app, methode, `/api/parents${quoi}`, {
      entetes: { Authorization: `Parents ${jeton}` },
      ...(corps === undefined ? {} : { corps }),
    });
  return { ...m, zoe, tom, noter, lien, creerLien, parents };
}
const ligne = (jeu: string, secondes: number, jour = JOUR) => ({ jour, jeu, secondes });

describe('temps de jeu', () => {
  it('garde le total de chaque appareil, sans compter deux fois', async () => {
    const m = await monde();
    await m.noter(TABLETTE, [ligne('pop', 600)]);
    await m.noter(TABLETTE, [ligne('pop', 600), ligne('farm', 60)]);
    // Un vieux total qui arrive en retard ne fait rien reculer.
    await m.noter(TABLETTE, [ligne('pop', 300)]);
    const r = await m.noter(TELEPHONE, [ligne('pop', 120)]);
    expect(r).toEqual({ maintenant: m.horloge(), ailleurs: 660, regles: null });
    expect((await m.noter(TABLETTE, [])).ailleurs).toBe(120);
  });

  it('écarte les jours trop vieux ou futurs, refuse le reste', async () => {
    const m = await monde();
    await m.noter(TABLETTE, [
      ligne('pop', 60, '2026-10-01'),
      ligne('pop', 60, '2026-12-13'),
      ligne('pop', 60, '2027-01-01'),
    ]);
    expect(m.depot.temps.map((l) => l.jour)).toEqual(['2026-12-13']);
    const corps = { appareil: TABLETTE, jour: JOUR, lignes: [ligne('triche', 5)] };
    const r = await appeler(m.app, 'POST', '/api/temps', { jeton: m.tom.jeton, corps });
    expect(r.statut).toBe(400);
    expect((await appeler(m.app, 'POST', '/api/temps', { corps })).statut).toBe(401);
  });
});

describe('le lien des parents', () => {
  it('se crée une fois, seulement par l’admin, et ne se dit jamais à l’enfant', async () => {
    const m = await monde();
    expect((await m.lien('GET', m.tom.jeton)).statut).toBe(403);
    expect((await m.lien('PUT', m.tom.jeton)).statut).toBe(403);
    expect((await m.lien('GET')).corps).toEqual({ jeton: null });
    const jeton = await m.creerLien();
    expect(await m.creerLien()).toBe(jeton);
    expect(JSON.stringify(await m.noter(TABLETTE, []))).not.toContain(jeton);
  });

  it('montre le temps et les amis de cet enfant', async () => {
    const m = await monde();
    await m.depot.lierAmis(m.tom.id, m.zoe.id, 30);
    await m.noter(TABLETTE, [ligne('pop', 600)]);
    await m.noter(TELEPHONE, [ligne('pop', 60), ligne('metal', 30)]);
    const page = PageParentsSchema.parse((await m.parents(await m.creerLien())).corps);
    expect(page.pseudo).toBe('Tom');
    expect(page.temps).toEqual([ligne('pop', 660), ligne('metal', 30)]);
    expect(page.amis.map((a) => a.pseudo)).toEqual(['Zoe']);
  });

  it('un mauvais secret, le jeton de l’enfant ou un lien coupé n’ouvrent rien', async () => {
    const m = await monde();
    const jeton = await m.creerLien();
    await m.parents(jeton, 'PUT', '/limites', { semaine: 45, weekend: 90, calme: null });
    expect((await m.parents('A'.repeat(24))).statut).toBe(404);
    expect((await m.parents('x')).statut).toBe(404);
    expect((await appeler(m.app, 'GET', '/api/parents', { jeton: m.tom.jeton })).statut).toBe(404);
    expect((await m.lien('DELETE')).statut).toBe(200);
    expect((await m.parents(jeton)).statut).toBe(404);
    const limites = { semaine: null, weekend: null, calme: null };
    expect((await m.parents(jeton, 'PUT', '/limites', limites)).statut).toBe(404);
    expect((await m.parents(jeton, 'POST', '/plus', { minutes: 15 })).statut).toBe(404);
    // Les limites s'en vont avec le lien.
    expect((await m.noter(TABLETTE, [])).regles).toBeNull();
    expect(await m.creerLien()).not.toBe(jeton);
  });
});

describe('limites', () => {
  it('arrivent chez l’enfant ; seuls les choix proposés passent', async () => {
    const m = await monde();
    const jeton = await m.creerLien();
    const limites = { semaine: 45, weekend: null, calme: { debut: 20, fin: 7 } };
    expect((await m.parents(jeton, 'PUT', '/limites', limites)).statut).toBe(200);
    expect((await m.noter(TABLETTE, [])).regles).toEqual({
      ...limites,
      plus: null,
      demande: false,
      code: false,
    });
    for (const mauvais of [
      { ...limites, semaine: 7 },
      { ...limites, calme: { debut: 3, fin: 7 } },
      { ...limites, weekend: -5 },
    ])
      expect((await m.parents(jeton, 'PUT', '/limites', mauvais)).statut).toBe(400);
  });

  it('« aujourd’hui » est celui des parents, à un jour près', async () => {
    const m = await monde();
    const jeton = await m.creerLien();
    const donner = async (jour: string) => {
      const r = await m.parents(jeton, 'POST', '/plus', { minutes: 15, jour });
      return PageParentsSchema.parse(r.corps).regles.plus?.jour;
    };
    for (const n of [1, 0, -1]) expect(await donner(joursAvant(JOUR, n))).toBe(joursAvant(JOUR, n));
    expect(await donner(joursAvant(JOUR, 2))).toBe(JOUR);
    expect(await donner(joursAvant(JOUR, -9))).toBe(JOUR);
  });

  it('l’enfant demande, les parents répondent', async () => {
    const m = await monde();
    const demander = () => appeler(m.app, 'POST', '/api/temps/demande', { jeton: m.tom.jeton });
    expect((await demander()).statut).toBe(404);
    const jeton = await m.creerLien();
    expect((await demander()).statut).toBe(200);
    const lire = async () => PageParentsSchema.parse((await m.parents(jeton)).corps).regles;
    expect((await lire()).demande).toBe(true);
    expect((await m.parents(jeton, 'POST', '/plus', { minutes: 20 })).statut).toBe(400);
    await m.parents(jeton, 'POST', '/plus', { minutes: 15 });
    await m.parents(jeton, 'POST', '/plus', { minutes: 30 });
    expect((await m.noter(TABLETTE, [])).regles).toMatchObject({
      plus: { jour: JOUR, minutes: 45, jusqua: m.horloge() + 45 * MINUTE },
      demande: false,
    });
    await demander();
    m.avancer(24 * 60 * MINUTE);
    expect((await lire()).demande).toBe(false);
  });
});

describe('code des parents', () => {
  const avecCode = async () => {
    const m = await monde();
    const appel = (methode: string, code: string) =>
      appeler(m.app, methode, '/api/compte/parents', { jeton: m.tom.jeton, corps: { code } });
    const essayer = async (code: string) =>
      CodeEssayeSchema.parse((await appel('POST', code)).corps);
    return { ...m, appel, essayer };
  };

  it('choisi à la création du compte, il ouvre la page des parents', async () => {
    const m = await avecCode();
    expect((await m.appel('POST', '1234')).statut).toBe(404);
    expect((await m.appel('PUT', '12a4')).statut).toBe(400);
    const cree = await m.appel('PUT', '1234');
    expect(cree.statut).toBe(201);
    const { jeton } = LienParentsSchema.parse(cree.corps);
    expect((await m.parents(jeton!)).statut).toBe(200);
    expect((await m.noter(TABLETTE, [])).regles?.code).toBe(true);
    expect(await m.essayer('1234')).toEqual({ jeton, bloque: false });
    // Rechargé avant d'avoir vu le lien : le même code le rend.
    expect(await m.appel('PUT', '1234')).toMatchObject({ statut: 200, corps: { jeton } });
    // Une seule fois : l'enfant ne remplace pas ses parents.
    expect((await m.appel('PUT', '9999')).statut).toBe(409);
    expect(m.depot.codesParents.get(m.tom.id)!.code).not.toContain('1234');
  });

  it('trop tard pour un compte déjà ancien', async () => {
    const m = await avecCode();
    m.depot.creations.set(m.tom.id, m.horloge() - 61 * MINUTE);
    expect((await m.appel('PUT', '1234')).statut).toBe(409);
  });

  it('cinq erreurs, et même le bon code attend un quart d’heure', async () => {
    const m = await avecCode();
    await m.appel('PUT', '1234');
    for (let i = 0; i < 4; i++)
      expect(await m.essayer('0000')).toEqual({ jeton: null, bloque: false });
    expect(await m.essayer('0000')).toEqual({ jeton: null, bloque: true });
    expect(await m.essayer('1234')).toEqual({ jeton: null, bloque: true });
    m.avancer(16 * MINUTE);
    expect((await m.essayer('1234')).jeton).not.toBeNull();
  });

  it('se choisit et se change aussi depuis la page des parents, et part avec le lien', async () => {
    const m = await avecCode();
    const jeton = await m.creerLien();
    expect((await m.appel('POST', '1234')).statut).toBe(404);
    const r = await m.parents(jeton, 'PUT', '/code', { code: '4321' });
    expect(PageParentsSchema.parse(r.corps).regles.code).toBe(true);
    expect((await m.essayer('4321')).jeton).toBe(jeton);
    expect((await m.parents('A'.repeat(24), 'PUT', '/code', { code: '4321' })).statut).toBe(404);
    await m.lien('DELETE');
    expect((await m.appel('POST', '4321')).statut).toBe(404);
  });
});
