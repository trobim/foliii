import { describe, expect, it } from 'vitest';
import { EXTENSIONS } from '@foliii/content';
import { marcheDe } from './marchePlan';
import { planDe, TAILLE_DEPART } from './plan';
import { CASES_DALLE_GLACE, droiteEcran, placePorteGlace } from './porteGlacePlan';
import { PORTE } from './portePlan';
import { rectTerrain } from './terrainsPlan';

const recouvre = (
  a: { xMin: number; xMax: number; zMin: number; zMax: number },
  b: { xMin: number; xMax: number; zMin: number; zMax: number },
) => a.xMin < b.xMax && b.xMin < a.xMax && a.zMin < b.zMax && b.zMin < a.zMax;

describe('porte de glace sur la ferme', () => {
  it('se pose sur une dalle 2 × 2 collée au bord gauche de l’île, la porte au centre', () => {
    for (const taille of [8, 10, 12, 14]) {
      const plan = planDe(taille);
      const { pose, dalle } = placePorteGlace(plan.ile, plan.rect);
      expect(dalle.xMax).toBe(plan.ile.xMin);
      expect(dalle.xMax - dalle.xMin).toBe(CASES_DALLE_GLACE);
      expect(dalle.zMax - dalle.zMin).toBe(CASES_DALLE_GLACE);
      expect(dalle.zMin).toBeGreaterThanOrEqual(plan.ile.zMin);
      expect(dalle.zMax).toBeLessThanOrEqual(plan.rect.zMax);
      expect(pose.x).toBe((dalle.xMin + dalle.xMax) / 2);
      expect(pose.z).toBe((dalle.zMin + dalle.zMax) / 2);
      expect(PORTE.largeur).toBeLessThanOrEqual(CASES_DALLE_GLACE);
    }
  });

  it('ne gêne ni la ferme, ni la route du village, ni ses portes magiques', () => {
    for (const taille of [8, 10, 12, 14]) {
      const plan = planDe(taille);
      const m = marcheDe(taille);
      const { dalle } = placePorteGlace(plan.ile, plan.rect);
      expect(recouvre(dalle, plan.ile)).toBe(false);
      for (const p of [m.porteArrivee, m.porteDepart]) {
        const r = { xMin: p.x - 1, xMax: p.x + 1, zMin: p.z - 1, zMax: p.z + 1 };
        expect(recouvre(dalle, r)).toBe(false);
      }
    }
  });

  it('ne déborde pas l’île à l’écran : le cadrage de la ferme ne change pas', () => {
    const plan = planDe(TAILLE_DEPART);
    const { dalle } = placePorteGlace(plan.ile, plan.rect);
    const gaucheIle = droiteEcran(plan.ile.xMin, plan.ile.zMax);
    expect(droiteEcran(dalle.xMin, dalle.zMax)).toBeGreaterThanOrEqual(gaucheIle - 1e-9);
    // Et pas plus loin vers le fond que le coin du haut de l'île.
    expect(dalle.xMin + dalle.zMin).toBeGreaterThanOrEqual(plan.ile.xMin + plan.ile.zMin);
  });

  it('se pose au-delà du terrain à vendre à gauche, sans le chevaucher', () => {
    const plan = planDe(TAILLE_DEPART);
    const terrain = rectTerrain('gauche', plan.ile);
    const { dalle } = placePorteGlace(plan.ile, plan.rect, true);
    expect(recouvre(dalle, terrain)).toBe(false);
    expect(dalle.xMax).toBe(plan.ile.xMin - EXTENSIONS.largeur);
  });

  it('suit le bord gauche quand une bande est achetée à gauche', () => {
    const sans = planDe(TAILLE_DEPART);
    const avec = planDe(TAILLE_DEPART, { gauche: 1, arriere: 0, droite: 0, avant: 0 });
    const a = placePorteGlace(sans.ile, sans.rect);
    const b = placePorteGlace(avec.ile, avec.rect);
    expect(b.pose.x).toBe(a.pose.x - EXTENSIONS.largeur);
    expect(b.dalle.xMax).toBe(avec.ile.xMin);
  });
});
