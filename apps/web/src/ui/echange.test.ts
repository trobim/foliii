import { describe, expect, it, vi } from 'vitest';
import { creerFerme, recevoirCadeau, type Ferme } from '@foliii/game-core';
import type { CadeauReponse, EnregistrerFermeReponse, FermeServeur } from '@foliii/protocol';
import type { Reponse } from './api';
import { ecrireCompte, lireCompte, lireDernierJoueur, lireSecours } from './compte';
import { stockageEnMemoire, type Stockage } from './sauvegarde';
import { Synchro, decisionConnexion } from './synchro';

/**
 * J5 : offrir et ouvrir un cadeau passent par `Synchro.echanger` (actions en attente d'abord,
 * révision, 409 puis un seul nouvel essai, ferme du serveur adoptée avec copie de secours), et
 * deux comptes sur la même tablette ne mélangent jamais leurs fermes.
 */

const T0 = 1_800_000_000_000;
const SESSION = { accessToken: 'a', refreshToken: 'r', expireLe: T0 };
const A = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false };
const B = { id: '0a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d', pseudo: 'Lulu', admin: false };

const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function monter(opts: { stockage?: Stockage; locale?: Ferme; joueur?: typeof A } = {}) {
  const stockage = opts.stockage ?? stockageEnMemoire();
  if (!opts.stockage) {
    ecrireCompte(stockage, {
      session: SESSION,
      joueur: opts.joueur ?? A,
      revision: 4,
      enAttente: false,
    });
  }
  let locale = opts.locale ?? { ...creerFerme(T0), pieces: 25 };
  const t = T0 + 60_000;
  const envois: { ferme: Ferme; revision: number }[] = [];
  const reponsesPut: Reponse<EnregistrerFermeReponse>[] = [];
  const reponsesGet: Reponse<FermeServeur>[] = [];
  const api = {
    enregistrerFerme: vi.fn(async (ferme: Ferme, revision: number) => {
      envois.push({ ferme, revision });
      return reponsesPut.shift() ?? { ok: true as const, donnees: { revision: revision + 1 } };
    }),
    lireFerme: vi.fn(
      async () =>
        reponsesGet.shift() ?? { ok: true as const, donnees: { ferme: null, revision: 0 } },
    ),
  };
  const synchro = new Synchro({
    api,
    stockage,
    fermeLocale: () => locale,
    remplacerFerme: (f) => {
      locale = f;
    },
    maintenant: () => t,
    poser: () => 0,
    annuler: () => {},
  });
  return {
    synchro,
    stockage,
    api,
    envois,
    reponsesPut,
    reponsesGet,
    locale: () => locale,
    jouer: (f: Ferme) => {
      locale = f;
      synchro.actionFaite();
    },
  };
}

/** La requête d'un cadeau, simulée : chaque appel note sa révision et prend la réponse suivante. */
function requete(reponses: Reponse<CadeauReponse>[]) {
  const revisions: number[] = [];
  const fn = vi.fn(async (revision: number) => {
    revisions.push(revision);
    return reponses.shift() ?? { ok: false as const, erreur: 'interne' as const };
  });
  return { fn, revisions };
}

/** La ferme que le serveur rend après avoir ouvert un cadeau (Noisette arrive). */
function fermeAvecCadeau(base: Ferme): Ferme {
  const r = recevoirCadeau(
    base,
    {
      type: 'cochon',
      cochon: {
        nom: 'Noisette',
        type: 'americain',
        sexe: 'femelle',
        ageMs: 1000,
        satiete: 80,
        hydratation: 80,
        bonheur: 80,
      },
    },
    'Lulu',
    '12',
    T0 + 30_000,
  );
  if ('erreur' in r) throw new Error(r.erreur);
  return r.ferme;
}

describe('offrir / ouvrir un cadeau (Synchro.echanger)', () => {
  it('les actions en attente partent d’abord, puis la requête avec la nouvelle révision', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 40 });
    const serveur = fermeAvecCadeau({ ...m.locale(), majLe: T0 + 10_000 });
    const q = requete([{ ok: true, donnees: { ferme: json(serveur), revision: 6 } }]);
    const r = await m.synchro.echanger(q.fn);
    expect(m.envois).toHaveLength(1);
    expect(m.envois[0]!.ferme.pieces).toBe(40);
    expect(q.revisions).toEqual([5]);
    expect(r.ok).toBe(true);
    // La ferme du serveur remplace celle de l'appareil : Noisette est là, rien de perdu.
    expect(m.locale().cochons.map((c) => c.nom)).toContain('Noisette');
    expect(m.locale().pieces).toBe(40);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 6, enAttente: false });
    // Copie de secours de la ferme d'avant (J4).
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 40 });
    if (r.ok) expect(r.avant.cochons.some((c) => c.nom === 'Noisette')).toBe(false);
  });

  it('409 : la ferme du serveur est adoptée, puis un seul nouvel essai avec sa révision', async () => {
    const m = monter();
    const autre = { ...creerFerme(T0), pieces: 99, majLe: T0 + 5_000 };
    const apres = fermeAvecCadeau(autre);
    const q = requete([
      {
        ok: false,
        erreur: 'conflit',
        conflit: { erreur: 'conflit', ferme: json(autre), revision: 9 },
      },
      { ok: true, donnees: { ferme: json(apres), revision: 10 } },
    ]);
    const r = await m.synchro.echanger(q.fn);
    expect(r.ok).toBe(true);
    expect(q.revisions).toEqual([4, 9]);
    expect(m.locale().pieces).toBe(99);
    expect(m.locale().cochons.some((c) => c.nom === 'Noisette')).toBe(true);
    expect(lireCompte(m.stockage)?.revision).toBe(10);
  });

  it('deux 409 de suite : on s’arrête (pas de boucle), la ferme du serveur est gardée', async () => {
    const m = monter();
    const autre = { ...creerFerme(T0), pieces: 7, majLe: T0 + 5_000 };
    const conflit = (rev: number): Reponse<CadeauReponse> => ({
      ok: false,
      erreur: 'conflit',
      conflit: { erreur: 'conflit', ferme: json(autre), revision: rev },
    });
    const q = requete([conflit(9), conflit(11)]);
    const r = await m.synchro.echanger(q.fn);
    expect(r).toEqual({ ok: false, erreur: 'conflit' });
    expect(q.fn).toHaveBeenCalledTimes(2);
    expect(m.locale().pieces).toBe(7);
  });

  it('pas de réseau pour les actions en attente : rien ne part, la ferme de l’appareil reste', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 41 });
    m.reponsesPut.push({ ok: false, erreur: 'reseau' });
    const q = requete([]);
    const r = await m.synchro.echanger(q.fn);
    expect(r).toEqual({ ok: false, erreur: 'reseau' });
    expect(q.fn).not.toHaveBeenCalled();
    expect(m.locale().pieces).toBe(41);
    expect(lireCompte(m.stockage)?.enAttente).toBe(true);
  });

  it('cabane pleine : le cadeau attend, la ferme et la révision ne bougent pas', async () => {
    const m = monter();
    const avant = m.locale();
    const q = requete([{ ok: false, erreur: 'cabanePleine' }]);
    expect(await m.synchro.echanger(q.fn)).toEqual({ ok: false, erreur: 'cabanePleine' });
    expect(m.locale()).toBe(avant);
    expect(lireCompte(m.stockage)?.revision).toBe(4);
  });

  it('aucun envoi de la synchro pendant l’échange ; ensuite, la ferme du serveur est sauvée', async () => {
    // L'écran est en mode concentration (carte ouverte) : seul un envoi déjà demandé peut tomber.
    const m = monter();
    let finir!: (r: Reponse<CadeauReponse>) => void;
    const enCours = m.synchro.echanger(
      () => new Promise<Reponse<CadeauReponse>>((ok) => (finir = ok)),
    );
    await Promise.resolve();
    m.jouer({ ...m.locale(), pieces: 50 });
    await m.synchro.envoyer();
    expect(m.envois).toHaveLength(0);
    const serveur = { ...m.locale(), pieces: 50, majLe: T0 + 20_000 };
    finir({ ok: true, donnees: { ferme: json(serveur), revision: 8 } });
    await enCours;
    await Promise.resolve();
    expect(m.envois).toHaveLength(0);
    expect(m.synchro.etat).toBe('sauve');
    expect(lireCompte(m.stockage)?.revision).toBe(8);
  });

  it('« Sortir » pendant l’échange : la réponse est ignorée', async () => {
    const m = monter();
    const avant = m.locale();
    let finir!: (r: Reponse<CadeauReponse>) => void;
    const enCours = m.synchro.echanger(
      () => new Promise<Reponse<CadeauReponse>>((ok) => (finir = ok)),
    );
    await Promise.resolve();
    m.synchro.sortir();
    finir({ ok: true, donnees: { ferme: json({ ...avant, pieces: 3 }), revision: 8 } });
    expect(await enCours).toEqual({ ok: false, erreur: 'nonConnecte' });
    expect(m.locale()).toBe(avant);
  });

  it('double appui : un seul échange part, le second reçoit la même réponse', async () => {
    const m = monter();
    // Une action attend : le drapeau doit être posé avant ses envois (phase 1).
    m.jouer({ ...m.locale(), pieces: 42 });
    const serveur = fermeAvecCadeau({ ...m.locale(), majLe: T0 + 10_000 });
    const q = requete([{ ok: true, donnees: { ferme: json(serveur), revision: 6 } }]);
    const un = m.synchro.echanger(q.fn);
    const deux = m.synchro.echanger(q.fn);
    expect(deux).toBe(un);
    expect((await un).ok).toBe(true);
    expect(q.fn).toHaveBeenCalledTimes(1);
    expect(m.envois).toHaveLength(1);
    // Fini : un nouvel échange peut partir.
    const q2 = requete([{ ok: false, erreur: 'cadeauDejaFait' }]);
    expect(await m.synchro.echanger(q2.fn)).toEqual({ ok: false, erreur: 'cadeauDejaFait' });
  });

  it('sans compte : rien ne part', async () => {
    const stockage = stockageEnMemoire();
    const m = monter({ stockage });
    const q = requete([]);
    expect(await m.synchro.echanger(q.fn)).toEqual({ ok: false, erreur: 'nonConnecte' });
    expect(q.fn).not.toHaveBeenCalled();
  });
});

describe('deux comptes sur la même tablette', () => {
  const fermeDeA = { ...creerFerme(T0), pieces: 300, xp: 120 };
  const fermeDeB = { ...creerFerme(T0), pieces: 12, xp: 30, majLe: T0 + 1000 };

  /** A joue, sa ferme est sauvée, puis A sort (compte obligatoire : l'appareil repart à neuf). */
  async function apresSortieDeA() {
    const m = monter({ locale: fermeDeA });
    m.jouer({ ...m.locale(), pieces: 301 });
    await m.synchro.envoyer();
    m.synchro.sortir({ viderAppareil: true });
    // La ferme de A est rangée dans son compte et en copie de secours ; l'appareil est neuf.
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 301 });
    expect(m.locale()).toEqual(creerFerme(T0 + 60_000));
    return m;
  }

  it('decisionConnexion : après Sortir (ferme neuve), la ferme du compte est prise sans question', () => {
    expect(decisionConnexion(creerFerme(T0), fermeDeB)).toBe('adopter');
    expect(decisionConnexion(creerFerme(T0), null)).toBe('envoyer');
    expect(decisionConnexion(fermeDeA, fermeDeB)).toBe('choisir');
  });

  it('B entre : B retrouve sa ferme sans question, celle de A reste en secours', async () => {
    const m = await apresSortieDeA();
    m.reponsesGet.push({ ok: true, donnees: { ferme: json(fermeDeB), revision: 3 } });
    await m.synchro.compteEntre(SESSION, B);
    expect(m.synchro.choix).toBeNull();
    expect(m.locale().pieces).toBe(12);
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 301 });
    // Rien de la ferme de A n'est parti vers le compte de B.
    expect(m.envois.filter((e) => e.ferme.pieces === 301).map((e) => e.revision)).toEqual([4]);
  });

  it('B sans ferme sur le serveur : une ferme neuve part chez B, celle de A en secours', async () => {
    const m = await apresSortieDeA();
    const avant = m.envois.length;
    await m.synchro.compteEntre(SESSION, B);
    expect(m.locale().pieces).toBe(0);
    expect(m.envois.slice(avant).map((e) => e.ferme.pieces)).toEqual([0]);
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 301 });
  });

  it('B CRÉE un compte après la sortie de A : ferme neuve chez B, celle de A en secours', async () => {
    const m = await apresSortieDeA();
    const envoyee = m.synchro.fermePourNouveauCompte();
    // La ferme de A ne part jamais dans le compte de B (ni ses bébés en cadeau).
    expect(envoyee.pieces).not.toBe(301);
    expect(envoyee).toEqual(creerFerme(T0 + 60_000));
    m.synchro.compteCree(SESSION, B, json(envoyee), 1);
    expect(m.locale().pieces).toBe(envoyee.pieces);
    expect(m.locale().xp).toBe(0);
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 301 });
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 1, enAttente: false });
  });

  it('B crée un compte après la session EXPIRÉE de A : ferme neuve chez B, celle de A en secours', async () => {
    const m = monter({ locale: fermeDeA });
    m.reponsesPut.push({ ok: false, erreur: 'nonConnecte' });
    m.jouer({ ...m.locale(), pieces: 301 });
    await m.synchro.envoyer();
    expect(lireDernierJoueur(m.stockage)).toBe(A.id);
    const envoyee = m.synchro.fermePourNouveauCompte();
    expect(envoyee).toEqual(creerFerme(T0 + 60_000));
    m.synchro.compteCree(SESSION, B, json(envoyee), 1);
    expect(m.locale().pieces).toBe(envoyee.pieces);
    expect(lireSecours(m.stockage)[0]!.ferme).toMatchObject({ pieces: 301 });
    expect(lireDernierJoueur(m.stockage)).toBeNull();
  });

  it('premier compte de l’appareil : sa ferme part dans le compte, sans secours', () => {
    const stockage = stockageEnMemoire();
    const m = monter({ stockage, locale: fermeDeA });
    const envoyee = m.synchro.fermePourNouveauCompte();
    expect(envoyee).toBe(fermeDeA);
    m.synchro.compteCree(SESSION, A, json({ ...envoyee, majLe: T0 + 2000 }), 1);
    expect(m.locale().pieces).toBe(300);
    expect(lireSecours(m.stockage)).toEqual([]);
  });

  it('A revient après Sortir : il retrouve sa ferme sans question', async () => {
    const m = await apresSortieDeA();
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...fermeDeA, pieces: 301 }), revision: 5 },
    });
    await m.synchro.compteEntre(SESSION, A);
    expect(m.synchro.choix).toBeNull();
    expect(m.locale().pieces).toBe(301);
  });

  it('Sortir sans vider l’appareil (parcours automatiques) : la question « Quelle ferme garder ? » reste', async () => {
    const m = monter({ locale: fermeDeA });
    m.synchro.sortir();
    m.reponsesGet.push({ ok: true, donnees: { ferme: json(fermeDeB), revision: 3 } });
    await m.synchro.compteEntre(SESSION, B);
    expect(m.synchro.choix).not.toBeNull();
  });
});
