import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NomImage } from '../images';
import { HEROS } from '../regles';
import { cestLaFete, enFete } from './fete';

describe('les fêtes d’hiver', () => {
  it('durent du 1er décembre au 10 janvier', () => {
    const jours = [new Date(2026, 10, 30), new Date(2026, 11, 1), new Date(2027, 0, 10)];
    expect([...jours, new Date(2027, 0, 11)].map(cestLaFete)).toEqual([false, true, true, false]);
  });
  it('chaque image de fête existe', () => {
    const la = new Set(readdirSync(new URL('../images/fete', import.meta.url)));
    const noms: NomImage[] = [
      'mondes/neige',
      'obus/boulet',
      'canons/tube-renard',
      ...(['chef', 'fier', 'ordre', 'panique', 'rit', 'parapluie', 'grand-ordre'] as const).map(
        (r) => `renards/${r}` as const,
      ),
      ...HEROS.flatMap((h) => [
        `heros/${h}-calme` as const,
        `heros/${h}-joie` as const,
        `heros/grand-${h}-joie` as const,
      ]),
    ];
    for (const n of noms) {
      const f = enFete(n, true);
      expect(f, n).toMatch(/^fete\//);
      expect(la.has(`${f.slice(5)}.webp`), f).toBe(true);
      expect(enFete(n, false)).toBe(n);
    }
    // Pas de bonnet dessiné : l'image de tous les jours.
    expect(enFete('heros/grand-popcorn-calme', true)).toBe('heros/grand-popcorn-calme');
  });
});
