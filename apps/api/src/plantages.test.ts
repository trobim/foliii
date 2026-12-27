import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import { CreerCompteReponseSchema, ListePlantagesSchema, type Plantage } from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const JOUR = 86_400_000;

/** Zoé est admin, Tom non. */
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
  const plantage = (p: Partial<Plantage> = {}): Plantage => ({
    jeu: 'cannon',
    moment: 'ouverture',
    message: 'TypeError: level.wind',
    trace: 'main-B3xk.js:1:842',
    appareil: 'iphone',
    navigateur: 'safari',
    neuf: true,
    le: new Date(m.horloge()).toISOString(),
    ...p,
  });
  const noter = (p: Record<string, unknown> = {}, jeton: string | undefined = tom.jeton) =>
    appeler(m.app, 'POST', '/api/plantages', { jeton, corps: { ...plantage(), ...p } });
  const lire = async () =>
    ListePlantagesSchema.parse(
      (await appeler(m.app, 'GET', '/api/admin/plantages', { jeton: zoe.jeton })).corps,
    ).plantages;
  const reparer = (id: number, jeton = zoe.jeton) =>
    appeler(m.app, 'POST', `/api/admin/plantages/${id}/repare`, { jeton });
  /** Les alertes parties vers l'admin. */
  const deposees: { joueurs: string[] | null; titre: string }[] = [];
  m.depot.deposerNotification = async (joueurs, _genre, _etiquette, message) => {
    deposees.push({ joueurs, titre: message.titre });
  };
  return { ...m, zoe, tom, noter, lire, reparer, deposees };
}

describe('plantages', () => {
  it('le dire demande un compte ; les lire et les réparer, d’être admin', async () => {
    const m = await monde();
    const corps = { jeu: 'pop' };
    expect((await appeler(m.app, 'POST', '/api/plantages', { corps })).statut).toBe(401);
    const adresse = '/api/admin/plantages';
    expect((await appeler(m.app, 'GET', adresse)).statut).toBe(401);
    expect((await appeler(m.app, 'GET', adresse, { jeton: m.tom.jeton })).statut).toBe(403);
    expect((await m.reparer(1, m.tom.jeton)).statut).toBe(403);
    expect((await m.reparer(1)).statut).toBe(404);
  });

  it('refuse un jeu inconnu, un message trop long ou une trace qui n’en est pas une', async () => {
    const m = await monde();
    for (const p of [
      { jeu: 'inconnu' },
      { message: 'x'.repeat(301) },
      { message: 'a\0b' },
      { trace: '<b>coucou</b>' },
      { appareil: 'frigo' },
    ])
      expect((await m.noter(p)).statut).toBe(400);
    expect(await m.lire()).toEqual([]);
  });

  it('le même plantage ne fait qu’une ligne et une alerte, sans dire chez qui', async () => {
    const m = await monde();
    await m.noter();
    await m.noter({ neuf: false });
    await m.noter({ appareil: 'ipad' }, m.zoe.jeton);
    const [p, ...autres] = await m.lire();
    expect(autres).toEqual([]);
    expect(p).toMatchObject({ fois: 3, appareils: 2, repare: false, revenu: false });
    expect(p!.sur).toEqual([
      { appareil: 'iphone', navigateur: 'safari', fois: 2 },
      { appareil: 'ipad', navigateur: 'safari', fois: 1 },
    ]);
    expect(JSON.stringify(p)).not.toContain(m.tom.id);
    expect(m.deposees).toEqual([{ joueurs: [m.zoe.id], titre: '{jeu} a planté' }]);
  });

  it('réparé, puis revenu : une nouvelle alerte ; raconté en retard : non', async () => {
    const m = await monde();
    const avant = new Date(m.horloge() - 1000).toISOString();
    await m.noter();
    expect((await m.reparer((await m.lire())[0]!.id)).statut).toBe(200);
    await m.noter({ le: avant });
    expect((await m.lire())[0]).toMatchObject({ repare: true, revenu: false, fois: 2 });
    m.avancer(1000);
    await m.noter();
    expect((await m.lire())[0]).toMatchObject({ repare: false, revenu: true, fois: 3 });
    expect(m.deposees).toHaveLength(2);
  });

  it('plein : un réparé laisse sa place, puis le plus vieux', async () => {
    const m = await monde();
    await m.noter({ message: 'vieux', le: '2026-12-01T10:00:00.000Z' });
    await m.noter({ message: 'réparé' });
    const { id } = (await m.lire()).find((p) => p.message === 'réparé')!;
    await m.reparer(id);
    for (let i = 0; i < 298; i++) await m.noter({ message: `n${i}` });
    const messages = async () => (await m.lire()).map((p) => p.message);
    await m.noter({ message: 'un de plus' });
    expect(await messages()).not.toContain('réparé');
    expect(await messages()).toContain('vieux');
    await m.noter({ message: 'et encore un' });
    expect(await messages()).not.toContain('vieux');
    expect(await messages()).toHaveLength(300);
  });

  it('ni futur, ni trop vieux', async () => {
    const m = await monde();
    await m.noter({ le: new Date(m.horloge() - 91 * JOUR).toISOString() });
    expect(await m.lire()).toEqual([]);
    await m.noter({ le: new Date(m.horloge() + JOUR).toISOString() });
    // Le jour, jamais l'heure : elle dirait qui jouait à ce moment-là.
    expect((await m.lire())[0]!.dernierLe).toBe('2026-12-12T12:00:00.000Z');
  });
});
