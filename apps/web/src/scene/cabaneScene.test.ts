import { describe, expect, it } from 'vitest';
import {
  MODELES_CABANE,
  NIVEAUX_CABANE,
  LARGEURS_PLANCHER,
  cabaneDeNiveau,
  empriseCabane,
  niveauDeTaille,
  tailleDeNiveau,
  zoneCabane,
} from './cabaneScene';
import { MODELES } from './Modele';
import { NID, planDe } from './plan';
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

  it('grandit vraiment : chaque niveau plus large, plus profond et plus haut que le précédent', () => {
    for (let n = 1; n < NIVEAUX_CABANE.length; n++) {
      const [a, b] = [NIVEAUX_CABANE[n - 1]!, NIVEAUX_CABANE[n]!];
      expect(b.largeur).toBeGreaterThan(a.largeur);
      expect(b.profondeur).toBeGreaterThan(a.profondeur);
      expect(b.hauteur).toBeGreaterThan(a.hauteur);
    }
    // Le manoir couvre bien plus de sol que la petite cabane.
    const surface = (n: number) => cabaneDeNiveau(n).largeur * cabaneDeNiveau(n).profondeur;
    expect(surface(4)).toBeGreaterThan(6 * surface(1));
  });

  it('grossit à l’écran malgré le recul de la caméra : nettement plus grosse à chaque niveau', async () => {
    // Taille apparente ≈ (hauteur vue + emprise vue de haut) / recul de la caméra. Mesure fine
    // (sommets projetés, téléphone 390 × 844) : +21 %, +20 %, +21 %.
    const { reculPourTaille } = await import('./Prairie');
    const apparente = (n: number) => {
      const c = cabaneDeNiveau(n);
      const vue = 0.77 * c.hauteur + (0.64 * (c.largeur + c.profondeur)) / Math.SQRT2;
      return vue / reculPourTaille(tailleDeNiveau(n));
    };
    for (let n = 2; n <= 4; n++) expect(apparente(n) / apparente(n - 1)).toBeGreaterThan(1.12);
  });

  it('emprises : ≈ 2 × 2, 3,5 × 3, 4 × 4 et 6 × 6 cases (même échelle dans les deux sens)', () => {
    const cases = [
      [2, 2.4],
      [3, 3.6],
      [3.8, 4.05],
      [5.7, 6.1],
    ] as const;
    cases.forEach(([min, max], i) => {
      const c = cabaneDeNiveau(i + 1);
      expect(Math.max(c.largeur, c.profondeur)).toBeGreaterThan(min);
      expect(Math.max(c.largeur, c.profondeur)).toBeLessThanOrEqual(max);
      if (i > 0) expect(c.largeur).toBeCloseTo(LARGEURS_PLANCHER[i]!);
    });
  });

  it('taille de la ferme et niveau vont ensemble : 8, 10, 12, 14', () => {
    expect([1, 2, 3, 4].map(tailleDeNiveau)).toEqual([8, 10, 12, 14]);
    expect([8, 10, 12, 14].map(niveauDeTaille)).toEqual([1, 2, 3, 4]);
    expect(tailleDeNiveau(9)).toBe(14);
  });

  it('reste collée au coin du fond à gauche, dans la clôture, à chaque taille de ferme', () => {
    for (const n of [1, 2, 3, 4]) {
      const t = tailleDeNiveau(n);
      const [x0, x1, z0, z1] = empriseCabane(cabaneDeNiveau(n));
      // Dans la ferme, jamais par-dessus les poteaux de la clôture (bord - 0,075).
      expect(x0).toBeGreaterThan(-t / 2 + 0.07);
      expect(z0).toBeGreaterThan(-t / 2 + 0.07);
      // Contre le coin : au plus une demi-case de jeu au fond et à gauche.
      expect(x0).toBeLessThan(-t / 2 + 0.5);
      expect(z0).toBeLessThan(-t / 2 + 0.5);
      // Elle ne déborde pas du quart du fond à gauche de la ferme.
      expect(x1).toBeLessThan(0);
      expect(z1).toBeLessThan(0);
    }
  });

  it('suit le coin quand la ferme grandit (même place par rapport au coin)', () => {
    const a = cabaneDeNiveau(1, 8);
    const b = cabaneDeNiveau(1, 14);
    expect(b.x - a.x).toBeCloseTo(-3);
    expect(b.z - a.z).toBeCloseTo(-3);
  });

  it('ne recouvre pas le creux du nid à sa case de départ, à aucun niveau', () => {
    // Le nid se déplace (« tout se déplace ») : sa case de départ reste libre à toutes les tailles.
    for (const n of [1, 2, 3, 4]) {
      const { cabane } = planDe(tailleDeNiveau(n));
      const [, droite, , devant] = empriseCabane(cabane);
      const dehors = droite < NID.x - NID.rayon * 0.8 || devant < NID.z - NID.rayon * 0.8;
      expect(dehors, `niveau ${n}`).toBe(true);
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

describe('la ferme qui grandit, à l’écran', () => {
  it('les dalles neuves poussent : de 0 à 1, petit dépassement, en vague courte', async () => {
    const { poussee, retardPousse, DUREE_POUSSE, VAGUE_POUSSE } = await import('./Decor');
    expect(poussee(0)).toBe(0);
    expect(poussee(1)).toBe(1);
    expect(Math.max(...[0.3, 0.4, 0.5, 0.6].map(poussee))).toBeGreaterThan(1);
    for (const [i, j] of [
      [0, 0],
      [15, 15],
      [7, 3],
    ] as const) {
      const r = retardPousse(i, j, 16);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r + DUREE_POUSSE).toBeLessThan(VAGUE_POUSSE + DUREE_POUSSE + 0.1);
    }
  });

  it('la caméra recule avec l’île : 1 au départ, toujours plus ensuite', async () => {
    const { reculPourTaille, zoomPrairie } = await import('./Prairie');
    expect(reculPourTaille(8)).toBe(1);
    for (const [a, b] of [
      [8, 10],
      [10, 12],
      [12, 14],
    ] as const)
      expect(reculPourTaille(b)).toBeGreaterThan(reculPourTaille(a));
    // Recul ≈ rapport des zooms : la ferme 14 × 14 tient là où tenait la 8 × 8.
    const z8 = zoomPrairie(810, 1080, 0.86, 8);
    const z14 = zoomPrairie(810, 1080, 0.86, 14);
    expect(z8 / z14).toBeCloseTo(reculPourTaille(14), 0);
  });
});
