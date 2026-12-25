import { describe, expect, it } from 'vitest';
import { CADEAUX_JOUR, CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import { prendreCadeau } from '../cadeau';
import { commencer, coupsPossibles, creerNiveau, poserCadeau } from '.';
import { groupes } from './grille';

const LEA = 'lea';
function stockage(numero: unknown, joueurId = LEA) {
  const m = new Map([[CLE_CADEAU_JOUR, JSON.stringify({ joueurId, numero })]]);
  return {
    getItem: (c: string) => m.get(c) ?? null,
    setItem: (c: string, v: string) => void m.set(c, v),
  };
}

describe('le cadeau du jour', () => {
  it('pose chaque aliment spécial, sans rien faire éclater ni toucher au niveau', () => {
    for (const numero of [1, 8, 20, 45]) {
      const partie = commencer(creerNiveau(numero));
      for (const { pop } of CADEAUX_JOUR) {
        const { grille } = poserCadeau(partie, pop);
        const poses = grille.flatMap((p) => (p?.special ? [p.special.split('-')[0]] : []));
        expect(poses.sort()).toEqual([...pop].sort());
        expect(groupes(grille)).toEqual([]);
        expect(coupsPossibles(grille).length).toBeGreaterThan(0);
      }
      expect(partie.grille).toBe(partie.niveau.grille);
    }
  });

  it('ne sert qu’une fois, et seulement au joueur qui l’a ouvert', () => {
    const s = stockage(5);
    expect(prendreCadeau(s, 'tom')).toEqual([]);
    expect(prendreCadeau(s, null)).toEqual([]);
    expect(prendreCadeau(s, LEA)).toEqual(['arc']);
    expect(prendreCadeau(s, LEA)).toEqual([]);
  });

  it('ignore une note absente ou abîmée', () => {
    for (const n of [0, -1, 1.5, 'x', null]) expect(prendreCadeau(stockage(n), LEA)).toEqual([]);
    expect(prendreCadeau({ getItem: () => '{', setItem: () => undefined }, LEA)).toEqual([]);
  });
});
