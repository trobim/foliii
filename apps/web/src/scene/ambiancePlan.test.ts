import { describe, expect, it } from 'vitest';
import { ambianceDe, caseDuDetail, detailVisible } from './ambiancePlan';
import { BOITE, CACTUS, NID, planDe } from './plan';
import { casesObjet, casesOccupees, cleCase, placementDepart } from './placementScene';

const TAILLES = [8, 10, 12, 14] as const;

describe.each(TAILLES)('détails d’ambiance, ferme de %i cases', (t) => {
  const a = ambianceDe(t);
  const f = planDe(t);

  it('pose assez de détails pour habiller la ferme, sans en mettre partout', () => {
    // J3 : le chemin du portillon et la place des grandes cabanes prennent une partie des coins
    // libres ; les objets déplaçables cachent les détails de leurs cases (detailVisible).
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
      expect(Math.abs(d.x)).toBeLessThan(f.cloture.xMax);
      expect(Math.abs(d.z)).toBeLessThan(f.cloture.xMax);
    }
  });

  it('cache les détails sous la cabane, le chemin, le nid, Piquou et la boîte, là où ils sont', () => {
    const demi = t / 2;
    // Tout se déplace (la cabane aussi, étape B) : les cases prises et les pavés du chemin
    // cachent les détails (`detailVisible`), rien n'est réservé d'avance.
    const p = placementDepart(undefined, t);
    const prises = casesOccupees(p, t);
    for (const o of [NID, CACTUS, BOITE]) expect(detailVisible(o, prises, 0, t)).toBe(false);
    expect(detailVisible({ x: f.cabane.x, z: f.cabane.z }, prises, 0, t)).toBe(false);
    const caches = new Set([...prises, ...(p.chemin ?? []).map(cleCase)]);
    for (const c of p.chemin ?? []) {
      expect(detailVisible({ x: c.i - 3.5, z: c.j - 3.5 }, caches, 0, t)).toBe(false);
    }
    // La cabane déplacée au milieu : son coin de départ redevient visible.
    const ailleurs = casesOccupees(
      { ...p, disposition: { ...p.disposition, cabane: { i: 2, j: 2, rotation: 1 } } },
      t,
    );
    expect(detailVisible({ x: -demi + 0.5, z: -demi + 0.5 }, ailleurs, 0, t)).toBe(true);
    expect(
      casesObjet('cabane', { i: 2, j: 2, rotation: 1 }, t).every((c) => ailleurs.has(cleCase(c))),
    ).toBe(true);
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

describe('objets déplaçables', () => {
  it('cachent les détails de leurs cases, et seulement ceux-là', () => {
    const prises = new Set(['6,1']);
    expect(caseDuDetail({ x: 2.5, z: -2.5 })).toBe('6,1');
    expect(detailVisible({ x: 2.2, z: -2.9 }, prises)).toBe(false);
    expect(detailVisible({ x: 1.9, z: -2.5 }, prises)).toBe(true);
    expect(detailVisible({ x: 2.2, z: -2.9 }, new Set())).toBe(true);
  });

  it('cachent un gros buisson qui déborde sur leur case', () => {
    const prises = new Set(['6,1']);
    expect(detailVisible({ x: 1.8, z: -2.5 }, prises, 0.3)).toBe(false);
    expect(detailVisible({ x: 1.5, z: -2.5 }, prises, 0.3)).toBe(true);
  });

  it('gardent le même repère de cases quand la ferme grandit (grille des poses au milieu)', () => {
    for (const t of TAILLES) {
      expect(caseDuDetail({ x: 2.5, z: -2.5 }, t)).toBe('6,1');
      expect(detailVisible({ x: 2.2, z: -2.9 }, new Set(['6,1']), 0, t)).toBe(false);
    }
  });

  it('laissent assez d’herbe haute autour de la ferme de départ', () => {
    const prises = new Set(['6,2', '5,2', '5,0']);
    expect(
      ambianceDe(8).herbesHautes.filter((h) => detailVisible(h, prises, 0.12)).length,
    ).toBeGreaterThanOrEqual(18);
  });
});
