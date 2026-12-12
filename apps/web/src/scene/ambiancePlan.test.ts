import { describe, expect, it } from 'vitest';
import { ambianceDe } from './ambiancePlan';
import { planDe } from './plan';

const TAILLES = [8, 10, 12, 14] as const;

describe.each(TAILLES)('détails d’ambiance, ferme de %i cases', (t) => {
  const a = ambianceDe(t);
  const f = planDe(t);

  it('pose assez de détails pour habiller la ferme, sans en mettre partout', () => {
    // J3 : le chemin du portillon, la mangeoire et l'abreuvoir prennent une partie des coins libres.
    // Plus de place dans une grande ferme : plus de touffes, toujours raisonnable (instanciées).
    expect(a.herbesHautes.length).toBeGreaterThanOrEqual(20);
    expect(a.herbesHautes.length).toBeLessThan(120 * (t / 8) ** 2);
    expect(a.cailloux.length).toBeGreaterThanOrEqual(3);
    expect(a.champignons.length).toBeGreaterThanOrEqual(10);
  });

  it('ne pose jamais rien dans l’enclos où marchent les cochons d’Inde, ni hors de la clôture', () => {
    const e = f.enclos;
    for (const d of [...a.herbesHautes, ...a.cailloux, ...a.champignons, ...a.buissons]) {
      const dedans = d.x > e.xMin && d.x < e.xMax && d.z > e.zMin && d.z < e.zMax;
      expect(dedans).toBe(false);
      expect(Math.abs(d.x)).toBeLessThan(f.cloture.bord);
      expect(Math.abs(d.z)).toBeLessThan(f.cloture.bord);
    }
  });

  it('laisse libres le cactus, le chemin, la cabane, le nid et la boîte aux lettres', () => {
    const demi = t / 2;
    expect(a.estLibre(f.cactus.x, f.cactus.z)).toBe(false);
    const [i, j] = f.chemin[2]!;
    expect(a.estLibre(i - demi + 0.5, j - demi + 0.5)).toBe(false); // chemin
    expect(a.estLibre(f.cabane.x, f.cabane.z)).toBe(false); // cabane
    expect(a.estLibre(f.nid.x, f.nid.z)).toBe(false); // nid
    expect(a.estLibre(f.boite.x, f.boite.z)).toBe(false); // boîte aux lettres (J5)
    expect(a.estLibre(demi - 0.6, demi - 1.6, 0.05)).toBe(true); // coin libre devant
  });

  it('pose au moins trois gros buissons dans des coins libres', () => {
    expect(a.buissons.length).toBeGreaterThanOrEqual(3);
    for (const b of a.buissons) expect(a.estLibre(b.x, b.z, 0.2)).toBe(true);
  });

  it('est toujours pareil (pas de hasard qui change)', () => {
    expect(ambianceDe(t)).toBe(a);
  });
});
