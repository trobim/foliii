import { describe, expect, it } from 'vitest';
import { TYPES, TYPES_HYBRIDES } from '@foliii/content';
import {
  TYPES_ROBE,
  hasard,
  melangeHex,
  nuancer,
  pelageDuType,
  variationCochon,
} from './variation';

describe('variation de chaque cochon d’Inde', () => {
  it('la même graine donne toujours le même cochon d’Inde', () => {
    expect(variationCochon('bebe-1')).toEqual(variationCochon('bebe-1'));
  });

  it('une Comète est toujours bleu nuit, avec les étoiles de sa deuxième teinte', () => {
    const teintes = TYPES.find((t) => t.id === 'comete')!.visuel.teintes;
    for (let k = 0; k < 60; k++) {
      const v = variationCochon(`comete-${k}`, 'comete');
      // À une petite nuance près, comme toutes les robes.
      expect(ecart(v.robe.couleurs[0], teintes[0]!)).toBeLessThan(40);
      expect(v.pelage.etoiles).toBe(teintes[1]);
    }
    expect(pelageDuType('americain').etoiles).toBeUndefined();
  });

  it('deux graines différentes donnent deux cochons d’Inde différents', () => {
    const a = variationCochon('bebe-1');
    const b = variationCochon('bebe-2');
    expect(a.robe.decalage).not.toEqual(b.robe.decalage);
    expect(a.echelle).not.toEqual(b.echelle);
  });

  it('reste dans des bornes douces (pas de cochon déformé)', () => {
    for (let k = 0; k < 200; k++) {
      const v = variationCochon(`bebe-${k}`);
      for (const e of v.echelle) {
        expect(e).toBeGreaterThan(0.9);
        expect(e).toBeLessThan(1.1);
      }
      expect(v.robe.seuil).toBeGreaterThanOrEqual(0.42);
      expect(v.robe.seuil).toBeLessThanOrEqual(0.58);
      for (const c of v.robe.couleurs) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('tire toutes les robes de vrais cochons d’Inde, avec des couleurs variées', () => {
    const types = new Set<string>();
    const couleurs = new Set<string>();
    for (let k = 0; k < 300; k++) {
      const v = variationCochon(`bebe-${k}`);
      types.add(v.robe.type);
      couleurs.add(v.robe.couleurs[0]);
    }
    expect([...types].sort()).toEqual([...TYPES_ROBE].sort());
    expect(couleurs.size).toBeGreaterThan(100);
  });

  it('les héros gardent leur robe et leurs couleurs', () => {
    const robe = (id: string) => variationCochon(id).robe;
    expect(robe('popcorn').type).toBe('masque');
    expect(robe('popcorn').couleurs.slice(0, 2)).toEqual(['#fbf8f2', '#8e9aae']);
    expect(robe('chocolat').couleurs.slice(0, 2)).toEqual(['#2e211b', '#c8662a']);
    expect(robe('chocolat').liste).toBe(false);
    expect(variationCochon('chocolat').pelage.rosettes).toBe(true);
    expect(robe('mimou').liste).toBe(true);
    // Même robe avec ou sans type : la graine du héros l'emporte.
    expect(variationCochon('popcorn', 'popcorn')).toEqual(variationCochon('popcorn'));
  });

  it('un bébé tire sa robe parmi celles de sa race, avec ses teintes', () => {
    for (const t of TYPES) {
      const robes = new Set<string>();
      for (let k = 0; k < 120; k++) {
        const v = variationCochon(`bebe-${k}`, t.id);
        robes.add(v.robe.type);
        if (t.id === 'popcorn' || t.id === 'chocolat') continue;
        expect(t.visuel.robes).toContain(v.robe.type);
        // La couleur principale est une teinte de la race (à la nuance près), sauf le rouan
        // et l'agouti qui foncent ou éclaircissent.
        if (v.robe.type === 'unicolore' || v.robe.type === 'bicolore') {
          const proche = t.visuel.teintes.some((x) => ecart(x, v.robe.couleurs[0]) < 45);
          expect(proche).toBe(true);
        }
      }
      expect(robes.size).toBe(
        t.id === 'popcorn' || t.id === 'chocolat' ? 1 : t.visuel.robes.length,
      );
    }
  });

  it('chaque bébé est unique, même dans la même race', () => {
    const vues = new Set<string>();
    for (let k = 1; k <= 50; k++)
      vues.add(JSON.stringify(variationCochon(`bebe-${k}`, 'americain')));
    expect(vues.size).toBe(50);
  });

  it('le pelage suit la race : Skinny presque nu, Teddy frisé, poils longs, rosettes, couronne, or', () => {
    expect(pelageDuType('skinny').duvet).toBeLessThan(0.05);
    expect(pelageDuType('skinny').long).toBe(0);
    expect(pelageDuType('teddy').frise).toBe(true);
    expect(pelageDuType('peruvien').long).toBe(1);
    expect(pelageDuType('peruvien').arriere).toBe(false);
    expect(pelageDuType('sheltie').long).toBeGreaterThan(0.4);
    expect(pelageDuType('sheltie').arriere).toBe(true);
    expect(pelageDuType('abyssin').rosettes).toBe(true);
    expect(pelageDuType('couronne').couronne).toBe(true);
    expect(pelageDuType('couronne').rosettes).toBe(false);
    expect(pelageDuType('dore').brillant).toBe(true);
    expect(pelageDuType('americain')).toEqual({
      duvet: 0.2,
      frise: false,
      rosettes: false,
      couronne: false,
      brillant: false,
      long: 0,
      arriere: false,
    });
    expect(pelageDuType(undefined).duvet).toBe(0.2);
  });

  it('un hybride garde le poil de sa race, avec le manteau de son monde ; les autres n’en ont pas', () => {
    for (const h of TYPES_HYBRIDES) {
      const { manteaux, ...poil } = pelageDuType(h.id);
      if (h.heritage) expect(poil, h.id).toEqual(pelageDuType(h.heritage));
      expect(manteaux, h.id).toEqual(h.mondes);
    }
    expect(pelageDuType('givre').manteaux).toBeUndefined();
  });

  it('les races aux poils longs sont plus larges, sans déformer le cochon', () => {
    const moyenne = (type: Parameters<typeof variationCochon>[1], axe: 0 | 1 | 2) => {
      let s = 0;
      for (let k = 0; k < 100; k++) s += variationCochon(`bebe-${k}`, type).echelle[axe];
      return s / 100;
    };
    expect(moyenne('peruvien', 0)).toBeGreaterThan(moyenne('americain', 0) + 0.04);
    expect(moyenne('sheltie', 2)).toBeGreaterThan(moyenne('americain', 2) + 0.05);
    for (const t of TYPES) {
      for (let k = 0; k < 50; k++) {
        for (const e of variationCochon(`bebe-${k}`, t.id).echelle) {
          expect(e).toBeGreaterThan(0.88);
          expect(e).toBeLessThan(1.22);
        }
      }
    }
  });

  it('le Doré reste doré', () => {
    for (let k = 0; k < 30; k++) {
      const v = variationCochon(`bebe-${k}`, 'dore');
      expect(v.robe.type).toBe('unicolore');
      expect(
        ecart(v.robe.couleurs[0], '#e8b84a') < 20 || ecart(v.robe.couleurs[0], '#fff1b8') < 20,
      ).toBe(true);
    }
  });

  it('mélanger deux couleurs', () => {
    expect(melangeHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(melangeHex('#102030', '#102030', 0.3)).toBe('#102030');
  });

  it('nuancer fonce ou éclaircit sans sortir des couleurs', () => {
    expect(nuancer('#808080', 0.5)).toBe('#404040');
    expect(nuancer('#f0f0f0', 2)).toBe('#ffffff');
  });

  it('le hasard est réparti entre 0 et 1', () => {
    const r = hasard('test');
    const tirages = Array.from({ length: 1000 }, r);
    expect(Math.min(...tirages)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...tirages)).toBeLessThan(1);
    const moyenne = tirages.reduce((a, b) => a + b, 0) / tirages.length;
    expect(moyenne).toBeGreaterThan(0.45);
    expect(moyenne).toBeLessThan(0.55);
  });
});

/** Écart entre deux couleurs (distance sur les trois composantes, de 0 à 441). */
function ecart(a: string, b: string): number {
  const na = Number.parseInt(a.slice(1), 16);
  const nb = Number.parseInt(b.slice(1), 16);
  return Math.hypot(
    ((na >> 16) & 255) - ((nb >> 16) & 255),
    ((na >> 8) & 255) - ((nb >> 8) & 255),
    (na & 255) - (nb & 255),
  );
}
