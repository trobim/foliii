import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  CreerCompteReponseSchema,
  DuelCannonSchema,
  DuelsCannonSchema,
  NouvellesCannonSchema,
  type PoulsCannon,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const VISEE = { sorte: 'boulet', angle: 1.1, force: 0.6 } as const;
const MENU: PoulsCannon = { ou: 'menu', avec: null, refus: null, visee: null, connu: null };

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
  const max = await creer('Max', 'GGGG-HHHH-JJJJ');
  type J = typeof zoe;
  const lier = (x: J, y: J) => {
    const [a, b] = [x.id, y.id].sort() as [string, string];
    m.depot.amities.set(`${a}|${b}`, { a, b, demandeur: a, etat: 'amis' });
  };
  lier(zoe, tom);
  const envoyer = (qui: J, p: Partial<PoulsCannon>) =>
    appeler(m.app, 'POST', '/api/cannon/pouls', { jeton: qui.jeton, corps: { ...MENU, ...p } });
  const pouls = async (qui: J, p: Partial<PoulsCannon> = {}) =>
    NouvellesCannonSchema.parse((await envoyer(qui, p)).corps);
  const ici = async (qui: J) =>
    DuelsCannonSchema.parse(
      (await appeler(m.app, 'GET', '/api/cannon/duels', { jeton: qui.jeton })).corps,
    ).duels.map((d) => d.ici);
  return { ...m, zoe, tom, max, lier, envoyer, pouls, ici };
}

describe('/api/cannon/pouls', () => {
  it('demande une session et un message en ordre', async () => {
    const m = await monde();
    expect((await appeler(m.app, 'POST', '/api/cannon/pouls', { corps: MENU })).statut).toBe(401);
    expect((await m.envoyer(m.zoe, { ou: 'lune' as 'menu' })).statut).toBe(400);
    expect((await m.envoyer(m.zoe, { visee: { ...VISEE, angle: 99 } })).statut).toBe(400);
  });

  it('le point vert s’éteint quand le jeu se ferme', async () => {
    const m = await monde();
    expect(await m.ici(m.zoe)).toEqual([null]);
    await m.pouls(m.tom);
    expect(await m.ici(m.zoe)).toEqual(['menu']);
    m.avancer(13_000);
    expect(await m.ici(m.zoe)).toEqual([null]);
    await m.pouls(m.tom, { ou: 'niveau' });
    m.avancer(13_000);
    expect(await m.ici(m.zoe)).toEqual(['niveau']);
    m.avancer(13_000);
    expect(await m.ici(m.zoe)).toEqual([null]);
  });

  it('invite un ami, qui vient ou dit « plus tard »', async () => {
    const m = await monde();
    await m.pouls(m.tom);
    const salle = { ou: 'salle', avec: m.tom.id } as const;
    const seule = await m.pouls(m.zoe, salle);
    expect(seule.lui).toMatchObject({ ou: 'menu', la: false, refuse: false });
    expect(seule.lui?.equipe).toEqual(['popcorn', 'chocolat']);
    expect((await m.pouls(m.tom)).invite).toEqual({ id: m.zoe.id, pseudo: 'Zoe' });
    await m.pouls(m.tom, { refus: m.zoe.id });
    expect((await m.pouls(m.zoe, salle)).lui?.refuse).toBe(true);
    await m.pouls(m.tom, { ou: 'salle', avec: m.zoe.id });
    expect((await m.pouls(m.zoe, salle)).lui).toMatchObject({ la: true, refuse: false });
    // Zoe s'en va : l'invitation avec elle.
    await m.pouls(m.zoe);
    expect((await m.pouls(m.tom)).invite).toBeNull();
  });

  it('rien ne se voit entre deux joueurs qui ne sont pas amis', async () => {
    const m = await monde();
    await m.pouls(m.max, { ou: 'salle', avec: m.zoe.id, visee: VISEE });
    const n = await m.pouls(m.zoe, { ou: 'duel', avec: m.max.id, connu: { numero: 0, tirs: 0 } });
    expect(n).toEqual({ invite: null, lui: null, duel: null });
    expect(await m.ici(m.zoe)).toEqual([null]);
  });

  it('la visée ne se montre qu’à l’ami avec qui on joue', async () => {
    const m = await monde();
    m.lier(m.zoe, m.max);
    await m.pouls(m.zoe, { ou: 'duel', avec: m.tom.id, visee: VISEE });
    expect((await m.pouls(m.tom, { ou: 'duel', avec: m.zoe.id })).lui).toMatchObject({
      la: true,
      visee: VISEE,
    });
    expect((await m.pouls(m.max, { ou: 'duel', avec: m.zoe.id })).lui).toMatchObject({
      la: false,
      visee: null,
    });
    // Pour Max, elle est prise ; pour Tom, elle l'attend.
    expect(await m.ici(m.max)).toEqual(['duel']);
    expect(await m.ici(m.tom)).toEqual(['menu']);
    m.avancer(8000);
    expect((await m.pouls(m.tom, { ou: 'duel', avec: m.zoe.id })).lui?.la).toBe(false);
  });

  it('redonne le duel seulement s’il a changé', async () => {
    const m = await monde();
    const adresse = `/api/cannon/duels/${m.tom.id}`;
    const { jeton } = m.zoe;
    const d = DuelCannonSchema.parse((await appeler(m.app, 'POST', adresse, { jeton })).corps);
    const attend = { ou: 'duel', avec: m.zoe.id, connu: { numero: d.numero, tirs: 0 } } as const;
    expect((await m.pouls(m.tom, attend)).duel).toBeNull();
    const corps = { numero: d.numero, rang: 0, tir: VISEE };
    expect((await appeler(m.app, 'POST', `${adresse}/tirs`, { jeton, corps })).statut).toBe(200);
    expect((await m.pouls(m.tom, attend)).duel?.duel?.tirs).toEqual([VISEE]);
    expect(
      (await m.pouls(m.tom, { ...attend, connu: { numero: d.numero, tirs: 1 } })).duel,
    ).toBeNull();
    // Trois jours sans tir : il s'est arrêté, il faut le dire.
    m.avancer(4 * 24 * 60 * 60 * 1000);
    expect(
      (await m.pouls(m.tom, { ...attend, connu: { numero: d.numero, tirs: 1 } })).duel?.etat,
    ).toBe('libre');
  });
});
