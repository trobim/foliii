import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Hasard,
  jouerTir,
  rejouerDuel,
  viser,
  type Fait,
  type TirDuel,
} from '@foliii/cannon/regles';
import { creerFerme } from '@foliii/game-core';
import {
  AttenteDefisSchema,
  CreerCompteReponseSchema,
  DuelCannonSchema,
  DuelsCannonSchema,
  type DuelCannon,
  type TirCannon,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const JOUR = 24 * 60 * 60 * 1000;
const TIR: TirCannon = { sorte: 'boulet', angle: 1.2, force: 0.5 };

async function troisJoueurs() {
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
  const max = await creer('Max', 'GGGG-HHHH-JJJJ');
  const [a, b] = [zoe.id, tom.id].sort() as [string, string];
  m.depot.amities.set(`${a}|${b}`, { a, b, demandeur: a, etat: 'amis' });
  type J = typeof zoe;
  const demander = (qui: J, methode: string, suite: string, corps?: unknown) =>
    appeler(m.app, methode, `/api/cannon/duels${suite}`, { jeton: qui.jeton, corps });
  const lire = async (qui: J, ami: J) =>
    DuelCannonSchema.parse((await demander(qui, 'GET', `/${ami.id}`)).corps);
  const defier = async (qui: J, ami: J) =>
    DuelCannonSchema.parse((await demander(qui, 'POST', `/${ami.id}`)).corps);
  const tirer = (qui: J, ami: J, d: DuelCannon, tir: TirDuel = TIR) =>
    demander(qui, 'POST', `/${ami.id}/tirs`, { numero: d.numero, rang: d.duel!.tirs.length, tir });
  const tour = async (qui: J, ami: J) => tirer(qui, ami, await lire(qui, ami));
  const liste = async (qui: J) =>
    DuelsCannonSchema.parse((await demander(qui, 'GET', '')).corps).duels;
  return { ...m, zoe, tom, max, demander, lire, defier, tirer, tour, liste };
}
type Monde = Awaited<ReturnType<typeof troisJoueurs>>;

/** Joue jusqu'à la cloche, chacun de son côté ; rend qui a fait le dernier tir. */
async function finir(m: Monde): Promise<'zoe' | 'tom'> {
  const h = new Hasard(12);
  for (let i = 0; i < 80; i++) {
    const d = await m.lire(m.zoe, m.tom);
    const qui = d.etat === 'moi' ? 'zoe' : 'tom';
    const p = rejouerDuel(d.duel!, d.duel!.tirs)!;
    const tir = viser(p, p.tour, 0.6, h);
    expect((await m.tirer(m[qui], qui === 'zoe' ? m.tom : m.zoe, d, tir)).statut).toBe(200);
    jouerTir(p, tir);
    if (p.phase === 'fini') return qui;
  }
  throw new Error('le duel ne finit pas');
}

// Toujours les mêmes terrains : sur certains, un tir coince un canon, ou ne touche jamais rien.
let graine = 0;
beforeEach(() => {
  graine = 1233;
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((t) => {
    (t as Uint32Array)[0] = ++graine * 2;
    return t;
  });
});
afterEach(() => vi.restoreAllMocks());

describe('/api/cannon/duels', () => {
  it('sans session : 401', async () => {
    const { app } = mondeDeTest();
    expect((await appeler(app, 'GET', '/api/cannon/duels')).statut).toBe(401);
    expect((await appeler(app, 'POST', '/api/cannon/duels/x/tirs')).statut).toBe(401);
    expect((await appeler(app, 'POST', '/api/cannon/pouls')).statut).toBe(401);
  });

  it('entre amis seulement', async () => {
    const m = await troisJoueurs();
    expect(await m.liste(m.zoe)).toEqual([
      { id: m.tom.id, pseudo: 'Tom', moi: 0, lui: 0, etat: 'libre', dernier: 'debut', ici: null },
    ]);
    expect(await m.liste(m.max)).toEqual([]);
    for (const suite of [`/${m.max.id}`, `/${m.zoe.id}`, '/nimporte'])
      for (const methode of ['GET', 'POST'])
        expect((await m.demander(m.zoe, methode, suite)).corps).toEqual({ erreur: 'pasAmis' });
    expect((await m.demander(m.zoe, 'POST', `/${m.max.id}/vu`)).statut).toBe(403);
    const corps = { numero: 1, rang: 0, tir: TIR };
    expect((await m.demander(m.zoe, 'POST', `/${m.max.id}/tirs`, corps)).statut).toBe(403);
  });

  it('chacun son tour, avec les couleurs de son château', async () => {
    const m = await troisJoueurs();
    m.depot.jeux.set(`cannon|${m.tom.id}`, {
      ...{ revision: 1, gagnes: 0, points: 0, semaine: 0, lundi: null },
      progression: {
        ...{ version: 1, etoiles: [], gagnees: 0, equipe: ['mimou'], cadeau: 0 },
        ameliorations: { murs: 5, taille: 4, canon: 4, munitions: 4 },
        style: { toit: 4, murs: 2, canon: 5 },
        styles: ['toit-4'],
      },
    });
    const d = await m.defier(m.zoe, m.tom);
    // Tom a le plus grand château : les deux jouent avec, et avec ses deux amis.
    expect(d.duel).toMatchObject({
      ...{ fort: 1, equipe: ['mimou', 'popcorn'] },
      chateau: { murs: 5, taille: 4, canon: 4, munitions: 4, canons: 0 },
    });
    // Seules ses couleurs payées se voient.
    const uni = { drapeau: 0, toit: 0, murs: 0, canon: 0 };
    expect(d.duel!.styles).toEqual([uni, { ...uni, toit: 4, murs: 2 }]);
    expect(d).toMatchObject({ etat: 'moi', numero: 1, duel: { camp: 0, tirs: [] } });
    expect(Object.keys(d.duel!).sort()).toEqual([
      ...['camp', 'chateau', 'equipe', 'fort', 'graine', 'styles', 'tirs'],
    ]);
    // Tom défie au même moment : il retrouve le même duel, où il attend.
    expect(await m.defier(m.tom, m.zoe)).toMatchObject({ etat: 'lui', numero: 1 });
    expect((await m.tirer(m.tom, m.zoe, d)).corps).toEqual({ erreur: 'conflit' });
    expect((await m.tirer(m.zoe, m.tom, d)).corps).toMatchObject({ etat: 'lui' });
    // La réponse s'est perdue : le même tir renvoyé ne compte pas deux fois ; un autre, non.
    expect((await m.tirer(m.zoe, m.tom, d)).statut).toBe(200);
    expect((await m.tirer(m.zoe, m.tom, d, { ...TIR, force: 0.9 })).statut).toBe(409);
    expect(await m.lire(m.tom, m.zoe)).toMatchObject({
      ...{ etat: 'moi', dernier: 'defi' },
      duel: { camp: 1, tirs: [TIR] },
    });
    expect((await m.liste(m.tom))[0]).toMatchObject({ etat: 'moi' });
  });

  it('sur la page des jeux, seul ce que fait l’ami est nouveau', async () => {
    const m = await troisJoueurs();
    const attente = async (qui: typeof m.zoe) =>
      AttenteDefisSchema.parse(
        (await appeler(m.app, 'GET', '/api/defis', { jeton: qui.jeton })).corps,
      ).defis;
    await m.defier(m.zoe, m.tom);
    expect(await attente(m.zoe)).toMatchObject([{ jeu: 'cannon', etat: 'moi', depuis: 0 }]);
    m.avancer(1000);
    await m.tour(m.zoe, m.tom);
    expect(await attente(m.tom)).toMatchObject([
      { jeu: 'cannon', etat: 'moi', depuis: m.horloge() },
    ]);
  });

  it('le plus grand château sert aux deux, qui que ce soit qui défie, sans dépasser la boutique', async () => {
    const m = await troisJoueurs();
    // Deux débutants : leurs châteaux se valent, il n'est à personne.
    expect((await m.defier(m.zoe, m.tom)).duel!.fort).toBeUndefined();
    m.avancer(3 * JOUR + 1000);
    m.depot.jeux.set(`cannon|${m.tom.id}`, {
      ...{ revision: 1, gagnes: 0, points: 0, semaine: 0, lundi: null },
      progression: {
        ...{ version: 1, etoiles: [], gagnees: 0, equipe: ['poupi', 'mimou'], cadeau: 0 },
        ameliorations: { murs: 3, taille: 900, canon: 0, munitions: 0, canons: 50 },
      },
    });
    const d = await m.defier(m.tom, m.zoe);
    expect(d.duel).toMatchObject({ fort: 0, equipe: ['poupi', 'mimou'] });
    expect(d.duel!.chateau).toMatchObject({ murs: 3, taille: 8, canons: 2 });
  });

  it('refuse un tir impossible', async () => {
    const m = await troisJoueurs();
    const d = await m.defier(m.zoe, m.tom);
    for (const tir of [
      { ...TIR, force: 1.2 },
      { ...TIR, angle: 1.9 },
      { ...TIR, force: 0.05 },
      { ...TIR, touche: { pas: 3, x: 1, y: 1 } },
    ])
      expect((await m.tirer(m.zoe, m.tom, d, tir)).corps).toEqual({ erreur: 'partieInvalide' });
    expect((await m.lire(m.zoe, m.tom)).duel!.tirs).toEqual([]);
  });

  it('deux tirs au même instant : un seul compte', async () => {
    const m = await troisJoueurs();
    const d = await m.defier(m.zoe, m.tom);
    m.depot.avantEcritureDuel = () => m.tirer(m.zoe, m.tom, d, { ...TIR, force: 0.4 });
    expect((await m.tirer(m.zoe, m.tom, d)).statut).toBe(409);
    expect((await m.lire(m.zoe, m.tom)).duel!.tirs).toHaveLength(1);
  });

  it('la cloche sonne : le score reste, l’autre voit la fin même après la revanche', async () => {
    const m = await troisJoueurs();
    await m.defier(m.zoe, m.tom);
    const dernier = await finir(m);
    const [lui, autre] = dernier === 'zoe' ? [m.zoe, m.tom] : [m.tom, m.zoe];
    const chezLui = await m.lire(lui, autre);
    expect(chezLui).toMatchObject({ etat: 'libre', fin: null });
    expect(chezLui.moi + chezLui.lui).toBe(1);
    const chezAutre = await m.lire(autre, lui);
    expect(chezAutre).toMatchObject({ etat: 'fini', moi: chezLui.lui, lui: chezLui.moi });
    expect(chezAutre.fin!.tirs).toEqual(chezLui.duel!.tirs);

    const revanche = await m.defier(lui, autre);
    // Même si l'autre redit au même instant ce qu'il a vu, le tir n'est pas perdu.
    const avant = structuredClone(m.depot.duelsCannon);
    m.depot.avantEcritureDuel = () => m.demander(autre, 'POST', `/${lui.id}/vu`);
    expect((await m.tirer(lui, autre, revanche)).statut).toBe(200);
    expect(await m.lire(autre, lui)).toMatchObject({ etat: 'moi', duel: { tirs: [TIR] } });
    m.depot.duelsCannon = avant;
    await m.tour(lui, autre);
    const apres = await m.lire(autre, lui);
    expect(apres).toMatchObject({ etat: 'fini', numero: 2, duel: { tirs: [TIR] } });
    expect(apres.fin).toEqual(chezAutre.fin);
    expect((await m.demander(autre, 'POST', `/${lui.id}/vu`)).corps).toMatchObject({
      ...{ etat: 'moi', dernier: 'defi', fin: null },
    });
  }, 30_000);

  it('un mur seulement fêlé, ou réparé aussitôt, compte comme touché', async () => {
    const m = await troisJoueurs();
    const h = new Hasard(3);
    await m.defier(m.zoe, m.tom);
    let abimes = 0;
    // S'il tire plusieurs fois de suite, un seul tir réussi suffit.
    let touche = false;
    for (let i = 0; i < 40 && abimes < 3; i++) {
      const d = await m.lire(m.zoe, m.tom);
      if (!d.duel || !['moi', 'lui'].includes(d.etat)) {
        await m.defier(m.zoe, m.tom);
        touche = false;
        continue;
      }
      const [qui, lui] = d.etat === 'moi' ? [m.zoe, m.tom] : [m.tom, m.zoe];
      const p = rejouerDuel(d.duel, d.duel.tirs)!;
      const camp = p.tour;
      const tir = viser(p, camp, 0.2, h);
      const faits: Fait[] = [];
      jouerTir(p, tir, faits);
      await m.tirer(qui, lui, d, tir);
      touche ||= faits.some(
        (f) => (f.quoi === 'casse' || f.quoi === 'fele') && f.bloc.camp !== camp,
      );
      if (p.phase === 'fini' || p.tour === camp) continue;
      if (p.tirs[p.tour] > 0) {
        if (touche) abimes++;
        expect((await m.lire(lui, qui)).dernier).toBe(touche ? 'touche' : 'rate');
      }
      touche = false;
    }
    expect(abimes).toBeGreaterThan(0);
  });

  it('trois jours sans réponse : le duel s’arrête, personne ne perd', async () => {
    const m = await troisJoueurs();
    await m.defier(m.zoe, m.tom);
    await m.tour(m.zoe, m.tom);
    m.avancer(3 * JOUR - 1000);
    expect((await m.liste(m.tom))[0]!.etat).toBe('moi');
    m.avancer(2000);
    expect((await m.liste(m.tom))[0]).toMatchObject({ etat: 'libre', moi: 0, lui: 0 });
    expect((await m.tirer(m.tom, m.zoe, await m.lire(m.tom, m.zoe))).statut).toBe(409);
    expect(await m.defier(m.tom, m.zoe)).toMatchObject({ etat: 'moi', numero: 2 });
  });

  it('prévient l’ami, sauf s’il a le duel sous les yeux', async () => {
    const m = await troisJoueurs();
    const vues: unknown[] = [];
    m.depot.deposerNotification = async (qui, genre, etiquette, message) =>
      void vues.push([qui, genre, etiquette, message.titre, message.valeurs, message.adresse]);
    await m.defier(m.zoe, m.tom);
    expect(vues).toEqual([]);
    await m.tour(m.zoe, m.tom);
    const pour = [m.tom.id];
    const quoi = ['{pseudo} te défie !', { pseudo: 'Zoe' }, '/cannon/#duels'];
    expect(vues).toEqual([[pour, 'amis', `defi:${m.zoe.id}`, ...quoi]]);
    // Zoe regarde le duel : le tir de Tom arrive tout seul sur son écran.
    await m.lire(m.zoe, m.tom);
    m.avancer(5000);
    // Après le premier tir du duel, chacun en fait deux de suite.
    await m.tour(m.tom, m.zoe);
    await m.tour(m.tom, m.zoe);
    expect(vues).toHaveLength(1);
    m.avancer(60_000);
    await m.tour(m.zoe, m.tom);
    // Encore à Zoe : rien à dire à Tom.
    expect(vues).toHaveLength(1);
    await m.tour(m.zoe, m.tom);
    expect((vues.at(-1) as unknown[]).slice(0, 4)).toEqual([
      ...[[m.tom.id], 'amis'],
      ...[`tir:${m.zoe.id}`, '{pseudo} a tiré'],
    ]);
  });
});
