import { describe, expect, it } from 'vitest';
import { CABANE_PAR_NIVEAU } from '@foliii/content';
import {
  HAUTEUR_ETAGE,
  NIVEAUX_CABANE,
  cabaneDeNiveau,
  cabaneLocale,
  empriseCabane,
  niveauDeTaille,
  tailleDeNiveau,
  zoneCabane,
} from './cabaneScene';
import { NID, planDe } from './plan';
import { rebondPop } from './DecorModeles';

describe('la cabane de base (maison en modules)', () => {
  it('un module 2 × 2 à tous les niveaux, faite en code, dans ses cases', () => {
    for (const n of [1, 2, 3, 4]) {
      const c = cabaneLocale(n);
      const { largeur, profondeur } = CABANE_PAR_NIVEAU[n - 1]!;
      expect([largeur, profondeur]).toEqual([2, 2]);
      expect(c.largeur).toBeLessThanOrEqual(largeur);
      expect(c.largeur).toBeGreaterThan(largeur - 0.2);
      expect(c.profondeur).toBeLessThanOrEqual(profondeur);
      expect([c.x, c.z, c.rotation]).toEqual([0, 0, 0]);
    }
  });

  it('niveau borné : 0 → 1, 9 → 4 ; même cabane, toit plat au-dessus d’un étage', () => {
    expect(cabaneDeNiveau(0)).toEqual(cabaneDeNiveau(1));
    expect(cabaneDeNiveau(9)).toEqual(cabaneDeNiveau(4));
    for (const c of NIVEAUX_CABANE) {
      expect(c.hauteur).toBeGreaterThan(HAUTEUR_ETAGE);
      expect(c.hauteur).toBeLessThan(HAUTEUR_ETAGE + 0.5);
    }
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
