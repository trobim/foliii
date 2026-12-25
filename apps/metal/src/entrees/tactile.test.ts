import { describe, expect, it } from 'vitest';
import type { Commande } from '../regles';
import { RIEN } from '../regles';
import { glisser, lireStick } from './tactile';

describe('le pouce droit', () => {
  it('glisse de TIR vers SAUT sans arrêter de tirer, puis revient', () => {
    expect(glisser(['tir'], 'saut')).toEqual(['tir', 'saut']);
    expect(glisser(['tir', 'saut'], 'saut')).toEqual(['tir', 'saut']);
    expect(glisser(['tir', 'saut'], 'tir')).toEqual(['tir']);
    expect(glisser(['saut'], 'solo')).toEqual(['solo']);
  });
});

describe('le stick', () => {
  const lire = (dx: number, dy: number): (keyof Commande)[] => {
    const c = { ...RIEN };
    lireStick(dx, dy, c);
    return (Object.keys(c) as (keyof Commande)[]).filter((k) => c[k]);
  };
  it('donne les directions du bas comme celles du haut', () => {
    expect(lire(0, 40)).toEqual(['bas']);
    expect(lire(30, 30).sort()).toEqual(['bas', 'droite']);
    expect(lire(-30, 30).sort()).toEqual(['bas', 'gauche']);
    // Un pouce qui glisse un peu vers le bas court toujours tout droit.
    expect(lire(40, 18)).toEqual(['droite']);
  });
});
