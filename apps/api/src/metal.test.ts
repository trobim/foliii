import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ClassementMetalSchema,
  ConflitMetalSchema,
  CreerCompteReponseSchema,
  EnregistrerPartieMetalReponseSchema,
  PartiesMetalSchema,
  RECORD_METAL_MAX,
  type PartieMetal,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const partie = (options: Partial<PartieMetal> = {}): PartieMetal => ({
  id: crypto.randomUUID(),
  heros: 'popcorn',
  joue: 0,
  niveaux: {},
  enCours: null,
  ...options,
});

async function deuxJoueurs() {
  const m = mondeDeTest();
  const creer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = {
      pseudo,
      codeSecret: 'secret1',
      invitation,
      ferme: creerFerme(m.horloge()),
    };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    return CreerCompteReponseSchema.parse(r.corps).session.accessToken;
  };
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
  const appel = (jeton: string, methode: string, fin: string, corps?: unknown) =>
    appeler(m.app, methode, `/api/metal/parties${fin}`, { jeton, corps });
  const ranger = async (jeton: string, place: number, p: PartieMetal, revision = 0) =>
    EnregistrerPartieMetalReponseSchema.parse(
      (await appel(jeton, 'PUT', `/${place}`, { partie: p, revision })).corps,
    ).revision;
  const lire = async (jeton: string) =>
    PartiesMetalSchema.parse((await appel(jeton, 'GET', '')).corps).parties;
  return { ...m, zoe, tom, appel, ranger, lire };
}

describe('/api/metal/parties', () => {
  it('sans session : 401 pour lire, écrire et effacer', async () => {
    const m = mondeDeTest();
    for (const [methode, fin] of [
      ['GET', ''],
      ['PUT', '/1'],
      ['DELETE', '/1?revision=1'],
    ] as const) {
      const r = await appeler(m.app, methode, `/api/metal/parties${fin}`);
      expect(r.statut).toBe(401);
    }
  });

  it('range et relit les parties de chacun, sans jamais montrer celles des autres', async () => {
    const m = await deuxJoueurs();
    const chocolat = partie({
      heros: 'chocolat',
      niveaux: { potager: { medailles: ['fini', 'legumes'], score: 4200 } },
    });
    const r1 = await m.ranger(m.zoe, 1, partie());
    const r2 = await m.ranger(m.zoe, 3, chocolat);
    await m.ranger(m.tom, 1, partie({ joue: 12 }));
    expect((await m.lire(m.zoe)).map((p) => [p.emplacement, p.revision])).toEqual([
      [1, r1],
      [3, r2],
    ]);
    expect((await m.lire(m.zoe))[1]?.partie).toEqual(chocolat);
    expect((await m.lire(m.tom)).map((p) => p.partie.joue)).toEqual([12]);
  });

  it('409 avec la partie du serveur quand un autre appareil a joué', async () => {
    const m = await deuxJoueurs();
    const p = partie();
    const r1 = await m.ranger(m.zoe, 1, p);
    const r2 = await m.ranger(m.zoe, 1, { ...p, joue: 60 }, r1);
    for (const revision of [r1, 0]) {
      const r = await m.appel(m.zoe, 'PUT', '/1', { partie: { ...p, joue: 5 }, revision });
      expect(r.statut).toBe(409);
      expect(ConflitMetalSchema.parse(r.corps).actuelle).toMatchObject({
        revision: r2,
        partie: { joue: 60 },
      });
    }
  });

  it('une partie effacée ne revient pas, et ne peut pas écraser celle qui la remplace', async () => {
    const m = await deuxJoueurs();
    const vieille = partie();
    const r1 = await m.ranger(m.zoe, 1, vieille);
    expect((await m.appel(m.tom, 'DELETE', `/1?revision=${r1}`)).statut).toBe(200);
    expect(await m.lire(m.zoe)).toHaveLength(1);
    expect((await m.appel(m.zoe, 'DELETE', `/1?revision=${r1}`)).statut).toBe(200);
    // Rejouée après une réponse perdue : toujours d'accord.
    expect((await m.appel(m.zoe, 'DELETE', `/1?revision=${r1}`)).statut).toBe(200);
    const retard = await m.appel(m.zoe, 'PUT', '/1', { partie: vieille, revision: r1 });
    expect([retard.statut, retard.corps?.actuelle]).toEqual([409, null]);

    const neuve = partie({ heros: 'chocolat' });
    const r2 = await m.ranger(m.zoe, 1, neuve);
    expect(r2).not.toBe(r1);
    expect((await m.appel(m.zoe, 'DELETE', `/1?revision=${r1}`)).statut).toBe(409);
    expect((await m.lire(m.zoe))[0]?.partie.id).toBe(neuve.id);
  });

  it('une ligne illisible est montrée absente et laisse sa place', async () => {
    const m = await deuxJoueurs();
    const id = [...m.depot.joueurs.values()].find((j) => j.pseudo === 'Zoe')!.id;
    await m.depot.enregistrerPartieMetal(id, 2, { abimee: true }, 0);
    expect(await m.lire(m.zoe)).toEqual([]);
    const neuve = partie();
    await m.ranger(m.zoe, 2, neuve);
    expect((await m.lire(m.zoe))[0]?.partie.id).toBe(neuve.id);
  });

  it('refuse une partie, un emplacement ou une révision qui n’existent pas', async () => {
    const m = await deuxJoueurs();
    const envoyer = (fin: string, p: unknown) =>
      m.appel(m.zoe, 'PUT', fin, { partie: p, revision: 0 });
    const cas = await Promise.all([
      envoyer('/0', partie()),
      envoyer('/4', partie()),
      envoyer('/1', { ...partie(), heros: 'navet' }),
      envoyer('/1', { ...partie(), joue: -1 }),
      envoyer('/1', { ...partie(), niveaux: { lune: { medailles: [], score: 1 } } }),
      envoyer('/1', {
        ...partie(),
        niveaux: { potager: { medailles: ['fini', 'fini'], score: 1 } },
      }),
      m.appel(m.zoe, 'DELETE', '/1'),
    ]);
    expect(cas.map((r) => r.statut)).toEqual(cas.map(() => 400));
    const gros = await envoyer('/1', { ...partie(), poids: 'x'.repeat(9000) });
    expect([gros.statut, gros.corps]).toEqual([413, { erreur: 'partieInvalide' }]);
    expect(await m.lire(m.zoe)).toEqual([]);
  });
});

describe('/api/metal/classement', () => {
  const potager = (score: number) => ({ potager: { medailles: ['fini' as const], score } });
  const classement = async (m: Awaited<ReturnType<typeof deuxJoueurs>>, jeton: string) =>
    ClassementMetalSchema.parse(
      (await appeler(m.app, 'GET', '/api/metal/classement', { jeton })).corps,
    ).lignes;
  async function deuxAmis() {
    const m = await deuxJoueurs();
    const id = (pseudo: string) =>
      [...m.depot.joueurs.values()].find((j) => j.pseudo === pseudo)!.id;
    const demander = () =>
      appeler(m.app, 'POST', '/api/amis/demandes', { jeton: m.zoe, corps: { pseudo: 'Tom' } });
    const accepter = () =>
      appeler(m.app, 'POST', `/api/amis/demandes/${id('Zoe')}/accepter`, { jeton: m.tom });
    return { ...m, demander, accepter };
  }

  it('sans session : 401', async () => {
    const r = await appeler(mondeDeTest().app, 'GET', '/api/metal/classement');
    expect(r.statut).toBe(401);
  });

  it('ne montre que moi et mes amis acceptés, sans leur identifiant', async () => {
    const m = await deuxAmis();
    await m.ranger(m.tom, 1, partie({ heros: 'chocolat', niveaux: potager(4200) }));
    const AVATAR = expect.stringMatching(/^feutrine-/);
    const seule = [{ pseudo: 'Zoe', avatar: AVATAR, moi: true, records: {} }];
    expect(await classement(m, m.zoe)).toEqual(seule);
    await m.demander();
    expect(await classement(m, m.zoe)).toEqual(seule);
    expect((await m.accepter()).statut).toBe(200);
    const brut = await appeler(m.app, 'GET', '/api/metal/classement', { jeton: m.zoe });
    expect(brut.corps).toEqual({
      lignes: [
        ...seule,
        {
          pseudo: 'Tom',
          avatar: AVATAR,
          moi: false,
          records: { potager: { score: 4200, heros: 'chocolat', difficulte: 'moyen' } },
        },
      ],
    });
  });

  it('un score impossible est ramené au plafond', async () => {
    const m = await deuxAmis();
    await m.ranger(m.zoe, 1, partie({ niveaux: potager(99_999_999) }));
    expect((await classement(m, m.zoe))[0]?.records.potager?.score).toBe(RECORD_METAL_MAX);
  });

  it('garde le meilleur score de toutes les parties, même effacées', async () => {
    const m = await deuxAmis();
    const r1 = await m.ranger(m.zoe, 1, partie({ heros: 'chocolat', niveaux: potager(900) }));
    await m.ranger(m.zoe, 2, partie({ niveaux: potager(300) }));
    await m.appel(m.zoe, 'DELETE', `/1?revision=${r1}`);
    expect((await classement(m, m.zoe))[0]?.records).toEqual({
      potager: { score: 900, heros: 'chocolat', difficulte: 'moyen' },
    });
  });

  it('retient la plus dure difficulté, même si le meilleur score vient d’ailleurs', async () => {
    const m = await deuxAmis();
    const fini = (score: number, difficulte: 'facile' | 'moyen' | 'difficile') => ({
      potager: { ...potager(score).potager, difficulte },
    });
    await m.ranger(m.zoe, 1, partie({ heros: 'chocolat', niveaux: fini(900, 'moyen') }));
    await m.ranger(m.zoe, 2, partie({ niveaux: fini(700, 'difficile') }));
    await m.ranger(m.zoe, 3, partie({ niveaux: fini(100, 'facile') }));
    expect((await classement(m, m.zoe))[0]?.records.potager).toEqual({
      score: 900,
      heros: 'chocolat',
      difficulte: 'difficile',
    });
  });
});
