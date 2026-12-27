import { describe, expect, it, vi } from 'vitest';
import { CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import { CLE_LETTRES } from '@foliii/content/lettres';
import type { Stockage } from '@foliii/navigateur/compte';

vi.mock('./images', () => ({ adresse: (nom: string) => nom }));
import { Indices } from './cadeau';
import { astuce } from './classement';
import { Compte } from './compte';

const memoire = (depart: Record<string, string> = {}) => {
  const m = new Map(Object.entries(depart));
  const s: Stockage = { getItem: (c) => m.get(c) ?? null, setItem: (c, v) => void m.set(c, v) };
  return { s, m };
};
const connecte = (id: string) => ({
  'foliii.compte.v1': JSON.stringify({
    session: { accessToken: 'a', refreshToken: 'r', expireLe: 4102444800 },
    joueur: { id, pseudo: 'Zoe', admin: false },
  }),
});
/** Un serveur qui garde le plus loin, comme le vrai ; `coupe` : plus d'Internet. */
function serveur(depart: number) {
  const etat = { finis: depart, coupe: false, envois: 0 };
  const leFetch = (async (_: string, init?: RequestInit) => {
    if (etat.coupe) throw new TypeError('coupé');
    if (init?.method === 'PUT') {
      etat.envois++;
      etat.finis = Math.max(etat.finis, (JSON.parse(String(init.body)) as { finis: number }).finis);
    }
    return new Response(JSON.stringify({ finis: etat.finis }));
  }) as typeof fetch;
  return { etat, leFetch };
}
const ID = '00000000-0000-4000-8000-000000000001';

describe('la progression', () => {
  it('sans compte, reste sur l’appareil et n’appelle personne', async () => {
    const { s, m } = memoire();
    const { etat, leFetch } = serveur(9);
    const c = new Compte(s, leFetch);
    c.noter(2);
    expect(await c.synchroniser()).toBe(false);
    expect([m.get('popcorn-machine.finis'), etat.envois]).toEqual(['2', 0]);
  });

  it('ce qui est joué sans compte rejoint le compte, une seule fois', async () => {
    const { s, m } = memoire({ ...connecte(ID), 'popcorn-machine.finis': '7' });
    const { etat, leFetch } = serveur(3);
    const c = new Compte(s, leFetch);
    expect(c.finis).toBe(7);
    await c.synchroniser();
    expect(etat.finis).toBe(7);
    expect(m.get('popcorn-machine.finis')).toBe('0');
  });

  it('un autre appareil est allé plus loin : l’écran le sait', async () => {
    const { s } = memoire(connecte(ID));
    const c = new Compte(s, serveur(12).leFetch);
    c.change = vi.fn();
    await c.synchroniser();
    expect(c.finis).toBe(12);
    expect(c.change).toHaveBeenCalledOnce();
  });

  it('sans Internet, garde tout et l’envoie au retour', async () => {
    const { s } = memoire(connecte(ID));
    const { etat, leFetch } = serveur(0);
    etat.coupe = true;
    const c = new Compte(s, leFetch);
    c.noter(1);
    c.noter(2);
    expect(await c.synchroniser()).toBe(false);
    etat.coupe = false;
    expect(await new Compte(s, leFetch).synchroniser()).toBe(true);
    expect(etat.finis).toBe(2);
  });
});

describe('les indices du cadeau du jour', () => {
  const ouvert = (numero: number, joueurId = ID) => ({
    [CLE_CADEAU_JOUR]: JSON.stringify({ joueurId, numero }),
  });
  it('s’ajoutent une seule fois par cadeau, trois au plus', () => {
    const { s, m } = memoire(ouvert(1));
    const i = new Indices(s, ID);
    expect([i.recevoir(), i.recevoir(), i.nombre]).toEqual([1, 0, 1]);
    const recu = [2, 3, 4].map((numero) => {
      m.set(CLE_CADEAU_JOUR, ouvert(numero)[CLE_CADEAU_JOUR]!);
      return i.recevoir();
    });
    expect(recu).toEqual([1, 1, 0]);
    i.utiliser(8);
    const relu = new Indices(s, ID);
    expect([relu.nombre, relu.aDonne(8), relu.aDonne(9)]).toEqual([2, true, false]);
  });
  it('ceux de l’admin arrivent une seule fois, et peuvent dépasser trois', () => {
    const lettres = (indices: [number, number][], joueurId = ID) => ({
      [CLE_LETTRES]: JSON.stringify({ joueurId, indices }),
    });
    const { s, m } = memoire({ ...ouvert(1), ...lettres([[4, 5]]) });
    const i = new Indices(s, ID);
    expect([i.recevoirLettres(), i.recevoirLettres(), i.nombre]).toEqual([5, 0, 5]);
    // Le cadeau du jour ne les reprend pas.
    expect([i.recevoir(), i.nombre]).toEqual([0, 5]);
    m.set(
      CLE_LETTRES,
      lettres([
        [9, 1],
        [4, 5],
      ])[CLE_LETTRES]!,
    );
    expect([i.recevoirLettres(), i.nombre]).toEqual([1, 6]);
    expect(new Indices(memoire(lettres([[1, 1]], 'autre')).s, ID).recevoirLettres()).toBe(0);
  });
  it('le cadeau d’un autre joueur n’est pas pour moi', () => {
    const { s } = memoire(ouvert(1, 'autre'));
    expect(new Indices(s, ID).recevoir()).toBe(0);
    expect(new Indices(s, null).recevoir()).toBe(0);
  });
});

it('l’astuce du classement dit combien il manque', () => {
  const l = (pseudo: string, toujours: number, moi = false) => ({
    pseudo,
    avatar: 'feutrine-popcorn' as const,
    moi,
    semaine: 0,
    toujours,
  });
  const lignes = [l('Zoe', 4, true), l('Tom', 6), l('Lou', 9)];
  expect(astuce(lignes, 'toujours')).toBe('Encore 3 casse-têtes pour doubler Tom.');
  expect(astuce(lignes, 'semaine')).toContain('Gagne un niveau');
});
