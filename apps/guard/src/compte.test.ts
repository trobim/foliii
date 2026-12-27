import { CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import { SAUVEGARDE_GUARD, type ProgressionGuard } from '@foliii/protocol';
import { beforeEach, describe, expect, it } from 'vitest';
import { prendreCadeau } from './cadeau';
import { astuce } from './classement';
import { Compte } from './compte';
import { commencer, creerNiveau, type Partie } from './regles';

const JOUEUR = '11111111-1111-4111-8111-111111111111';

/** Le serveur en mémoire : mêmes réponses que l'API. */
class FauxServeur {
  progression: ProgressionGuard | null = null;
  horsLigne = false;
  appels: string[] = [];
  /** Appelé avant chaque réponse. */
  pendant: () => void = () => undefined;
  fetch = (async (url: string, init: RequestInit) => {
    this.appels.push(`${init.method} ${url}`);
    if (this.horsLigne) throw new TypeError('hors ligne');
    if (init.method === 'PUT') {
      const { progression: p } = JSON.parse(init.body as string);
      this.progression = this.progression ? SAUVEGARDE_GUARD.fusionner(this.progression, p) : p;
    }
    const json = Response.json({ progression: this.progression });
    this.pendant();
    return json;
  }) as unknown as typeof fetch;
}
function appareil(connecte = true) {
  const donnees = new Map<string, string>();
  const connecter = () =>
    donnees.set(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: 0 },
        joueur: { id: JOUEUR, pseudo: 'Zoe', admin: false },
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
/** Gagnée sans perdre de botte : trois popcorns dorés. */
const gagnee = (n: number): Partie => ({ ...commencer(creerNiveau(n)), fin: 'gagne' });

let serveur: FauxServeur;
const ouvrir = (s = appareil()) => new Compte(s, serveur.fetch);
beforeEach(() => {
  serveur = new FauxServeur();
});

describe('le compte', () => {
  it('se retrouve sur un autre appareil, qui le montre', async () => {
    const ici = ouvrir();
    ici.noter(gagnee(1));
    await ici.synchroniser();
    const ailleurs = ouvrir();
    let change = 0;
    ailleurs.change = () => change++;
    await ailleurs.synchroniser();
    await ailleurs.synchroniser();
    expect(ailleurs.progression).toMatchObject({ niveau: 2, etoiles: [3] });
    expect(change).toBe(1);
  });

  it('sans compte : reste sur l’appareil, puis rejoint le compte qui s’y connecte', async () => {
    const s = appareil(false);
    ouvrir(s).noter(gagnee(1));
    expect(serveur.appels).toEqual([]);
    s.connecter();
    await ouvrir(s).synchroniser();
    expect(serveur.progression?.etoiles).toEqual([3]);
    // Le deuxième enfant de la tablette ne le reçoit pas.
    expect(s.donnees.get('popcorn-guard.progression.appareil')).toContain('"niveau":1');
  });

  it('jouer hors ligne ne perd rien, même après un rechargement', async () => {
    const s = appareil();
    serveur.horsLigne = true;
    const avant = ouvrir(s);
    avant.noter(gagnee(1));
    expect(await avant.synchroniser()).toBe(false);
    serveur.horsLigne = false;
    expect(await ouvrir(s).synchroniser()).toBe(true);
    expect(serveur.progression?.niveau).toBe(2);
  });

  it('un niveau gagné pendant l’échange n’est pas écrasé par la réponse', async () => {
    const compte = ouvrir();
    compte.noter(gagnee(1));
    serveur.pendant = () => {
      serveur.pendant = () => undefined;
      compte.noter(gagnee(2));
    };
    await compte.synchroniser();
    await compte.synchroniser();
    expect(serveur.progression?.etoiles).toEqual([3, 3]);
  });

  it('n’envoie rien quand rien n’a changé', async () => {
    const compte = ouvrir();
    await compte.synchroniser();
    await compte.synchroniser();
    expect(serveur.appels).toEqual(['GET /api/guard/moi', 'GET /api/guard/moi']);
  });
});

describe('le cadeau du jour', () => {
  it('sert une fois, et seulement au joueur qui l’a ouvert', () => {
    const s = appareil();
    expect(prendreCadeau(s, JOUEUR)).toBe(0);
    s.setItem(CLE_CADEAU_JOUR, JSON.stringify({ joueurId: JOUEUR, numero: 7 }));
    expect(prendreCadeau(s, 'un-autre')).toBe(0);
    expect(prendreCadeau(s, JOUEUR)).toBe(10);
    expect(prendreCadeau(s, JOUEUR)).toBe(0);
  });
});

describe('le classement', () => {
  const ligne = (pseudo: string, semaine: number, moi = false) => ({
    pseudo,
    avatar: 'feutrine-popcorn' as const,
    moi,
    semaine,
    toujours: semaine,
  });
  it('dit toujours quoi faire ensuite', () => {
    expect(astuce([ligne('Zoe', 0, true)], 'semaine')).toMatch(/Gagne un niveau/);
    expect(astuce([ligne('Zoe', 9, true)], 'semaine')).toMatch(/Ajoute des copains/);
    expect(astuce([ligne('Zoe', 9, true), ligne('Tom', 9)], 'semaine')).toMatch(/Personne devant/);
    expect(astuce([ligne('Zoe', 9, true), ligne('Tom', 20)], 'semaine')).toBe(
      'Encore 12 popcorns dorés pour doubler Tom.',
    );
  });
});
