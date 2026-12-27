import { describe, expect, it } from 'vitest';
import type { Stockage } from '@foliii/navigateur/compte';
import { SAUVEGARDE_CANNON, type ProgressionCannon } from '@foliii/protocol';
import { cadeauOuvert } from '@foliii/navigateur/cadeau';
import { Compte, depuisCompte, versCompte } from './compte';
import { DEBUT, acheter, habiller, noter, type Progression } from './regles';

const memoire = (depart: Record<string, string> = {}): Stockage => {
  const m = new Map(Object.entries(depart));
  return { getItem: (c) => m.get(c) ?? null, setItem: (c, v) => void m.set(c, v) };
};
const jamais = (() => Promise.reject(new Error('pas de réseau'))) as typeof fetch;
const JOUEUR = '11111111-1111-4111-8111-111111111111';
const appareil = (): Stockage =>
  memoire({
    'foliii.compte.v1': JSON.stringify({
      session: { accessToken: 'a', refreshToken: 'r', expireLe: 0 },
      joueur: { id: JOUEUR, pseudo: 'Zoe', admin: false },
    }),
  });
/** Le serveur en mémoire : mêmes réponses que l'API. */
class FauxServeur {
  progression: ProgressionCannon | null = null;
  horsLigne = false;
  appels: string[] = [];
  /** Appelé avant chaque réponse. */
  pendant: () => void = () => undefined;
  fetch = (async (url: string, init: RequestInit) => {
    this.appels.push(`${init.method} ${url}`);
    if (this.horsLigne) throw new TypeError('hors ligne');
    if (init.method === 'PUT') {
      const { progression: p } = JSON.parse(init.body as string) as {
        progression: ProgressionCannon;
      };
      this.progression = this.progression ? SAUVEGARDE_CANNON.fusionner(this.progression, p) : p;
    }
    const json = Response.json({ progression: this.progression });
    this.pendant();
    return json;
  }) as unknown as typeof fetch;
}
const gagner = (c: Compte, n: number): void => c.garder(noter(c.progression, n, 3)[0]);
const avancee = (): Progression => {
  let p = DEBUT;
  for (const n of [1, 2, 3]) [p] = noter(p, n, 3);
  return acheter(p, 'murs');
};

describe('la sauvegarde', () => {
  it('fait l’aller-retour sans rien perdre, pièces dépensées comprises', () => {
    const p = avancee();
    expect(p.ameliorations.murs).toBe(1);
    expect(depuisCompte(versCompte(p))).toEqual(p);
  });
  it('garde aussi les nouveaux achats et l’habillage', () => {
    let p: Progression = { ...avancee(), niveau: 60, pieces: 0 };
    for (let n = 4; n < 60; n++) [p] = noter(p, n, 3);
    for (const q of ['bouclier', 'cave', 'canons', 'grappe', 'mimou'] as const) p = acheter(p, q);
    p = habiller(habiller(p, 'toit', 4), 'drapeau', 2);
    expect(depuisCompte(versCompte(p))).toEqual(p);
    const deux = depuisCompte(SAUVEGARDE_CANNON.fusionner(versCompte(p), versCompte(avancee())));
    expect(deux.ameliorations).toEqual(p.ameliorations);
    expect(deux.styles).toEqual(['toit-4']);
  });
  it('une sauvegarde d’avant la grande boutique garde ses quatre améliorations', () => {
    const ancienne = { ...versCompte(avancee()), style: undefined, styles: undefined };
    const s = memoire({
      'popcorn-cannon.sauvegarde.appareil': JSON.stringify({
        ...ancienne,
        ameliorations: { murs: 1, taille: 0, canon: 0, munitions: 0 },
      }),
    });
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('se retrouve à la prochaine ouverture', () => {
    const s = memoire();
    new Compte(s, jamais).garder(avancee());
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('reprend une partie de la première version', () => {
    const s = memoire({ 'popcorn-cannon.progression': JSON.stringify(avancee()) });
    expect(new Compte(s, jamais).progression).toEqual(avancee());
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('reprend la première version même sans place pour l’écrire', () => {
    const s = memoire({ 'popcorn-cannon.progression': JSON.stringify(avancee()) });
    const plein: Stockage = {
      ...s,
      setItem: () => {
        throw new Error('plein');
      },
    };
    expect(new Compte(plein, jamais).progression).toEqual(avancee());
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('une partie de la première version rejoint le compte, une seule fois', () => {
    const s = appareil();
    s.setItem('popcorn-cannon.progression', JSON.stringify(avancee()));
    expect(new Compte(s, jamais).progression).toEqual(avancee());
    s.setItem(`popcorn-cannon.sauvegarde.${JOUEUR}`, '');
    expect(new Compte(s, jamais).progression).toEqual(DEBUT);
  });
  it('une sauvegarde abîmée ne bloque pas le jeu', () => {
    const s = memoire({ 'popcorn-cannon.sauvegarde.appareil': '{oups' });
    expect(new Compte(s, jamais).progression).toEqual(DEBUT);
  });
  it('deux appareils : le meilleur de chacun, jamais de pièces en dette', () => {
    const [plus] = noter(DEBUT, 1, 1);
    const m = depuisCompte(SAUVEGARDE_CANNON.fusionner(versCompte(avancee()), versCompte(plus)));
    expect(m.niveau).toBe(4);
    expect(m.etoiles[1]).toBe(3);
    expect(m.pieces).toBeGreaterThanOrEqual(0);
  });
});

describe('le compte', () => {
  it('se retrouve sur un autre appareil, pièces et cadeau compris, et le montre', async () => {
    const serveur = new FauxServeur();
    const ici = new Compte(appareil(), serveur.fetch);
    gagner(ici, 1);
    ici.garder({ ...ici.progression, pieces: ici.progression.pieces + 100, cadeau: 7 });
    await ici.synchroniser();
    const ailleurs = new Compte(appareil(), serveur.fetch);
    let change = 0;
    ailleurs.change = () => change++;
    expect(await ailleurs.synchroniser()).toBe(true);
    await ailleurs.synchroniser();
    // Le cadeau n° 7 est déjà reçu : cet appareil ne le redonne pas.
    expect(ailleurs.progression).toEqual(ici.progression);
    expect(change).toBe(1);
  });
  it('jouer hors ligne ne perd rien, même après un rechargement', async () => {
    const serveur = new FauxServeur();
    const s = appareil();
    serveur.horsLigne = true;
    const avant = new Compte(s, serveur.fetch);
    gagner(avant, 1);
    expect(await avant.synchroniser()).toBe(false);
    serveur.horsLigne = false;
    expect(await new Compte(s, serveur.fetch).synchroniser()).toBe(true);
    expect(serveur.progression?.etoiles).toEqual([3]);
  });
  it('un niveau gagné pendant l’échange n’est pas écrasé par la réponse', async () => {
    const serveur = new FauxServeur();
    const compte = new Compte(appareil(), serveur.fetch);
    gagner(compte, 1);
    serveur.pendant = () => {
      serveur.pendant = () => undefined;
      gagner(compte, 2);
    };
    await compte.synchroniser();
    await compte.synchroniser();
    expect(serveur.progression?.etoiles).toEqual([3, 3]);
  });
  it('l’habillage du dernier appareil où on l’a choisi reste, même après un passage hors ligne', async () => {
    const serveur = new FauxServeur();
    const [ici, la] = [appareil(), appareil()];
    const telephone = new Compte(la, serveur.fetch);
    gagner(telephone, 1);
    await telephone.synchroniser();
    const tablette = new Compte(ici, serveur.fetch);
    await tablette.synchroniser();
    tablette.garder(habiller(tablette.progression, 'toit', 1));
    await tablette.synchroniser();
    // Le téléphone avait déjà une sauvegarde : il reprend le toit de la tablette.
    const plusTard = new Compte(la, serveur.fetch);
    await plusTard.synchroniser();
    expect(plusTard.progression.style.toit).toBe(1);
    serveur.horsLigne = true;
    plusTard.garder(habiller(plusTard.progression, 'toit', 2));
    await plusTard.synchroniser();
    serveur.horsLigne = false;
    await new Compte(la, serveur.fetch).synchroniser();
    expect(serveur.progression?.style.toit).toBe(2);
  });
  it('n’envoie rien quand rien n’a changé', async () => {
    const serveur = new FauxServeur();
    const compte = new Compte(appareil(), serveur.fetch);
    await compte.synchroniser();
    await compte.synchroniser();
    expect(serveur.appels).toEqual(['GET /api/cannon/moi', 'GET /api/cannon/moi']);
  });
  it('une sauvegarde d’avant le cadeau reste lisible', () => {
    const ancienne = { ...versCompte(avancee()), cadeau: undefined };
    const s = memoire({ 'popcorn-cannon.sauvegarde.appareil': JSON.stringify(ancienne) });
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
});

describe('le cadeau du jour', () => {
  it('se lit seulement pour le joueur qui l’a ouvert', () => {
    const s = appareil();
    expect(cadeauOuvert(s, JOUEUR)).toBe(0);
    s.setItem('foliii.cadeau-jour.v1', JSON.stringify({ joueurId: JOUEUR, numero: 7 }));
    expect(cadeauOuvert(s, 'un-autre')).toBe(0);
    expect(cadeauOuvert(s, null)).toBe(0);
    expect(cadeauOuvert(s, JOUEUR)).toBe(7);
  });
});
