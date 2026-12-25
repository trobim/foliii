import { describe, expect, it } from 'vitest';
import type { Commande } from '../regles';
import { RIEN } from '../regles';
import type { EtatManette } from './manette';
import { boutonPause, lireManette } from './manette';

const manette = (axes: number[], ...appuis: number[]): EtatManette => ({
  axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: appuis.includes(i) })),
});
const lire = (g: EtatManette): Partial<Commande> => {
  const c = { ...RIEN };
  lireManette(g, c);
  return Object.fromEntries(Object.entries(c).filter(([k, v]) => v && k !== 'angle'));
};

describe('manette Switch', () => {
  it('au repos ne fait rien, même avec un stick un peu décentré', () => {
    expect(lire(manette([0.1, -0.12, 0, 0]))).toEqual({});
  });

  it('stick et croix déplacent, en diagonale aussi', () => {
    expect(lire(manette([0.8, -0.7]))).toEqual({ droite: true, haut: true });
    expect(lire(manette([0, 0], 14))).toEqual({ gauche: true });
  });

  it('le stick donne son angle exact, la croix non', () => {
    const c = { ...RIEN };
    lireManette(manette([0, 0], 14), c);
    expect(c.angle).toBeNull();
    lireManette(manette([0.9, -0.35]), c);
    expect(c.angle).toBeCloseTo(Math.atan2(-0.35, 0.9));
  });

  it('B saute, Y et les gâchettes tirent, A lance le solo, + met en pause', () => {
    expect(lire(manette([0, 0], 0))).toEqual({ saut: true });
    expect(lire(manette([0, 0], 2))).toEqual({ tir: true });
    expect(lire(manette([0, 0], 7))).toEqual({ tir: true });
    expect(lire(manette([0, 0], 1))).toEqual({ solo: true });
    expect(boutonPause(manette([0, 0], 9))).toBe(true);
    expect(boutonPause(manette([0, 0], 1))).toBe(false);
  });

  it('comprend une croix donnée sur un seul axe', () => {
    const axe = (v: number): EtatManette => manette([0, 0, 0, 0, 0, 0, 0, 0, 0, v]);
    expect(lire(axe(1.286))).toEqual({});
    expect(lire(axe(0))).toEqual({});
    expect(lire(axe(-1))).toEqual({ haut: true });
    expect(lire(axe(-0.428))).toEqual({ droite: true });
    expect(lire(axe(0.714))).toEqual({ gauche: true });
  });
});
