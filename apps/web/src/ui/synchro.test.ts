import { describe, expect, it, vi } from 'vitest';
import { creerFerme, type Ferme } from '@foliii/game-core';
import type { Reponse } from './api';
import { ecrireCompte, lireCompte, lireSecours } from './compte';
import { lireFerme, stockageEnMemoire } from './sauvegarde';
import {
  DELAI_ENVOI_MS,
  RELANCE_MS,
  Synchro,
  decisionConnexion,
  fermeAdoptee,
  type AnnonceSynchro,
} from './synchro';
import type { EnregistrerFermeReponse, FermeServeur } from '@foliii/protocol';

const T0 = 1_800_000_000_000;
const SESSION = { accessToken: 'a', refreshToken: 'r', expireLe: T0 };
const JOUEUR = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false };

/** Ferme en JSON (comme elle revient du réseau). */
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function monter(opts: { revision?: number | null; locale?: Ferme; compte?: boolean } = {}) {
  const stockage = stockageEnMemoire();
  if (opts.compte !== false) {
    ecrireCompte(stockage, {
      session: SESSION,
      joueur: JOUEUR,
      revision: opts.revision === undefined ? 4 : opts.revision,
      enAttente: false,
    });
  }
  let locale = opts.locale ?? { ...creerFerme(T0), pieces: 25 };
  let t = T0 + 60_000;
  const minuteurs: { fn: () => void; ms: number; id: number }[] = [];
  let n = 0;
  const envois: { ferme: Ferme; revision: number; keepalive: boolean | undefined }[] = [];
  const reponsesPut: Reponse<EnregistrerFermeReponse>[] = [];
  const reponsesGet: Reponse<FermeServeur>[] = [];
  const annonces: AnnonceSynchro[] = [];
  const api = {
    enregistrerFerme: vi.fn(async (ferme: Ferme, revision: number, o?: { keepalive?: boolean }) => {
      envois.push({ ferme, revision, keepalive: o?.keepalive });
      return reponsesPut.shift() ?? { ok: true as const, donnees: { revision: revision + 1 } };
    }),
    lireFerme: vi.fn(
      async () =>
        reponsesGet.shift() ?? {
          ok: true as const,
          donnees: { ferme: null, revision: 0 },
        },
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
    poser: (fn, ms) => {
      const id = ++n;
      minuteurs.push({ fn, ms, id });
      return id;
    },
    annuler: (id) => {
      const i = minuteurs.findIndex((m) => m.id === id);
      if (i >= 0) minuteurs.splice(i, 1);
    },
    onAnnonce: (a) => annonces.push(a),
  });
  /** Déclenche les minuteurs posés (et ceux qu'ils posent) ; laisse les promesses finir. */
  const attendre = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  const sonner = async () => {
    const m = minuteurs.shift();
    if (!m) return null;
    t += m.ms;
    m.fn();
    await attendre();
    return m.ms;
  };
  return {
    synchro,
    stockage,
    api,
    envois,
    reponsesPut,
    reponsesGet,
    annonces,
    minuteurs,
    sonner,
    attendre,
    locale: () => locale,
    jouer: (f: Ferme) => {
      locale = f;
      synchro.actionFaite();
    },
  };
}

describe('synchro : envoi après une action', () => {
  it('regroupe les actions rapprochées en un seul envoi 3 s plus tard', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 26 });
    m.jouer({ ...m.locale(), pieces: 27 });
    m.jouer({ ...m.locale(), pieces: 28 });
    expect(m.synchro.etat).toBe('enAttente');
    expect(m.minuteurs).toHaveLength(1);
    expect(await m.sonner()).toBe(DELAI_ENVOI_MS);
    expect(m.envois).toHaveLength(1);
    expect(m.envois[0]!.revision).toBe(4);
    expect(m.envois[0]!.ferme.pieces).toBe(28);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 5, enAttente: false });
    expect(m.synchro.etat).toBe('sauve');
  });

  it('les tics de l’horloge seuls n’envoient rien', async () => {
    const m = monter();
    await m.synchro.envoyer();
    m.synchro.quandCache();
    await m.attendre();
    expect(m.api.enregistrerFerme).not.toHaveBeenCalled();
    expect(m.minuteurs).toHaveLength(0);
  });

  it('une naissance à l’horloge part comme une action (les copains la voient en visite)', async () => {
    const m = monter();
    m.synchro.evenementHorloge();
    expect(m.synchro.etat).toBe('enAttente');
    expect(await m.sonner()).toBe(DELAI_ENVOI_MS);
    expect(m.envois).toHaveLength(1);
    expect(m.synchro.etat).toBe('sauve');
  });

  it('une ferme refusée le reste à l’horloge : seule une action du joueur relance', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'fermeInvalide' });
    m.jouer({ ...m.locale(), pieces: 60 });
    await m.sonner();
    expect(m.synchro.etat).toBe('refuse');
    m.synchro.evenementHorloge();
    await m.attendre();
    expect(m.minuteurs).toHaveLength(0);
    expect(m.envois).toHaveLength(1);
    expect(m.synchro.etat).toBe('refuse');
  });

  it('sans compte, rien ne part (jeu hors ligne comme avant)', async () => {
    const m = monter({ compte: false });
    m.jouer({ ...m.locale(), pieces: 30 });
    await m.synchro.relire();
    m.synchro.quandCache();
    await m.attendre();
    expect(m.api.enregistrerFerme).not.toHaveBeenCalled();
    expect(m.api.lireFerme).not.toHaveBeenCalled();
    expect(m.minuteurs).toHaveLength(0);
  });

  it('en arrière-plan, envoi tout de suite en keepalive', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 31 });
    m.synchro.quandCache();
    await m.attendre();
    expect(m.envois).toEqual([expect.objectContaining({ keepalive: true, revision: 4 })]);
    expect(m.minuteurs).toHaveLength(0);
  });

  it('une action pendant l’envoi repart ensuite', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 40 });
    const envoi = m.synchro.envoyer();
    m.jouer({ ...m.locale(), pieces: 41 });
    await envoi;
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 5, enAttente: true });
    await m.sonner();
    expect(m.envois.map((e) => e.ferme.pieces)).toEqual([40, 41]);
    expect(m.envois[1]!.revision).toBe(5);
    expect(m.synchro.etat).toBe('sauve');
  });
});

describe('synchro : conflit et relecture', () => {
  it('409 : adopte la ferme du serveur (avancée à maintenant) et garde la nôtre en secours', async () => {
    const m = monter();
    const serveur = json({ ...creerFerme(T0), pieces: 500 });
    m.reponsesPut.push({
      ok: false,
      erreur: 'conflit',
      conflit: { erreur: 'conflit', ferme: serveur, revision: 9 },
    });
    const notre = { ...m.locale(), pieces: 26 };
    m.jouer(notre);
    await m.sonner();
    expect(m.locale().pieces).toBe(500);
    expect(m.locale().majLe).toBeGreaterThanOrEqual(T0 + 60_000);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 9, enAttente: false });
    expect(lireSecours(m.stockage)[0]!.ferme).toEqual(json(notre));
    expect(m.annonces).toEqual(['conflit']);
    expect(m.synchro.etat).toBe('sauve');
  });

  it('retour au premier plan : révision du serveur plus récente → sa ferme, sans copie', async () => {
    const m = monter();
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 77 }), revision: 6 },
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(77);
    expect(lireCompte(m.stockage)?.revision).toBe(6);
    // Rien n'attendait d'être envoyé : la ferme de l'appareil était déjà sur le serveur.
    expect(lireSecours(m.stockage)).toEqual([]);
  });

  it('horloge décalée : la ferme adoptée reste plus récente que celle de l’appareil', async () => {
    // Cet appareil avance de 2 h : sa ferme (et sa sauvegarde) a un majLe dans le futur.
    const enAvance = { ...creerFerme(T0), pieces: 25, majLe: T0 + 7_200_000 };
    const m = monter({ locale: enAvance });
    m.stockage.setItem('foliii.ferme.v1', JSON.stringify(enAvance));
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 77 }), revision: 6 },
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(77);
    expect(m.locale().majLe).toBeGreaterThan(enAvance.majLe);
    expect(fermeAdoptee(creerFerme(T0), T0, enAvance).majLe).toBe(enAvance.majLe + 1);
    // Au tic suivant, `laPlusRecente` garde bien la ferme du compte.
    expect(lireFerme(m.stockage)!.majLe).toBeLessThan(m.locale().majLe);
  });

  it('relève régulière : un autre appareil a déplacé un objet → cette page l’adopte', async () => {
    const m = monter();
    const depart = creerFerme(T0);
    const objet = Object.keys(depart.disposition)[0] as keyof Ferme['disposition'];
    const ici = depart.disposition[objet];
    // Sur le téléphone, l'objet a changé de place (même ferme sinon).
    const ailleurs: Ferme = {
      ...depart,
      pieces: 25,
      disposition: { ...depart.disposition, [objet]: { ...ici, i: ici.i + 1 } },
    };
    m.reponsesGet.push({ ok: true, donnees: { ferme: json(ailleurs), revision: 5 } });
    await m.synchro.releve();
    expect(m.locale().disposition[objet].i).toBe(ici.i + 1);
    expect(lireCompte(m.stockage)?.revision).toBe(5);
    // Rien n'était perdu : Piquou ne le répète pas à chaque relève.
    expect(m.annonces).toEqual([]);
  });

  it('relève régulière : deux appels ensemble (focus + minuteur) → une seule lecture', async () => {
    const m = monter();
    await Promise.all([m.synchro.releve(), m.synchro.releve()]);
    expect(m.api.lireFerme).toHaveBeenCalledTimes(1);
  });

  it('relève régulière : une action attend → elle part, rien n’est relu', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 33 });
    await m.synchro.releve();
    expect(m.api.lireFerme).not.toHaveBeenCalled();
    expect(m.envois).toHaveLength(1);
  });

  it('relève régulière : pas encore rattaché (première lecture ratée) → nouvel essai', async () => {
    const m = monter({ revision: null, locale: creerFerme(T0) });
    m.reponsesGet.push({ ok: false, erreur: 'reseau' });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(0);
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 158 }), revision: 686 },
    });
    await m.synchro.releve();
    expect(m.locale().pieces).toBe(158);
    expect(lireCompte(m.stockage)?.revision).toBe(686);
  });

  it('relève régulière : choix de ferme en attente → rien n’est relu', async () => {
    const m = monter({ revision: null });
    const serveur = json({ ...creerFerme(T0), pieces: 158 });
    m.reponsesGet.push({ ok: true, donnees: { ferme: serveur, revision: 686 } });
    await m.synchro.relire();
    expect(m.synchro.choix).not.toBeNull();
    await m.synchro.releve();
    expect(m.api.lireFerme).toHaveBeenCalledTimes(1);
  });

  it('deux rattachements ensemble : la ferme du compte arrive une fois, sans question', async () => {
    const m = monter({ revision: null, locale: creerFerme(T0) });
    const serveur = json({ ...creerFerme(T0), pieces: 158 });
    m.reponsesGet.push(
      { ok: true, donnees: { ferme: serveur, revision: 686 } },
      { ok: true, donnees: { ferme: serveur, revision: 686 } },
    );
    await Promise.all([m.synchro.relire(), m.synchro.releve()]);
    expect(m.synchro.choix).toBeNull();
    expect(m.locale().pieces).toBe(158);
  });

  it('même révision : la ferme de l’appareil reste', async () => {
    const m = monter();
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 77 }), revision: 4 },
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(25);
  });

  it('une action en attente part d’abord au lieu d’adopter', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 33 });
    await m.synchro.relire();
    expect(m.api.lireFerme).not.toHaveBeenCalled();
    expect(m.envois).toHaveLength(1);
  });
});

describe('synchro : hors ligne', () => {
  it('pas de réseau : la ferme reste, état hors ligne, nouvel essai, puis sauvé', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'reseau' });
    m.jouer({ ...m.locale(), pieces: 50 });
    await m.sonner();
    expect(m.synchro.etat).toBe('horsLigne');
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 4, enAttente: true });
    expect(m.locale().pieces).toBe(50);
    expect(await m.sonner()).toBe(RELANCE_MS);
    expect(m.envois).toHaveLength(2);
    expect(m.synchro.etat).toBe('sauve');
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 5, enAttente: false });
  });

  it('ferme refusée (fermeInvalide) : plus d’essai toutes les 60 s, état refuse, reprise à la prochaine action', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'fermeInvalide' });
    m.jouer({ ...m.locale(), pieces: 60 });
    await m.sonner();
    expect(m.synchro.etat).toBe('refuse');
    expect(m.minuteurs).toHaveLength(0);
    // La relance de l'écran (toutes les 60 s), le retour au premier plan, l'arrière-plan : rien.
    await m.synchro.envoyer();
    await m.synchro.relire();
    m.synchro.quandCache();
    await m.attendre();
    expect(m.envois).toHaveLength(1);
    expect(m.api.lireFerme).not.toHaveBeenCalled();
    expect(m.locale().pieces).toBe(60);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 4, enAttente: true });
    // Nouvelle action du joueur : un nouvel essai.
    m.jouer({ ...m.locale(), pieces: 61 });
    expect(m.synchro.etat).toBe('enAttente');
    await m.sonner();
    expect(m.envois).toHaveLength(2);
    expect(m.synchro.etat).toBe('sauve');
  });

  it('409 avec une ferme du serveur illisible : refuse, la ferme de l’appareil reste', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'conflit' });
    m.jouer({ ...m.locale(), pieces: 62 });
    await m.sonner();
    expect(m.synchro.etat).toBe('refuse');
    expect(m.minuteurs).toHaveLength(0);
    expect(m.locale().pieces).toBe(62);
  });

  it.each([
    ['panne du serveur', 'interne'],
    ['compte en pause', 'enPause'],
  ] as const)('%s : hors ligne, le compte n’est jamais effacé', async (_, erreur) => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur });
    m.jouer({ ...m.locale(), pieces: 63 });
    await m.sonner();
    expect(m.synchro.etat).toBe('horsLigne');
    expect(lireCompte(m.stockage)).not.toBeNull();
    expect(m.minuteurs.map((x) => x.ms)).toEqual([RELANCE_MS]);
  });

  it('déconnecté pendant une pause : ce qui n’est pas parti attend le retour du joueur', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'enPause' });
    m.jouer({ ...m.locale(), pieces: 64, xp: 20 });
    await m.sonner();
    const { session, joueur } = lireCompte(m.stockage)!;
    await m.synchro.sortirEnPause();
    expect(lireCompte(m.stockage)).toBeNull();
    expect(m.locale().pieces).toBe(64);
    // Il rentre alors que la pause dure encore, puis ressort : toujours rien de perdu.
    m.synchro.noterEntree(session, joueur);
    await m.synchro.sortirEnPause();
    expect(m.locale().pieces).toBe(64);
    // La pause est finie : c'est lui qui choisit la ferme à garder.
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: { ...m.locale(), pieces: 10 }, revision: 9 },
    });
    m.synchro.noterEntree(session, joueur);
    await m.synchro.relire();
    expect(m.synchro.choix?.revision).toBe(9);
    expect(m.locale().pieces).toBe(64);
  });

  it('session refusée : compte effacé, la ferme reste, Piquou prévient', async () => {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'nonConnecte' });
    m.jouer({ ...m.locale(), pieces: 51 });
    await m.sonner();
    expect(lireCompte(m.stockage)).toBeNull();
    expect(m.locale().pieces).toBe(51);
    expect(m.annonces).toEqual(['nonConnecte']);
  });

  it('« Sortir » pendant un envoi : la réponse est ignorée', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 52 });
    const envoi = m.synchro.envoyer();
    m.synchro.sortir();
    await envoi;
    expect(lireCompte(m.stockage)).toBeNull();
    expect(m.locale().pieces).toBe(52);
  });

  it('« Sortir » pendant un envoi : rend la fin de cet envoi, à attendre avant de changer de page', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 52 });
    let fini = false;
    const envoi = m.synchro.envoyer().then(() => (fini = true));
    let sorti = false;
    const sortie = m.synchro.sortir({ viderAppareil: true }).then(() => (sorti = true));
    expect([fini, sorti]).toEqual([false, false]);
    await Promise.all([envoi, sortie]);
    expect(m.envois).toHaveLength(1);
    expect(m.envois[0]!.ferme.pieces).toBe(52);
  });

  it('Sortir en vidant l’appareil : ferme neuve pour le joueur suivant, rien de perdu', async () => {
    const m = monter();
    m.jouer({ ...m.locale(), pieces: 53 });
    m.synchro.sortir({ viderAppareil: true });
    await m.attendre();
    expect(lireCompte(m.stockage)).toBeNull();
    // Le dernier envoi part quand même (keepalive) avec la ferme jouée.
    expect(m.envois).toEqual([expect.objectContaining({ keepalive: true })]);
    expect(m.envois[0]!.ferme.pieces).toBe(53);
    // L'action pas encore confirmée est aussi gardée en copie de secours sur l'appareil.
    expect(lireSecours(m.stockage)[0]?.ferme).toMatchObject({ pieces: 53 });
    expect(m.locale()).toEqual(creerFerme(m.synchro['d'].maintenant()));
  });

  it('« Jeux » : l’action en attente part et la révision est notée avant de changer de page', async () => {
    const m = monter();
    const avant = lireCompte(m.stockage)!.revision!;
    m.jouer({ ...m.locale(), pieces: 54 });
    await m.synchro.finir();
    expect(m.envois).toHaveLength(1);
    expect(lireCompte(m.stockage)).toMatchObject({ enAttente: false });
    expect(lireCompte(m.stockage)!.revision).toBeGreaterThan(avant);
  });

  it('entrer sur la page des jeux note le compte sans toucher à la ferme ni au serveur', () => {
    const m = monter({ locale: creerFerme(T0) });
    const { session, joueur } = lireCompte(m.stockage)!;
    m.synchro.sortir();
    const ferme = m.locale();
    m.synchro.noterEntree(session, joueur);
    expect(lireCompte(m.stockage)).toMatchObject({ joueur, revision: null, enAttente: false });
    expect(m.locale()).toEqual(ferme);
    expect(m.envois).toEqual([]);
  });

  it('Sortir en vidant l’appareil, ferme neuve : pas de copie de secours inutile', () => {
    const m = monter({ locale: creerFerme(T0) });
    m.synchro.sortir({ viderAppareil: true });
    expect(lireSecours(m.stockage)).toEqual([]);
  });

  it('Sortir en vidant l’appareil sans rattachement : la ferme part quand même en copie', () => {
    const m = monter({ revision: null });
    m.synchro.sortir({ viderAppareil: true });
    expect(lireSecours(m.stockage)[0]?.ferme).toMatchObject({ pieces: 25 });
    expect(m.locale().pieces).toBe(creerFerme(T0).pieces);
  });
});

describe('synchro : connexion sur un appareil qui a déjà une ferme', () => {
  it('decisionConnexion', () => {
    const neuve = creerFerme(T0);
    const jouee = { ...neuve, pieces: 3 };
    expect(decisionConnexion(jouee, null)).toBe('envoyer');
    expect(decisionConnexion(neuve, jouee)).toBe('adopter');
    expect(decisionConnexion(jouee, jouee)).toBe('choisir');
  });

  it('compte sans ferme : la ferme de l’appareil y part', async () => {
    const m = monter({ compte: false });
    m.reponsesGet.push({ ok: true, donnees: { ferme: null, revision: 0 } });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    expect(m.envois).toEqual([expect.objectContaining({ revision: 0 })]);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 1, enAttente: false });
  });

  it('ferme du compte illisible : jamais écrasée par celle de l’appareil', async () => {
    const m = monter({ revision: null, locale: creerFerme(T0) });
    m.reponsesGet.push({ ok: true, donnees: { ferme: null, revision: 686 } });
    await m.synchro.relire();
    m.jouer({ ...m.locale(), pieces: 1 });
    await m.sonner();
    expect(m.envois).toHaveLength(0);
    expect(lireCompte(m.stockage)?.revision).toBeNull();
  });

  it('ferme de l’appareil neuve : celle du compte, sans question', async () => {
    const m = monter({ compte: false, locale: creerFerme(T0) });
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 8 }), revision: 3 },
    });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    expect(m.synchro.choix).toBeNull();
    expect(m.locale().pieces).toBe(8);
    expect(lireCompte(m.stockage)?.revision).toBe(3);
  });

  it('deux fermes jouées : choix ; « Appareil » envoie la nôtre et garde l’autre en secours', async () => {
    const m = monter({ compte: false });
    const serveur = json({ ...creerFerme(T0), pieces: 300 });
    m.reponsesGet.push({ ok: true, donnees: { ferme: serveur, revision: 7 } });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    expect(m.synchro.choix?.revision).toBe(7);
    expect(m.synchro.etat).toBe('enAttente');
    // Rien ne part tant que le joueur n'a pas choisi, même après une action.
    m.jouer({ ...m.locale(), pieces: 26 });
    expect(m.minuteurs).toHaveLength(0);
    await m.synchro.choisir('appareil');
    expect(m.envois).toEqual([expect.objectContaining({ revision: 7 })]);
    expect(m.envois[0]!.ferme.pieces).toBe(26);
    expect(lireSecours(m.stockage).map((c) => (c.ferme as Ferme).pieces)).toEqual([300]);
    expect(m.synchro.choix).toBeNull();
    expect(m.synchro.etat).toBe('sauve');
  });

  it('« Compte » : la ferme du compte, et celle de l’appareil en secours (aucune perte)', async () => {
    const m = monter({ compte: false });
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 300 }), revision: 7 },
    });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    await m.synchro.choisir('compte');
    expect(m.locale().pieces).toBe(300);
    expect(lireSecours(m.stockage).map((c) => (c.ferme as Ferme).pieces)).toEqual([25]);
    expect(m.envois).toHaveLength(0);
  });

  it('choix Compte, puis relecture avec une révision plus récente : la ferme écartée est toujours en secours', async () => {
    const m = monter({ compte: false });
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 300 }), revision: 7 },
    });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    await m.synchro.choisir('compte');
    // Plus tard, l'autre appareil a joué : relecture banale au retour au premier plan.
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 410 }), revision: 9 },
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(410);
    expect(lireSecours(m.stockage).map((c) => (c.ferme as Ferme).pieces)).toEqual([25]);
  });

  it('choix pas encore fait au rechargement : la question revient', async () => {
    const m = monter({ revision: null });
    m.reponsesGet.push({
      ok: true,
      donnees: { ferme: json({ ...creerFerme(T0), pieces: 300 }), revision: 7 },
    });
    await m.synchro.relire();
    expect(m.synchro.choix).not.toBeNull();
  });

  it('création de compte : la ferme rendue par le serveur devient la nôtre', () => {
    const m = monter({ compte: false });
    const rendue = json({ ...m.locale(), pieces: 25 });
    m.synchro.compteCree(SESSION, JOUEUR, rendue, 1);
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 1, enAttente: false });
    expect(m.locale().pieces).toBe(25);
    expect(m.synchro.etat).toBe('sauve');
  });
});

describe('synchro : jetons rafraîchis pendant une requête (session de plus d’une heure)', () => {
  /** L'API range de nouveaux jetons dans le compte avant de répondre (voir creerSynchro). */
  const rafraichir = (m: ReturnType<typeof monter>) =>
    ecrireCompte(m.stockage, {
      ...lireCompte(m.stockage)!,
      session: { ...SESSION, accessToken: 'a2', refreshToken: 'r2' },
    });

  it('entré sur la page des jeux, ferme ouverte plus tard : la ferme du compte arrive', async () => {
    const m = monter({ compte: false, locale: creerFerme(T0) });
    m.synchro.noterEntree(SESSION, JOUEUR);
    m.api.lireFerme.mockImplementationOnce(async () => {
      rafraichir(m);
      const ferme = json({ ...creerFerme(T0), pieces: 158 });
      return { ok: true as const, donnees: { ferme, revision: 686 } };
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(158);
    expect(lireCompte(m.stockage)).toMatchObject({
      revision: 686,
      session: { refreshToken: 'r2' },
    });
  });

  it('relecture : la ferme plus récente du serveur est adoptée', async () => {
    const m = monter();
    m.api.lireFerme.mockImplementationOnce(async () => {
      rafraichir(m);
      const ferme = json({ ...creerFerme(T0), pieces: 60 });
      return { ok: true as const, donnees: { ferme, revision: 5 } };
    });
    await m.synchro.relire();
    expect(m.locale().pieces).toBe(60);
  });

  it('envoi : la nouvelle révision est notée (pas de faux conflit ensuite)', async () => {
    const m = monter();
    m.api.enregistrerFerme.mockImplementationOnce(async () => {
      rafraichir(m);
      return { ok: true as const, donnees: { revision: 5 } };
    });
    m.jouer({ ...m.locale(), pieces: 26 });
    await m.synchro.envoyer();
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 5, enAttente: false });
  });

  it('session refusée, mais déjà rafraîchie par un autre onglet : le compte reste ouvert', async () => {
    const m = monter();
    const refus = async () => {
      rafraichir(m);
      return { ok: false as const, erreur: 'nonConnecte' as const };
    };
    m.api.lireFerme.mockImplementationOnce(refus);
    await m.synchro.relire();
    expect(lireCompte(m.stockage)?.session.refreshToken).toBe('r2');
    // Envoi : même jeton refusé puis changé ailleurs, l'action attend et repart.
    ecrireCompte(m.stockage, { ...lireCompte(m.stockage)!, session: SESSION });
    m.api.enregistrerFerme.mockImplementationOnce(refus);
    m.jouer({ ...m.locale(), pieces: 26 });
    await m.synchro.envoyer();
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 4, enAttente: true });
    await m.sonner();
    expect(lireCompte(m.stockage)).toMatchObject({ revision: 5, enAttente: false });
    expect(m.annonces).toEqual([]);
  });

  it('cadeau : la ferme rendue est adoptée ; session déjà rafraîchie ailleurs, le compte reste', async () => {
    const m = monter();
    const ferme = json({ ...creerFerme(T0), pieces: 60 });
    const r = await m.synchro.echanger(async () => {
      rafraichir(m);
      return { ok: true, donnees: { ferme, revision: 5 } };
    });
    expect(r.ok).toBe(true);
    expect(m.locale().pieces).toBe(60);
    ecrireCompte(m.stockage, { ...lireCompte(m.stockage)!, session: SESSION });
    const refuse = await m.synchro.echanger(async () => {
      rafraichir(m);
      return { ok: false, erreur: 'nonConnecte' };
    });
    expect(refuse).toEqual({ ok: false, erreur: 'reseau' });
    expect(m.synchro.joueur).not.toBeNull();
  });

  it('sorti puis rentré dans le même compte pendant la requête : la réponse est ignorée', async () => {
    const m = monter({ locale: creerFerme(T0) });
    m.api.enregistrerFerme.mockImplementationOnce(async () => {
      m.synchro.noterEntree({ ...SESSION, refreshToken: 'r2' }, JOUEUR);
      return { ok: true as const, donnees: { revision: 5 } };
    });
    m.jouer({ ...m.locale(), pieces: 26 });
    await m.synchro.envoyer();
    expect(lireCompte(m.stockage)?.revision).toBeNull();
  });
});

describe('synchro : session expirée, compte obligatoire', () => {
  const AUTRE = { ...JOUEUR, id: '0b1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Lou' };

  async function expirer() {
    const m = monter();
    m.reponsesPut.push({ ok: false, erreur: 'nonConnecte' });
    m.jouer({ ...m.locale(), pieces: 61 });
    await m.sonner();
    expect(lireCompte(m.stockage)).toBeNull();
    return m;
  }

  it('le même joueur revient : sa ferme reste sur l’appareil', async () => {
    const m = await expirer();
    expect(m.synchro.fermePourNouveauCompte().pieces).toBe(creerFerme(T0).pieces);
    m.reponsesGet.push({ ok: true, donnees: { ferme: null, revision: 0 } });
    await m.synchro.compteEntre(SESSION, JOUEUR);
    expect(m.locale().pieces).toBe(61);
    expect(lireSecours(m.stockage)).toEqual([]);
  });

  it('un autre joueur entre : la ferme du premier part en copie, l’appareil repart à neuf', async () => {
    const m = await expirer();
    m.reponsesGet.push({ ok: true, donnees: { ferme: null, revision: 0 } });
    await m.synchro.compteEntre(SESSION, AUTRE);
    expect(lireSecours(m.stockage)[0]?.ferme).toMatchObject({ pieces: 61 });
    // Le nouveau compte reçoit une ferme neuve, jamais celle du premier joueur.
    expect(m.envois.at(-1)!.ferme.pieces).toBe(creerFerme(T0).pieces);
    expect(m.synchro.choix).toBeNull();
  });

  it('un autre joueur crée un compte : ferme neuve envoyée, celle du premier en copie', async () => {
    const m = await expirer();
    const envoyee = m.synchro.fermePourNouveauCompte();
    expect(envoyee.pieces).toBe(creerFerme(T0).pieces);
    m.synchro.compteCree(SESSION, AUTRE, json(envoyee), 1);
    expect(lireSecours(m.stockage)[0]?.ferme).toMatchObject({ pieces: 61 });
    expect(m.locale().pieces).toBe(creerFerme(T0).pieces);
    // Sans session expirée, c'est bien la ferme de l'appareil qui part dans le compte.
    expect(monter({ compte: false }).synchro.fermePourNouveauCompte().pieces).toBe(25);
  });
});

describe('le profil', () => {
  it('note le nouvel avatar et le nouveau pseudo sur l’appareil', () => {
    const { synchro, stockage } = monter();
    synchro.noterProfil({ id: JOUEUR.id, pseudo: 'Etoile', avatar: 'dessin-rock' }, JOUEUR);
    expect(lireCompte(stockage)).toMatchObject({
      joueur: { ...JOUEUR, pseudo: 'Etoile', avatar: 'dessin-rock' },
      revision: 4,
    });
  });

  it('une réponse en retard n’écrase ni un autre joueur ni un changement plus récent', () => {
    const { synchro, stockage } = monter();
    const vieux = { id: JOUEUR.id, pseudo: 'Vieux', avatar: 'dessin-ninja' as const };
    synchro.noterProfil({ ...vieux, id: '00000000-0000-4000-8000-000000000001' });
    synchro.noterProfil({ id: JOUEUR.id, pseudo: 'Etoile', avatar: undefined }, JOUEUR);
    synchro.noterProfil(vieux, JOUEUR);
    expect(lireCompte(stockage)?.joueur.pseudo).toBe('Etoile');
  });

  it('un changement accepté par le serveur est noté, même si une lecture est passée avant', () => {
    const { synchro, stockage } = monter();
    synchro.noterProfil({ ...JOUEUR, avatar: 'feutrine-chef' }, JOUEUR);
    synchro.noterProfil({ ...JOUEUR, avatar: 'dessin-rock' });
    expect(lireCompte(stockage)?.joueur.avatar).toBe('dessin-rock');
  });
});
