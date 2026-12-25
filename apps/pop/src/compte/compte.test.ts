import { beforeEach, describe, expect, it } from 'vitest';
import { fusionnerPop, type EtatPop } from '@foliii/protocol';
import { commencer, creerNiveau, type Partie } from '../regles';
import { Compte } from './index';

const JOUEUR = '11111111-1111-4111-8111-111111111111';
const session = (n: number) => ({ accessToken: `a${n}`, refreshToken: `r${n}`, expireLe: 0 });

/** Le serveur en mémoire : mêmes réponses que l'API. */
class FauxServeur {
  etat: EtatPop = {
    jour: '2026-12-25',
    progression: null,
    bonus: 0,
    gouters: 1,
    fleurs: 0,
    loto: null,
    puzzle: 0,
  };
  jeton = 1;
  horsLigne = false;
  /** Le serveur enregistre, mais sa réponse se perd. */
  reponsePerdue = false;
  appels: string[] = [];
  /** Appelé avant chaque réponse. */
  pendant: () => void = () => undefined;

  fetch = (async (url: string, init: RequestInit) => {
    this.appels.push(`${init.method} ${url}`);
    if (this.horsLigne) throw new TypeError('hors ligne');
    const corps = init.body ? JSON.parse(init.body as string) : null;
    if (url === '/api/compte/rafraichir') return Response.json({ session: session(this.jeton) });
    if ((init.headers as Record<string, string>).Authorization !== `Bearer a${this.jeton}`)
      return Response.json({ erreur: 'nonConnecte' }, { status: 401 });
    const e = this.etat;
    if (url.endsWith('/progression')) {
      const { progression: p } = corps;
      this.etat = { ...e, progression: e.progression ? fusionnerPop(e.progression, p) : p };
    }
    if (url.endsWith('/puzzle')) this.etat = { ...e, puzzle: Math.max(e.puzzle, corps.score) };
    if (url.endsWith('/gouter')) {
      if (e.gouters !== corps.reserve && e.gouters !== corps.reserve - 1)
        return Response.json({ erreur: 'plusDeGouter' }, { status: 409 });
      this.etat = { ...e, gouters: corps.reserve - 1 };
    }
    if (this.reponsePerdue) throw new TypeError('réponse perdue');
    this.pendant();
    return Response.json(this.etat);
  }) as unknown as typeof fetch;
}

function appareil(connecte = true) {
  const donnees = new Map<string, string>();
  const connecter = () =>
    donnees.set(
      'foliii.compte.v1',
      JSON.stringify({
        session: session(1),
        joueur: { id: JOUEUR, pseudo: 'Zoe', admin: false },
        revision: 7,
      }),
    );
  if (connecte) connecter();
  return {
    donnees,
    connecter,
    getItem: (c: string) => donnees.get(c) ?? null,
    setItem: (c: string, v: string) => void donnees.set(c, v),
  };
}
const gagnee = (numero: number, score: number): Partie => ({
  ...commencer(creerNiveau(numero)),
  score,
  fin: 'gagne',
});

let serveur: FauxServeur;
const ouvrir = (s = appareil()) => new Compte(s, serveur.fetch);
beforeEach(() => {
  serveur = new FauxServeur();
});

describe('le compte', () => {
  it('se retrouve sur un autre appareil', async () => {
    const ici = ouvrir();
    ici.noter(gagnee(1, 5000));
    await ici.synchroniser();
    const ailleurs = ouvrir();
    await ailleurs.synchroniser();
    expect(ailleurs.progression).toMatchObject({ niveau: 2, scores: [5000] });
  });

  it('sans compte : tout reste sur l’appareil, puis rejoint le compte qui s’y connecte', async () => {
    const s = appareil(false);
    ouvrir(s).noter(gagnee(1, 5000));
    expect(serveur.appels).toEqual([]);
    s.connecter();
    const compte = ouvrir(s);
    await compte.synchroniser();
    expect(serveur.etat.progression?.scores).toEqual([5000]);
    // Le deuxième enfant de la tablette ne le reçoit pas.
    expect(s.donnees.get('popcorn-pop.progression.appareil')).toContain('"niveau":1');
  });

  it('jouer hors ligne ne perd rien, même après un rechargement', async () => {
    const s = appareil();
    serveur.horsLigne = true;
    const avant = ouvrir(s);
    avant.noter(gagnee(1, 5000));
    avant.noterPuzzle('2026-12-25', 8000);
    avant.noterPuzzle('2026-12-25', 3000);
    expect(await avant.synchroniser()).toBe(false);
    serveur.horsLigne = false;
    expect(await ouvrir(s).synchroniser()).toBe(true);
    expect(serveur.etat).toMatchObject({ puzzle: 8000, progression: { niveau: 2 } });
  });

  it('un niveau gagné pendant l’échange n’est pas écrasé par la réponse', async () => {
    const compte = ouvrir();
    compte.noter(gagnee(1, 5000));
    serveur.pendant = () => {
      serveur.pendant = () => undefined;
      compte.noter(gagnee(2, 6000));
    };
    await compte.synchroniser();
    await compte.synchroniser();
    expect(compte.progression.scores).toEqual([5000, 6000]);
    expect(serveur.etat.progression?.scores).toEqual([5000, 6000]);
  });

  it('n’envoie rien quand rien n’a changé', async () => {
    const compte = ouvrir();
    compte.noter(gagnee(1, 5000));
    await compte.synchroniser();
    serveur.appels = [];
    await compte.synchroniser();
    expect(serveur.appels).toEqual(['GET /api/pop/moi']);
  });

  it('rafraîchit un jeton périmé et le range pour les autres jeux', async () => {
    const s = appareil();
    serveur.jeton = 2;
    expect(await ouvrir(s).synchroniser()).toBe(true);
    expect(JSON.parse(s.donnees.get('foliii.compte.v1')!)).toMatchObject({
      session: session(2),
      revision: 7,
    });
  });

  it('les points : les niveaux et les cadeaux', async () => {
    serveur.etat.bonus = 2000;
    const compte = ouvrir();
    compte.noter(gagnee(1, 5000));
    await compte.synchroniser();
    expect(compte.points).toBe(7000);
  });

  it('un goûter dont la réponse s’est perdue n’est mangé qu’une fois', async () => {
    serveur.etat.gouters = 3;
    const compte = ouvrir();
    await compte.synchroniser();
    serveur.reponsePerdue = true;
    expect(await compte.mangerGouter()).toBe('panne');
    serveur.reponsePerdue = false;
    // Entre-temps, le jeu a pu relire son état.
    await compte.synchroniser();
    expect(await compte.mangerGouter()).toBe('mange');
    expect(compte.etat?.gouters).toBe(2);
    expect(await compte.mangerGouter()).toBe('mange');
    expect(serveur.etat.gouters).toBe(1);
  });

  it('goûters mangés sur un autre appareil : on relit ce qu’il reste', async () => {
    serveur.etat.gouters = 3;
    const compte = ouvrir();
    await compte.synchroniser();
    serveur.etat.gouters = 0;
    expect(await compte.mangerGouter()).toBe('refuse');
    expect(compte.etat?.gouters).toBe(0);
  });
});
