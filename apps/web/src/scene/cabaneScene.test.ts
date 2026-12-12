import { describe, expect, it } from 'vitest';
import {
  MODELES_CABANE,
  NIVEAUX_CABANE,
  PLANCHER,
  cabaneDeNiveau,
  zoneCabane,
} from './cabaneScene';
import { MODELES } from './Modele';
import { NID, TAILLE } from './plan';
import { rebondPop } from './DecorModeles';

describe('la cabane qui grandit', () => {
  it('un modèle par niveau, du 1 au 4, chacun dans MODELES', () => {
    expect(NIVEAUX_CABANE.map((c) => c.modele)).toEqual([...MODELES_CABANE]);
    for (const m of MODELES_CABANE) expect(MODELES[m]).toMatch(/^\/modeles\/cabane/);
  });

  it('niveau borné : 0 → 1, 9 → 4', () => {
    expect(cabaneDeNiveau(0).modele).toBe('cabane');
    expect(cabaneDeNiveau(2).modele).toBe('cabane2');
    expect(cabaneDeNiveau(9).modele).toBe('cabane4');
  });

  it('grandit sans rapetisser : chaque niveau au moins aussi large, et l’étage plus haut', () => {
    for (let n = 1; n < NIVEAUX_CABANE.length; n++) {
      expect(NIVEAUX_CABANE[n]!.largeur).toBeGreaterThanOrEqual(NIVEAUX_CABANE[n - 1]!.largeur);
    }
    expect(cabaneDeNiveau(3).hauteur).toBeGreaterThan(cabaneDeNiveau(1).hauteur);
    expect(cabaneDeNiveau(4).hauteur).toBeGreaterThan(cabaneDeNiveau(1).hauteur);
  });

  it('même échelle de planche : les niveaux 2 à 4 ont le même plancher, 3 cases au plus', () => {
    for (const n of [2, 3, 4]) {
      expect(cabaneDeNiveau(n).largeur).toBeCloseTo(PLANCHER);
      expect(cabaneDeNiveau(n).profondeur).toBeLessThanOrEqual(3);
    }
  });

  it('reste sur l’île et ne recouvre pas le creux du nid', () => {
    for (const c of NIVEAUX_CABANE) {
      expect(c.x - c.largeur / 2).toBeGreaterThan(-TAILLE / 2 - 0.15);
      expect(c.z - c.profondeur / 2).toBeGreaterThan(-TAILLE / 2 - 0.15);
      // Le bord du panier (rayon) peut frôler le plancher, jamais son creux.
      expect(c.x + c.largeur / 2).toBeLessThan(NID.x - NID.rayon * 0.8);
    }
  });

  it('zone d’appui : couvre le modèle affiché, toit compris', () => {
    for (const c of NIVEAUX_CABANE) {
      const z = zoneCabane(c);
      expect(z.largeur).toBeGreaterThan(c.largeur);
      expect(z.profondeur).toBeGreaterThan(c.profondeur);
      expect(z.hauteur).toBeGreaterThan(c.hauteur);
    }
  });

  it('pop de feutre : part petit, dépasse un peu, se pose à 1', () => {
    expect(rebondPop(0)).toBeLessThan(1);
    expect(Math.max(...[0.2, 0.3, 0.4].map(rebondPop))).toBeGreaterThan(1);
    expect(rebondPop(1)).toBe(1);
  });
});
