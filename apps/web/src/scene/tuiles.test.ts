import { describe, expect, it } from 'vitest';
import { PALETTES } from './palettes';
import { placementDepart, tuilesDuChemin } from './placementScene';
import { GENRES_TUILE, couleurTuile, genreDeCase, teinteDamier } from './tuiles';

describe('jeu de tuiles du sol en mosaïque', () => {
  it('chaque genre a deux teintes proches mais différentes, dans chaque monde', () => {
    for (const palette of Object.values(PALETTES)) {
      for (const genre of GENRES_TUILE) {
        const [a, b] = palette.sol.tuiles[genre];
        expect(a).toMatch(/^#[0-9a-f]{6}$/);
        expect(b).toMatch(/^#[0-9a-f]{6}$/);
        expect(a).not.toBe(b);
      }
    }
  });

  it('le damier suit le repère du monde (une tuile garde sa teinte quand l’île grandit)', () => {
    expect(teinteDamier(0.5, 0.5)).toBe(0);
    expect(teinteDamier(1.5, 0.5)).toBe(1);
    expect(teinteDamier(-0.5, 0.5)).toBe(1);
    expect(teinteDamier(-3.5, -2.5)).toBe(1);
    // Deux voisines n'ont jamais la même teinte.
    for (let x = -7.5; x < 8; x++) {
      for (let z = -7.5; z < 8; z++) {
        expect(teinteDamier(x, z)).not.toBe(teinteDamier(x + 1, z));
        expect(teinteDamier(x, z)).not.toBe(teinteDamier(x, z + 1));
      }
    }
    const p = PALETTES.prairie;
    expect(couleurTuile(p, 'herbe', 0.5, 0.5)).toBe(p.sol.tuiles.herbe[0]);
  });

  it.each([8, 10, 12, 14])(
    'île de %i cases : chemin sur la bande et le chemin intérieur, herbe ailleurs',
    (t) => {
      const plan = {
        taille: t,
        chemin: tuilesDuChemin(placementDepart(undefined, t).chemin ?? [], t),
      };
      // `genreDeCase` : la ferme et ses deux rangées devant et à droite (repère des cases).
      const cote = t + 2;
      for (let i = 0; i < cote; i++) {
        for (let j = 0; j < cote; j++) {
          const surBande = i >= t || j >= t;
          const surChemin = plan.chemin.some(([ci, cj]) => ci === i && cj === j);
          expect(genreDeCase(plan, i, j)).toBe(surBande || surChemin ? 'chemin' : 'herbe');
        }
      }
    },
  );
});
