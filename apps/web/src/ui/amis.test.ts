import { describe, expect, it, vi } from 'vitest';
import { AMIS } from '@foliii/content';
import type { LigneClassement, Nouvelles } from '@foliii/protocol';
import { creerApi, type Reponse } from './api';
import { aDuNouveau, nombreALire, Releve, trierClassement } from './amis';

const SESSION = { accessToken: 'jeton', refreshToken: 'r', expireLe: 0 };
const AMI = '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f';
const VIDE: Nouvelles = { cadeaux: [], emojis: [], demandes: 0, cadeauDuJourFait: false };

/** Un client branché sur un faux `fetch` qui note chaque appel. */
function client(reponse: (url: string, init: RequestInit) => { statut: number; json: unknown }) {
  const appels: { url: string; methode: string; corps: unknown; auth: string | undefined }[] = [];
  const api = creerApi({
    lireSession: () => SESSION,
    ecrireSession: () => {},
    fetch: (async (url: string, init: RequestInit) => {
      appels.push({
        url,
        methode: String(init.method),
        corps: init.body ? JSON.parse(String(init.body)) : undefined,
        auth: (init.headers as Record<string, string>).Authorization,
      });
      const r = reponse(url, init);
      return new Response(JSON.stringify(r.json), { status: r.statut });
    }) as typeof fetch,
  });
  return { api, appels };
}

describe('client des routes des copains', () => {
  it('chaque route part au bon endroit, avec le jeton et le bon corps', async () => {
    const { api, appels } = client(() => ({ statut: 200, json: { ok: true } }));
    await api.ajouterAmi('  Lulu ');
    await api.numeroAmi();
    await api.suggestionsAmis();
    await api.accepterAmi(AMI);
    await api.refuserAmi(AMI);
    await api.retirerAmi(AMI);
    await api.envoyerEmoji(AMI, 'coeur');
    await api.emojisLus([3, 4]);
    expect(appels.map((a) => `${a.methode} ${a.url}`)).toEqual([
      'POST /api/amis/ajouter',
      'POST /api/amis/numero',
      'GET /api/amis/suggestions',
      `POST /api/amis/demandes/${AMI}/accepter`,
      `POST /api/amis/demandes/${AMI}/refuser`,
      `DELETE /api/amis/${AMI}`,
      `POST /api/amis/${AMI}/emoji`,
      'POST /api/amis/emojis/lus',
    ]);
    expect(appels[0]!.corps).toEqual({ qui: 'Lulu' });
    expect(appels[6]!.corps).toEqual({ emoji: 'coeur' });
    expect(appels[7]!.corps).toEqual({ ids: [3, 4] });
    expect(appels.every((a) => a.auth === 'Bearer jeton')).toBe(true);
  });

  it('offrir et ouvrir envoient la révision ; les codes d’erreur J5 reviennent tels quels', async () => {
    const { api, appels } = client(() => ({ statut: 400, json: { erreur: 'cadeauDejaFait' } }));
    const r = await api.offrirCadeau(AMI, { type: 'champignon' }, 7);
    expect(r).toEqual({ ok: false, erreur: 'cadeauDejaFait' });
    await api.ouvrirCadeau(12, 8);
    expect(appels[0]).toMatchObject({
      url: `/api/amis/${AMI}/cadeau`,
      corps: { contenu: { type: 'champignon' }, revision: 7 },
    });
    expect(appels[1]).toMatchObject({ url: '/api/cadeaux/12/ouvrir', corps: { revision: 8 } });
  });

  it('une réponse hors schéma n’entre jamais dans le jeu', async () => {
    const { api } = client(() => ({ statut: 200, json: { cadeaux: 'oups' } }));
    expect(await api.nouvelles()).toEqual({ ok: false, erreur: 'interne' });
  });

  it('sans compte, aucune requête ne part', async () => {
    const appels: string[] = [];
    const api = creerApi({
      lireSession: () => null,
      ecrireSession: () => {},
      fetch: (async (url: string) => {
        appels.push(url);
        return new Response('{}');
      }) as typeof fetch,
    });
    expect(await api.nouvelles()).toEqual({ ok: false, erreur: 'nonConnecte' });
    expect(appels).toEqual([]);
  });
});

describe('relève de la boîte aux lettres', () => {
  function monter(opts: { connecte?: boolean; visible?: boolean } = {}) {
    let connecte = opts.connecte ?? true;
    let visible = opts.visible ?? true;
    const reponses: Reponse<Nouvelles>[] = [];
    const recues: (Nouvelles | null)[] = [];
    const repetitions: { fn: () => void; ms: number }[] = [];
    const lire = vi.fn(async () => reponses.shift() ?? { ok: true as const, donnees: VIDE });
    const releve = new Releve({
      lire,
      connecte: () => connecte,
      visible: () => visible,
      onNouvelles: (n) => recues.push(n),
      repeter: (fn, ms) => {
        repetitions.push({ fn, ms });
        return repetitions.length;
      },
      arreterRepetition: () => repetitions.splice(0),
    });
    const attendre = async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };
    return {
      releve,
      lire,
      reponses,
      recues,
      repetitions,
      attendre,
      changer: (c: boolean, v: boolean) => {
        connecte = c;
        visible = v;
      },
    };
  }

  it('relève à l’ouverture, puis toutes les AMIS.releveSecondes', async () => {
    const m = monter();
    m.releve.demarrer();
    await m.attendre();
    expect(m.lire).toHaveBeenCalledTimes(1);
    expect(m.repetitions).toHaveLength(1);
    expect(m.repetitions[0]!.ms).toBe(AMIS.releveSecondes * 1000);
    m.repetitions[0]!.fn();
    await m.attendre();
    expect(m.lire).toHaveBeenCalledTimes(2);
    expect(m.recues).toEqual([VIDE, VIDE]);
  });

  it('au retour au premier plan, relève tout de suite', async () => {
    const m = monter();
    m.releve.premierPlan();
    await m.attendre();
    expect(m.lire).toHaveBeenCalledTimes(1);
  });

  it('sans compte ou jeu caché : rien ne part', async () => {
    const m = monter({ connecte: false });
    m.releve.demarrer();
    await m.attendre();
    m.changer(true, false);
    m.repetitions[0]!.fn();
    await m.attendre();
    expect(m.lire).not.toHaveBeenCalled();
  });

  it('une seule relève à la fois ; celles demandées pendant repartent une fois, juste après', async () => {
    const m = monter();
    const fins: (() => void)[] = [];
    m.lire.mockImplementation(
      () => new Promise((ok) => fins.push(() => ok({ ok: true as const, donnees: VIDE }))),
    );
    const premiere = m.releve.relever();
    void m.releve.relever();
    void m.releve.relever();
    await m.attendre();
    expect(m.lire).toHaveBeenCalledTimes(1);
    fins.shift()!();
    await m.attendre();
    // La réponse en route a pu partir avant un cadeau ouvert : une relève repart tout de suite.
    expect(m.lire).toHaveBeenCalledTimes(2);
    fins.shift()!();
    await premiere;
    expect(m.lire).toHaveBeenCalledTimes(2);
    expect(m.recues).toEqual([VIDE, VIDE]);
  });

  it('pas de réseau : les dernières nouvelles restent ; session refusée : plus rien', async () => {
    const m = monter();
    m.reponses.push({ ok: false, erreur: 'reseau' }, { ok: false, erreur: 'nonConnecte' });
    await m.releve.relever();
    expect(m.recues).toEqual([]);
    await m.releve.relever();
    expect(m.recues).toEqual([null]);
  });

  it('arrêter coupe la relève régulière', () => {
    const m = monter();
    m.releve.demarrer();
    m.releve.arreter();
    expect(m.repetitions).toHaveLength(0);
  });
});

describe('drapeau et classement', () => {
  it('le compteur du courrier : cadeaux + demandes + dessins pas encore vus (0 sans nouvelles)', () => {
    const QUAND = '2026-12-12T10:00:00Z';
    expect(nombreALire(null)).toBe(0);
    expect(nombreALire(VIDE)).toBe(0);
    expect(
      nombreALire({
        ...VIDE,
        demandes: 2,
        cadeaux: [{ id: 7, dePseudo: 'Lulu', cadeau: { type: 'champignon' }, creeLe: QUAND }],
        emojis: [
          { id: 1, dePseudo: 'Lulu', emoji: 'rire', creeLe: QUAND, lu: false },
          { id: 2, dePseudo: 'Zoé', emoji: 'coeur', creeLe: QUAND, lu: true },
        ],
      }),
    ).toBe(4);
  });

  it('le drapeau se lève pour un cadeau, un dessin ou une demande', () => {
    expect(aDuNouveau(null)).toBe(false);
    expect(aDuNouveau(VIDE)).toBe(false);
    expect(aDuNouveau({ ...VIDE, demandes: 1 })).toBe(true);
    expect(
      aDuNouveau({
        ...VIDE,
        emojis: [
          { id: 1, dePseudo: 'Lulu', emoji: 'rire', creeLe: '2026-12-12T10:00:00Z', lu: false },
        ],
      }),
    ).toBe(true);
    // Un dessin déjà vu reste dans la boîte, mais ne relève pas le drapeau.
    expect(
      aDuNouveau({
        ...VIDE,
        emojis: [
          { id: 1, dePseudo: 'Lulu', emoji: 'rire', creeLe: '2026-12-12T10:00:00Z', lu: true },
        ],
      }),
    ).toBe(false);
    expect(
      aDuNouveau({
        ...VIDE,
        cadeaux: [
          {
            id: 2,
            dePseudo: 'Lulu',
            cadeau: { type: 'champignon' },
            creeLe: '2026-12-12T10:00:00Z',
          },
        ],
      }),
    ).toBe(true);
  });

  it('trie par niveau (puis XP) ou par pages du carnet', () => {
    const l = (pseudo: string, niveau: number, xp: number, carnet: number): LigneClassement => ({
      pseudo,
      avatar: 'feutrine-popcorn',
      niveau,
      xp,
      carnet,
      moi: pseudo === 'Moi',
    });
    const lignes = [l('Lulu', 3, 300, 9), l('Moi', 4, 420, 5), l('Tom', 4, 500, 2)];
    expect(trierClassement(lignes, 'niveau').map((x) => x.pseudo)).toEqual(['Tom', 'Moi', 'Lulu']);
    expect(trierClassement(lignes, 'carnet').map((x) => x.pseudo)).toEqual(['Lulu', 'Moi', 'Tom']);
  });
});
