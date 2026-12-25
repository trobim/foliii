import { beforeEach, describe, expect, it } from 'vitest';
import type { PartieMetal } from '@foliii/protocol';
import { nouvellePartie, recevoirCadeaux } from '../regles';
import { Parties } from './index';

const JOUEUR = '11111111-1111-4111-8111-111111111111';
const session = (n: number) => ({ accessToken: `a${n}`, refreshToken: `r${n}`, expireLe: 0 });

/** Le serveur en mémoire : mêmes règles que l'API (révisions uniques, 409, jetons). */
class FauxServeur {
  lignes = new Map<number, { revision: number; partie: PartieMetal }>();
  jeton = 1;
  horsLigne = false;
  appels: string[] = [];
  /** Le serveur enregistre, mais sa réponse se perd. */
  reponsePerdue = false;
  heure = '2026-12-25T12:00:00.000Z';
  /** Appelé pendant un enregistrement, avant la réponse. */
  pendant: () => void = () => undefined;
  private revisions = 0;

  poser(place: number, partie: PartieMetal): void {
    this.lignes.set(place, { revision: ++this.revisions, partie });
  }
  private ligne(place: number) {
    const l = this.lignes.get(place);
    return l ? { emplacement: place, majLe: this.heure, ...l } : null;
  }
  fetch = (async (url: string, init: RequestInit) => {
    const { pathname, searchParams } = new URL(url, 'http://jeu');
    this.appels.push(`${init.method} ${pathname}`);
    if (this.horsLigne) throw new TypeError('hors ligne');
    const corps = init.body ? JSON.parse(init.body as string) : null;
    if (pathname === '/api/compte/rafraichir') {
      if (corps.refreshToken !== `r${this.jeton - 1}`) return Response.json({}, { status: 401 });
      return Response.json({ session: session(this.jeton) });
    }
    const entetes = init.headers as Record<string, string>;
    if (entetes.Authorization !== `Bearer a${this.jeton}`) {
      return Response.json({ erreur: 'nonConnecte' }, { status: 401 });
    }
    if (init.method === 'GET') {
      return Response.json({ parties: [1, 2, 3].flatMap((p) => this.ligne(p) ?? []) });
    }
    const place = Number(pathname.split('/').at(-1));
    const attendue = corps?.revision ?? Number(searchParams.get('revision'));
    if ((this.lignes.get(place)?.revision ?? 0) !== attendue) {
      return Response.json({ erreur: 'conflit', actuelle: this.ligne(place) }, { status: 409 });
    }
    if (init.method === 'DELETE') {
      this.lignes.delete(place);
      return Response.json({ ok: true });
    }
    this.poser(place, corps.partie);
    this.pendant();
    if (this.reponsePerdue) throw new TypeError('réponse perdue');
    return Response.json({ revision: this.revisions });
  }) as unknown as typeof fetch;
}

function appareil(connecte = true) {
  const donnees = new Map<string, string>();
  if (connecte) {
    const compte = { session: session(1), joueur: { id: JOUEUR, pseudo: 'Zoe', admin: false } };
    donnees.set('foliii.compte.v1', JSON.stringify({ ...compte, revision: 7, enAttente: true }));
  }
  return {
    donnees,
    getItem: (c: string) => donnees.get(c) ?? null,
    setItem: (c: string, v: string) => void donnees.set(c, v),
  };
}

let serveur: FauxServeur;
let heure = 0;
const ouvrir = (stockage = appareil()) => new Parties(stockage, serveur.fetch, () => ++heure);
const neuve = (heros: 'popcorn' | 'chocolat' = 'popcorn') =>
  nouvellePartie(crypto.randomUUID(), heros);
const temps = (joue: number) => (p: PartieMetal) => ({ ...p, joue });

beforeEach(() => {
  serveur = new FauxServeur();
  heure = 0;
});

describe('les parties sauvegardées', () => {
  it('se retrouvent sur un autre appareil du même compte', async () => {
    const p = neuve('chocolat');
    const ici = ouvrir();
    ici.ajouter(p, 1);
    await ici.envoyer();
    expect(ici.aJour).toBe(true);
    const ailleurs = ouvrir();
    await ailleurs.synchroniser();
    expect(ailleurs.liste).toEqual([null, p, null]);
  });

  it('une ancienne version ailleurs ne fait pas revenir un boss battu ici', async () => {
    const recif = { medailles: ['fini' as const], score: 9 };
    const p = { ...neuve(), niveaux: { recif: { ...recif, boss: true } } };
    const [ici, ailleurs] = [ouvrir(), ouvrir()];
    ici.ajouter(p);
    await ici.envoyer();
    await ailleurs.synchroniser();
    ailleurs.modifier(p.id, (x) => ({ ...x, joue: 50, niveaux: { recif } }));
    await ailleurs.envoyer();
    await ici.synchroniser();
    expect(ici.trouver(p.id)).toMatchObject({ joue: 50, niveaux: { recif: { boss: true } } });
    expect(serveur.lignes.get(1)?.partie.niveaux.recif?.boss).toBe(true);
  });

  it('sans compte, restent sur l’appareil et rien ne part', async () => {
    const stockage = appareil(false);
    const p = neuve();
    const parties = ouvrir(stockage);
    parties.ajouter(p);
    await parties.synchroniser();
    expect(serveur.appels).toEqual([]);
    expect(ouvrir(stockage).liste[0]).toEqual(p);
  });

  it('jouée hors ligne, part au retour du réseau, même après un rechargement', async () => {
    const stockage = appareil();
    serveur.horsLigne = true;
    const p = neuve();
    const avant = ouvrir(stockage);
    avant.ajouter(p);
    avant.modifier(p.id, temps(90));
    await avant.envoyer();
    expect(avant.aJour).toBe(false);
    serveur.horsLigne = false;
    const apres = ouvrir(stockage);
    await apres.synchroniser();
    expect(apres.aJour).toBe(true);
    expect(serveur.lignes.get(1)?.partie.joue).toBe(90);
  });

  it('un changement pendant l’envoi part aussi', async () => {
    const p = neuve();
    const parties = ouvrir();
    serveur.pendant = () => {
      serveur.pendant = () => undefined;
      parties.modifier(p.id, temps(5));
    };
    parties.ajouter(p);
    await parties.envoyer();
    expect(serveur.lignes.get(1)?.partie.joue).toBe(5);
    expect(parties.aJour).toBe(true);
  });

  it('jouée sur deux appareils, garde les citrouilles et le meilleur des deux', async () => {
    const p = neuve();
    const [ici, ailleurs] = [ouvrir(), ouvrir()];
    ici.ajouter(p);
    await ici.envoyer();
    await ailleurs.synchroniser();
    ici.modifier(p.id, (x) => ({
      ...x,
      niveaux: { potager: { medailles: ['fini', 'sansChute'], score: 100 } },
    }));
    await ici.envoyer();
    ailleurs.modifier(p.id, (x) => ({
      ...x,
      joue: 40,
      niveaux: { potager: { medailles: ['fini', 'legumes'], score: 900 } },
    }));
    await ailleurs.envoyer();
    const garde = serveur.lignes.get(1)?.partie;
    expect(garde?.niveaux.potager).toEqual({
      medailles: ['fini', 'sansChute', 'legumes'],
      score: 900,
      difficulte: 'moyen',
    });
    expect(garde?.joue).toBe(40);
  });

  it('effacée sur un autre appareil, ne revient pas', async () => {
    const p = neuve();
    const [ici, ailleurs] = [ouvrir(), ouvrir()];
    ici.ajouter(p);
    await ici.envoyer();
    await ailleurs.synchroniser();
    ici.effacer(p.id);
    await ici.envoyer();
    expect(serveur.lignes.size).toBe(0);
    ailleurs.modifier(p.id, temps(3));
    await ailleurs.envoyer();
    expect(ailleurs.liste).toEqual([null, null, null]);
    expect(serveur.lignes.size).toBe(0);
  });

  it('neuve hors ligne à une place prise ailleurs, change de place', async () => {
    const [a, b] = [neuve(), neuve('chocolat')];
    serveur.horsLigne = true;
    const parties = ouvrir();
    parties.ajouter(a);
    await parties.envoyer();
    serveur.horsLigne = false;
    serveur.poser(1, b);
    await parties.synchroniser();
    expect(parties.liste).toEqual([b, a, null]);
    expect(serveur.lignes.get(2)?.partie.id).toBe(a.id);
  });

  it('remplace une partie effacée hors ligne', async () => {
    const [a, b] = [neuve(), neuve('chocolat')];
    const parties = ouvrir();
    parties.ajouter(a);
    await parties.envoyer();
    serveur.horsLigne = true;
    parties.effacer(a.id);
    parties.ajouter(b, 0);
    await parties.envoyer();
    serveur.horsLigne = false;
    await parties.synchroniser();
    expect(serveur.lignes.get(1)?.partie).toEqual(b);
  });

  it.each([true, false])('effacée dès son premier envoi (réponse perdue : %s)', async (perdue) => {
    const p = neuve();
    const parties = ouvrir();
    if (!perdue) serveur.pendant = () => parties.effacer(p.id);
    serveur.reponsePerdue = perdue;
    parties.ajouter(p);
    await parties.envoyer();
    serveur.reponsePerdue = false;
    if (perdue) parties.effacer(p.id);
    await parties.envoyer();
    await parties.synchroniser();
    expect(serveur.lignes.size).toBe(0);
    expect(parties.liste).toEqual([null, null, null]);
    expect(parties.aJour).toBe(true);
  });

  it('une partie neuve remplace celle dont la réponse s’était perdue', async () => {
    const [a, b] = [neuve(), neuve('chocolat')];
    const parties = ouvrir();
    serveur.reponsePerdue = true;
    parties.ajouter(a);
    await parties.envoyer();
    serveur.reponsePerdue = false;
    parties.effacer(a.id);
    parties.ajouter(b, 0);
    await parties.envoyer();
    expect([...serveur.lignes.values()].map((l) => l.partie.id)).toEqual([b.id]);
    expect(parties.liste).toEqual([b, null, null]);
  });

  it('un appareil en retard ne fait pas reculer le niveau en cours', async () => {
    const p = neuve();
    const [ici, retard] = [ouvrir(), ouvrir()];
    ici.ajouter(p);
    await ici.envoyer();
    await retard.synchroniser();
    const a = (reprise: number) => (x: PartieMetal) => ({
      ...x,
      enCours: { niveau: 'potager' as const, reprise, score: 0, legumes: 0, chutes: 0, t: 0 },
    });
    serveur.horsLigne = true;
    retard.modifier(p.id, a(1));
    await retard.envoyer();
    serveur.horsLigne = false;
    ici.modifier(p.id, a(3));
    await ici.envoyer();
    await retard.synchroniser();
    expect(serveur.lignes.get(1)?.partie.enCours?.reprise).toBe(3);
    // À l'inverse, le dernier à jouer l'emporte.
    heure = Date.parse(serveur.heure) + 1000;
    ici.modifier(p.id, a(4));
    await ici.envoyer();
    expect(serveur.lignes.get(1)?.partie.enCours?.reprise).toBe(4);
  });

  it('un cadeau reçu sur un appareil en retard ne passe pas devant la partie jouée ailleurs', async () => {
    const p = neuve();
    const tablette = appareil();
    const vieille = ouvrir(tablette);
    vieille.ajouter(p);
    await vieille.envoyer();
    const telephone = ouvrir();
    await telephone.synchroniser();
    const enCours = {
      niveau: 'potager' as const,
      reprise: 3,
      score: 900,
      legumes: 0,
      chutes: 0,
      t: 0,
    };
    telephone.modifier(p.id, (q) => ({ ...q, heros: 'chocolat', enCours }));
    await telephone.envoyer();
    heure = Date.parse(serveur.heure) + 1000;
    const cadeau = (q: PartieMetal) => recevoirCadeaux(q, 1);
    const ici = ouvrir(tablette);
    ici.completer(p.id, cadeau);
    await ici.envoyer();
    expect(ici.trouver(p.id)).toMatchObject({ heros: 'chocolat', enCours, jour: { cadeau: 1 } });
    expect(ici.aJour).toBe(true);
  });

  it('neuve hors ligne quand les trois places sont prises, attend qu’une se libère', async () => {
    const stockage = appareil();
    const attend = neuve('chocolat');
    serveur.horsLigne = true;
    const parties = ouvrir(stockage);
    parties.ajouter(attend);
    await parties.envoyer();
    serveur.horsLigne = false;
    const prises = [neuve(), neuve(), neuve()];
    prises.forEach((p, i) => serveur.poser(i + 1, p));
    await parties.synchroniser();
    expect(parties.liste).toEqual(prises);
    expect(parties.enAttente).toBe(1);
    const apres = ouvrir(stockage);
    apres.effacer(prises[1]!.id);
    await apres.envoyer();
    expect(apres.enAttente).toBe(0);
    expect(serveur.lignes.get(2)?.partie).toEqual(attend);
  });

  it('faites sans compte, rejoignent le compte à la connexion', async () => {
    const stockage = appareil(false);
    const p = neuve();
    ouvrir(stockage).ajouter(p);
    stockage.setItem('foliii.compte.v1', appareil().donnees.get('foliii.compte.v1')!);
    const dejaLa = neuve('chocolat');
    serveur.poser(1, dejaLa);
    const parties = ouvrir(stockage);
    await parties.synchroniser();
    expect(parties.liste).toEqual([dejaLa, p, null]);
    expect(serveur.lignes.get(2)?.partie).toEqual(p);
    const encore = ouvrir(stockage);
    await encore.synchroniser();
    expect(encore.liste).toEqual([dejaLa, p, null]);
  });

  it('dit quand la session est finie', async () => {
    serveur.jeton = 9;
    const parties = ouvrir();
    await parties.synchroniser();
    expect(parties.sessionFinie).toBe(true);
  });

  it('pas plus de trois, et la dernière jouée est celle de CONTINUER', () => {
    const parties = ouvrir(appareil(false));
    const trois = [neuve(), neuve(), neuve()];
    for (const p of trois) expect(parties.ajouter(p)).toBe(true);
    expect(parties.ajouter(neuve())).toBe(false);
    parties.modifier(trois[1]!.id, temps(1));
    expect(parties.recente?.id).toBe(trois[1]!.id);
  });

  it('rafraîchit une session finie sans toucher au reste du compte', async () => {
    const stockage = appareil();
    serveur.jeton = 2;
    const parties = ouvrir(stockage);
    parties.ajouter(neuve());
    await parties.envoyer();
    expect(parties.aJour).toBe(true);
    expect(JSON.parse(stockage.donnees.get('foliii.compte.v1')!)).toMatchObject({
      session: session(2),
      joueur: { id: JOUEUR },
      revision: 7,
      enAttente: true,
    });
  });

  it('si un autre joueur se connecte entre-temps, rien ne part dans son compte', async () => {
    const stockage = appareil();
    const parties = ouvrir(stockage);
    const autre = { id: '22222222-2222-4222-8222-222222222222', pseudo: 'Tom', admin: false };
    stockage.setItem('foliii.compte.v1', JSON.stringify({ session: session(1), joueur: autre }));
    parties.ajouter(neuve());
    await parties.envoyer();
    expect(serveur.appels).toEqual([]);
    expect(ouvrir(stockage).liste).toEqual([null, null, null]);
  });
});
