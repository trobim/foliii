import { describe, expect, it } from 'vitest';
import { creerFerme, type Ferme } from '@foliii/game-core';
import { dormeurs, formeNid, nidEnScene, versCible } from './nidScene';

const T0 = 1_000_000;
const MIN = 60_000;
const avec = (nid: Ferme['nid']): Ferme => ({ ...creerFerme(T0), nid });

describe('nid douillet vu par la scène', () => {
  it('suit les 3 états de ferme.nid (un nid préparé est toujours doré)', () => {
    expect(nidEnScene(avec({ etat: 'vide' }), T0)).toEqual({ apparence: 'plat' });
    // Vieille sauvegarde (nid préparé après un défi raté) : doré aussi, comme tout nid préparé.
    expect(nidEnScene(avec({ etat: 'prepare', bonusMiniDefi: false, graine: 1 }), T0)).toEqual({
      apparence: 'dore',
    });
    expect(nidEnScene(avec({ etat: 'prepare', bonusMiniDefi: true, graine: 1 }), T0)).toEqual({
      apparence: 'dore',
    });
    const occupe = avec({
      etat: 'occupe',
      parents: ['popcorn', 'chocolat'],
      debut: T0,
      finPrevue: T0 + 4 * MIN,
      bonusMiniDefi: true,
      tresContents: false,
      graine: 1,
    });
    expect(nidEnScene(occupe, T0 + MIN)).toEqual({
      apparence: 'occupe',
      parents: ['popcorn', 'chocolat'],
      progression: 0.25,
      dore: true,
    });
  });

  it('seul le duo en sieste dort au nid', () => {
    expect(dormeurs(null)).toBeNull();
    expect(dormeurs({ apparence: 'dore' })).toBeNull();
    expect(dormeurs({ apparence: 'occupe', parents: ['a', 'b'], progression: 0 })).toEqual([
      'a',
      'b',
    ]);
  });

  it('paille tassée, gonflée, puis reflets dorés seulement si bonus', () => {
    expect(formeNid(undefined)).toEqual({ gonfle: 0, or: 0 });
    expect(formeNid({ apparence: 'plat' })).toEqual({ gonfle: 0, or: 0 });
    expect(formeNid({ apparence: 'prepare' })).toEqual({ gonfle: 1, or: 0 });
    expect(formeNid({ apparence: 'dore' })).toEqual({ gonfle: 1, or: 1 });
    expect(formeNid({ apparence: 'occupe', parents: ['a', 'b'], progression: 0 }).or).toBe(0);
    expect(
      formeNid({ apparence: 'occupe', parents: ['a', 'b'], progression: 0, dore: true }).or,
    ).toBe(1);
  });

  it('transition douce, immédiate en mouvement réduit', () => {
    const v = versCible(0, 1, 0.1, 4, false);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
    expect(versCible(0, 1, 0.1, 4, true)).toBe(1);
    let x = 0;
    for (let k = 0; k < 60; k++) x = versCible(x, 1, 1 / 30, 4, false);
    expect(x).toBe(1);
  });
});
