import { describe, expect, it } from 'vitest';
import { FLEURS_CHOCOLAT as F } from '@foliii/content';
import { semer, tailleFleur, type FleurAuSol } from './FleursChocolat';

describe('les fleurs de Chocolat', () => {
  it('une fleur par petit bout de chemin, aucune quand elle ne bouge pas', () => {
    let f: readonly FleurAuSol[] = [];
    for (let k = 0; k < 10; k++) f = semer(f, k * 0.1, { x: 0, z: 0 });
    expect(f).toHaveLength(1);
    f = semer(f, 1, { x: F.ecart, z: 0 });
    expect(f).toHaveLength(2);
  });

  it('jamais plus que le maximum, et les vieilles partent', () => {
    let f: readonly FleurAuSol[] = [];
    for (let k = 0; k < 100; k++) f = semer(f, k * 0.05, { x: k, z: 0 });
    expect(f).toHaveLength(F.max);
    f = semer(f, 1000, { x: -5, z: 0 });
    expect(f).toHaveLength(1);
  });

  it('elle éclot, reste, puis s’efface', () => {
    expect(tailleFleur(0)).toBe(0);
    expect(tailleFleur(3)).toBe(1);
    expect(tailleFleur(F.vie - 0.5)).toBeLessThan(0.5);
    expect(tailleFleur(F.vie)).toBe(0);
  });
});
