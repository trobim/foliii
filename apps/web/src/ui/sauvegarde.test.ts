import { describe, expect, it } from 'vitest';
import { agir, creerFerme, salutation } from '@foliii/game-core';
import {
  CLE_SAUVEGARDE,
  ecrireFerme,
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

  it('crée une ferme neuve si un cochon d’Inde inconnu remplace Poupi', () => {
    const f = creerFerme(T0);
    const intrus = {
      ...f,
      cochons: f.cochons.map((c) => (c.id === 'poupi' ? { ...c, id: 'intrus' } : c)),
    };
    expect(lireFerme(avec(JSON.stringify(intrus)))).toBeNull();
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

  it('ouvrir deux fois sans écrire donne la même ferme (StrictMode)', () => {
    const s = stockageEnMemoire();
    ecrireFerme(s, creerFerme(T0));
    expect(ouvrirFerme(s, T0 + 5)).toEqual(ouvrirFerme(s, T0 + 5));
  });
});
