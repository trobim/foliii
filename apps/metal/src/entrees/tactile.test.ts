import { describe, expect, it } from 'vitest';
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
  const lire = (dx: number, dy: number): string[] => {
    const c = { ...RIEN };
    lireStick(dx, dy, c);
    return Object.entries(c)
      .filter(([k, v]) => v && k !== 'angle')
      .map(([k]) => k);
  };
  it('donne l’angle exact du pouce, et rien au repos', () => {
    const c = { ...RIEN };
    lireStick(3, -4, c);
    expect(c.angle).toBeNull();
    lireStick(30, -17, c);
    expect(c.angle).toBeCloseTo(Math.atan2(-17, 30));
  });
  it('donne les directions du bas comme celles du haut', () => {
    expect(lire(0, 40)).toEqual(['bas']);
    expect(lire(30, 30).sort()).toEqual(['bas', 'droite']);
    expect(lire(-30, 30).sort()).toEqual(['bas', 'gauche']);
    // Un pouce qui glisse un peu vers le bas court toujours tout droit.
    expect(lire(40, 18)).toEqual(['droite']);
  });
});
