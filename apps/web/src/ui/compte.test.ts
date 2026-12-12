import { describe, expect, it } from 'vitest';
import { agir, creerFerme } from '@foliii/game-core';
import {
  aDeLaProgression,
  CLE_COMPTE,
  CLE_SECOURS_COMPTE,
  COPIES_SECOURS_MAX,
  cleSecoursCompte,
  copierSecours,
  ecrireCompte,
  effacerCompte,
  lireCompte,
  lireSecours,
} from './compte';
import { stockageEnMemoire } from './sauvegarde';

const T0 = 1_800_000_000_000;
const SESSION = { accessToken: 'a', refreshToken: 'r', expireLe: T0 };
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const JOUEUR = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false };

describe('aDeLaProgression', () => {
  it('une ferme neuve n’a pas de progression, même avec le temps qui passe', () => {
    expect(aDeLaProgression(creerFerme(T0))).toBe(false);
    expect(aDeLaProgression({ ...creerFerme(T0), majLe: T0 + 3_600_000, visites: 4 })).toBe(false);
  });

  it('des pièces, de l’XP, un bébé, un achat ou une quête avancée comptent', () => {
    const f = creerFerme(T0);
    expect(aDeLaProgression({ ...f, pieces: 3 })).toBe(true);
    expect(aDeLaProgression({ ...f, xp: 5 })).toBe(true);
    expect(aDeLaProgression({ ...f, prochainId: 2 })).toBe(true);
    expect(aDeLaProgression({ ...f, achats: ['mangeoire'] })).toBe(true);
    expect(aDeLaProgression({ ...f, quete: { index: 0, progres: 1 } })).toBe(true);
    expect(aDeLaProgression({ ...f, cochons: [...f.cochons, { ...f.cochons[0]!, id: 'x' }] })).toBe(
      true,
    );
  });

  it('nourrir un cochon d’Inde (première quête) laisse une trace', () => {
    const f = creerFerme(T0);
    const faim = { ...f, cochons: f.cochons.map((c) => ({ ...c, satiete: 10 })) };
    const r = agir(faim, { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' }, T0 + 1000);
    expect(r.ok).toBe(true);
    expect(aDeLaProgression(r.ferme)).toBe(true);
  });
});

describe('compte local', () => {
  it('se relit, s’efface, et une valeur abîmée vaut « pas de compte »', () => {
    const s = stockageEnMemoire();
    expect(lireCompte(s)).toBeNull();
    ecrireCompte(s, { session: SESSION, joueur: JOUEUR, revision: 3, enAttente: true });
    expect(CLE_COMPTE).toBe('foliii.compte.v1');
    expect(lireCompte(s)).toEqual({
      session: SESSION,
      joueur: JOUEUR,
      revision: 3,
      enAttente: true,
    });
    effacerCompte(s);
    expect(lireCompte(s)).toBeNull();
    s.setItem(CLE_COMPTE, '{pas du json');
    expect(lireCompte(s)).toBeNull();
    s.setItem(CLE_COMPTE, JSON.stringify({ session: {}, joueur: JOUEUR }));
    expect(lireCompte(s)).toBeNull();
  });
});

describe('copie de secours', () => {
  it('garde la ferme avec de la progression, ne recopie pas la même', () => {
    const s = stockageEnMemoire();
    let ecritures = 0;
    const espion = { ...s, setItem: (c: string, v: string) => (ecritures++, s.setItem(c, v)) };
    const f = { ...creerFerme(T0), pieces: 40 };
    expect(copierSecours(espion, f, T0 + 1)).toBe(true);
    const apres1 = ecritures;
    expect(copierSecours(espion, f, T0 + 2)).toBe(true);
    expect(ecritures).toBe(apres1);
    expect(lireSecours(s)).toEqual([{ le: T0 + 1, ferme: json(f) }]);
  });

  it('n’écrase jamais une copie précieuse avec une ferme neuve', () => {
    const s = stockageEnMemoire();
    const precieuse = { ...creerFerme(T0), pieces: 99 };
    copierSecours(s, precieuse, T0);
    expect(copierSecours(s, creerFerme(T0 + 5), T0 + 5)).toBe(false);
    expect(lireSecours(s).map((c) => c.ferme)).toEqual([json(precieuse)]);
    expect(CLE_SECOURS_COMPTE).toBe('foliii.ferme.v1.secours-compte');
  });

  it('garde les 3 dernières copies horodatées, la plus récente d’abord', () => {
    const s = stockageEnMemoire();
    for (let i = 1; i <= 4; i++) copierSecours(s, { ...creerFerme(T0), pieces: i }, T0 + i);
    const copies = lireSecours(s);
    expect(COPIES_SECOURS_MAX).toBe(3);
    expect(copies.map((c) => c.le)).toEqual([T0 + 4, T0 + 3, T0 + 2]);
    expect(copies.map((c) => (c.ferme as { pieces: number }).pieces)).toEqual([4, 3, 2]);
  });

  it('la plus récente reste sous la même clé (une ferme seule), les autres en .2 et .3', () => {
    const s = stockageEnMemoire();
    const ancienne = { ...creerFerme(T0), pieces: 7 };
    // Une copie d'avant la liste (sans heure).
    s.setItem(CLE_SECOURS_COMPTE, JSON.stringify(ancienne));
    copierSecours(s, { ...creerFerme(T0), pieces: 8 }, T0 + 1);
    expect(JSON.parse(s.getItem(CLE_SECOURS_COMPTE)!).pieces).toBe(8);
    expect(JSON.parse(s.getItem(cleSecoursCompte(1))!).pieces).toBe(7);
    expect(cleSecoursCompte(1)).toBe('foliii.ferme.v1.secours-compte.2');
    expect(lireSecours(s).map((c) => c.le)).toEqual([T0 + 1, 0]);
    s.setItem(CLE_SECOURS_COMPTE, '{abîmé');
    expect(lireSecours(s).map((c) => (c.ferme as { pieces: number }).pieces)).toEqual([7]);
  });
});
