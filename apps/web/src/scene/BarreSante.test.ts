import { describe, expect, it } from 'vitest';
import { Color, SRGBColorSpace } from 'three';
import { SOINS } from '@foliii/content';
import {
  HABILLAGE,
  PX,
  PX_HAUT_BARRE,
  UNITE_PIXEL_MIN,
  couleurSante,
  partArrondie,
  tailleBarre,
  teintesRemplissage,
  unitesParPixel,
} from './BarreSante';
import { PALETTES } from './palettes';

const p = PALETTES.prairie;

describe('barre de santé', () => {
  it('suit les seuils de SOINS.humeur, sans jamais de rouge', () => {
    expect(couleurSante(100, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content - 1, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof - 1, p)).toBe(p.sante.faible);
    expect(couleurSante(0, p)).toBe(p.sante.faible);
    // Jamais de rouge : la teinte reste entre l'orange et le vert.
    const hsl = { h: 0, s: 0, l: 0 };
    for (const c of [p.sante.bien, p.sante.moyen, p.sante.faible]) {
      for (const t of [c, ...teintesRemplissage(c)]) {
        new Color(t.slice(0, 7)).getHSL(hsl, SRGBColorSpace);
        expect(hsl.h * 360, t).toBeGreaterThanOrEqual(25);
        expect(hsl.h * 360, t).toBeLessThanOrEqual(140);
      }
    }
  });

  it('garde une taille constante à l’écran (zoom téléphone), jamais sous 0,8 unité', () => {
    expect(unitesParPixel(33) * 33).toBeCloseTo(1);
    expect(unitesParPixel(50) * 50).toBeCloseTo(1);
    // Très zoomé : la barre grandit avec la scène (plancher).
    expect(unitesParPixel(100)).toBeCloseTo(UNITE_PIXEL_MIN);
  });

  it('a l’habillage de l’interface : contour blanc, pilule épaisse, cœur qui dépasse', () => {
    expect(HABILLAGE.contour).toBe('#ffffff');
    expect(PX.barreHauteur).toBeGreaterThanOrEqual(12);
    const t = tailleBarre(PX.barreLargeur);
    expect(t.largeur).toBeGreaterThan(PX.barreLargeur);
    expect(t.hauteur).toBe(PX.coeur);
    expect(PX_HAUT_BARRE).toBe(PX.ecart + PX.coeur);
  });

  it('partage les textures : remplissage arrondi au pas de 2 %, borné entre 0 et 1', () => {
    expect(partArrondie(100)).toBe(1);
    expect(partArrondie(150)).toBe(1);
    expect(partArrondie(-5)).toBe(0);
    expect(partArrondie(55.4)).toBe(partArrondie(55));
  });
});
