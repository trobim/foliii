import { describe, expect, it } from 'vitest';
import { agir, avancerFerme, creerFerme, salutation } from '@foliii/game-core';
import {
  CLE_SAUVEGARDE,
  CLE_SECOURS,
  decoderFerme,
  ecrireFerme,
  laPlusRecente,
  lireFerme,
  ouvrirFerme,
  stockageEnMemoire,
  type Stockage,
} from './sauvegarde';

const T0 = 1_800_000_000_000;

function avec(valeur: string | null): Stockage {
  const s = stockageEnMemoire();
  if (valeur !== null) s.setItem(CLE_SAUVEGARDE, valeur);
  return s;
}

describe('sauvegarde de la ferme', () => {
  it('utilise la clé du contrat', () => {
    expect(CLE_SAUVEGARDE).toBe('foliii.ferme.v1');
  });

  it('relit une sauvegarde valide et compte une nouvelle visite', () => {
    const { ferme } = agir(
      creerFerme(T0),
      { type: 'nourrir', cochonId: 'mimou', nourriture: 'foin' },
      T0,
    );
    const s = stockageEnMemoire();
    ecrireFerme(s, ferme);
    expect(lireFerme(s)).toEqual(ferme);

    const ouverte = ouvrirFerme(s, T0 + 1000);
    expect(ouverte.visites).toBe(2);
    expect(salutation(ouverte)).toBe('retour');
    expect(ouverte.cochons.find((c) => c.id === 'mimou')?.satiete).toBeGreaterThan(80);
  });

  it('crée une ferme neuve si rien n’est sauvegardé', () => {
    const s = avec(null);
    expect(lireFerme(s)).toBeNull();
    const f = ouvrirFerme(s, T0);
    expect(f).toEqual(creerFerme(T0));
    expect(salutation(f)).toBe('bienvenue');
  });

  it('crée une ferme neuve si la sauvegarde n’est pas du JSON', () => {
    const s = avec('{pas du json');
    expect(lireFerme(s)).toBeNull();
    expect(ouvrirFerme(s, T0)).toEqual(creerFerme(T0));
  });

  it('crée une ferme neuve si la sauvegarde ne respecte pas le schéma', () => {
    const abimee = { ...creerFerme(T0), proprete: 250 };
    const s = avec(JSON.stringify(abimee));
    expect(lireFerme(s)).toBeNull();
    expect(ouvrirFerme(s, T0).visites).toBe(1);
  });

  it('crée une ferme neuve si Mimou manque', () => {
    const f = creerFerme(T0);
    const sansMimou = { ...f, cochons: f.cochons.filter((c) => c.id !== 'mimou') };
    const s = avec(JSON.stringify(sansMimou));
    expect(lireFerme(s)).toBeNull();
    expect(ouvrirFerme(s, T0).cochons.map((c) => c.id)).toEqual(['mimou', 'poupi']);
  });

  it('crée une ferme neuve si Poupi manque', () => {
    const f = creerFerme(T0);
    const intrus = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'poupi' ? { ...c, id: 'intrus' } : c)),
    };
    expect(lireFerme(avec(JSON.stringify(intrus)))).toBeNull();
  });

  it('accepte d’autres cochons d’Inde nés plus tard, tant que Mimou et Poupi sont là', () => {
    const f = creerFerme(T0);
    const bebe = { ...f.cochons[0]!, id: 'bebe-1', nom: 'Bébé' };
    const agrandie = { ...f, cochons: [...f.cochons, bebe] };
    expect(lireFerme(avec(JSON.stringify(agrandie)))?.cochons.map((c) => c.id)).toEqual([
      'mimou',
      'poupi',
      'bebe-1',
    ]);
  });

  it('refuse deux cochons d’Inde avec le même identifiant', () => {
    const f = creerFerme(T0);
    const double = { ...f, cochons: [...f.cochons, f.cochons[0]!] };
    expect(decoderFerme(JSON.stringify(double))).toBeNull();
  });

  it('copie une sauvegarde illisible en secours avant de la remplacer', () => {
    const s = avec('{pas du json');
    const neuve = ouvrirFerme(s, T0);
    expect(s.getItem(CLE_SECOURS)).toBeNull(); // ouvrir n'écrit rien
    ecrireFerme(s, neuve);
    expect(s.getItem(CLE_SECOURS)).toBe('{pas du json');
    expect(lireFerme(s)).toEqual(neuve);
    // Les écritures suivantes ne touchent plus au secours.
    ecrireFerme(s, avancerFerme(neuve, T0 + 5000));
    expect(s.getItem(CLE_SECOURS)).toBe('{pas du json');
  });

  it('ne crée pas de secours quand la sauvegarde est lisible ou absente', () => {
    const s = stockageEnMemoire();
    ecrireFerme(s, creerFerme(T0));
    ecrireFerme(s, avancerFerme(creerFerme(T0), T0 + 5000));
    expect(s.getItem(CLE_SECOURS)).toBeNull();
  });

  it('ne casse pas si le stockage refuse de lire ou d’écrire', () => {
    const capricieux: Stockage = {
      getItem: () => {
        throw new Error('refusé');
      },
      setItem: () => {
        throw new Error('plein');
      },
    };
    expect(ouvrirFerme(capricieux, T0)).toEqual(creerFerme(T0));
    expect(() => ecrireFerme(capricieux, creerFerme(T0))).not.toThrow();
  });

  it('ouvrirFerme n’écrit rien : deux ouvertures de suite donnent la même ferme', () => {
    const s = stockageEnMemoire();
    ecrireFerme(s, creerFerme(T0));
    const ecritures: string[] = [];
    const espion: Stockage = {
      getItem: (cle) => s.getItem(cle),
      setItem: (cle) => {
        ecritures.push(cle);
      },
    };
    expect(ouvrirFerme(espion, T0 + 5)).toEqual(ouvrirFerme(espion, T0 + 5));
    expect(ecritures).toEqual([]);
  });
});

describe('deux onglets ouverts', () => {
  const foin = { type: 'nourrir', cochonId: 'mimou', nourriture: 'foin' } as const;

  it('n’écrase pas la ferme plus récente écrite par l’autre onglet, et la rend', () => {
    const s = stockageEnMemoire();
    const depart = creerFerme(T0);
    // Onglet A nourrit Mimou à T0 + 10 s et sauvegarde.
    const a = agir(depart, foin, T0 + 10_000).ferme;
    expect(ecrireFerme(s, a)).toBe(a);
    // Onglet B, resté sur l'ancienne ferme, veut écrire son état de T0 + 5 s.
    const b = avancerFerme(depart, T0 + 5_000);
    const gardee = ecrireFerme(s, b);
    expect(gardee).toEqual(a);
    expect(lireFerme(s)).toEqual(a);
  });

  it('écrit la nôtre quand elle est plus récente que celle sauvegardée', () => {
    const s = stockageEnMemoire();
    const vieille = creerFerme(T0);
    ecrireFerme(s, vieille);
    const recente = agir(vieille, foin, T0 + 10_000).ferme;
    expect(ecrireFerme(s, recente)).toBe(recente);
    expect(lireFerme(s)).toEqual(recente);
  });

  it('laPlusRecente compare majLe et garde la nôtre à égalité ou si rien n’est lu', () => {
    const notre = creerFerme(T0);
    const autre = avancerFerme(notre, T0 + 1000);
    expect(laPlusRecente(notre, autre)).toBe(autre);
    expect(laPlusRecente(autre, notre)).toBe(autre);
    expect(laPlusRecente(notre, { ...notre })).toBe(notre);
    expect(laPlusRecente(notre, null)).toBe(notre);
  });
});
