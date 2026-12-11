import { describe, expect, it } from 'vitest';
import { Color, SRGBColorSpace } from 'three';
import { SOINS } from '@foliii/content';
import { PX, couleurSante, unitesParPixel } from './BarreSante';
import { PALETTES } from './palettes';

const p = PALETTES.prairie;

describe('barre de santé', () => {
  it('suit les seuils du visage d’humeur, sans jamais de rouge', () => {
    expect(couleurSante(100, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content - 1, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof - 1, p)).toBe(p.sante.faible);
    expect(couleurSante(0, p)).toBe(p.sante.faible);
    // Jamais de rouge : la teinte reste entre l'orange et le vert.
    const hsl = { h: 0, s: 0, l: 0 };
    for (const c of [p.sante.bien, p.sante.moyen, p.sante.faible]) {
      new Color(c).getHSL(hsl, SRGBColorSpace);
      expect(hsl.h * 360).toBeGreaterThanOrEqual(25);
      expect(hsl.h * 360).toBeLessThanOrEqual(140);
    }
  });

  it('garde une taille constante à l’écran (zoom téléphone), jamais sous 0,8 unité', () => {
    expect(unitesParPixel(33) * 33).toBeCloseTo(1);
    expect(unitesParPixel(50) * 50).toBeCloseTo(1);
    // Très zoomé : le visage garde au moins 0,8 unité (il grandit avec le cochon d'Inde).
    expect(unitesParPixel(100) * PX.visage).toBeCloseTo(0.8);
  });
});
