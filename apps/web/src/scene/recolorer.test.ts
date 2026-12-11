import { describe, expect, it } from 'vitest';
import { hexVersRvb, recolorerPixel, recolorerPixels, refletsDesYeux } from './recolorer';

const ORANGE = hexVersRvb('#d9893b');
const CREME = hexVersRvb('#fff4e0');

describe('recoloration du pelage', () => {
  it('le blanc de référence prend la couleur du pelage', () => {
    const [r, g, b] = recolorerPixel(0.9, 0.9, 0.9, ORANGE, CREME);
    expect(r).toBeCloseTo(ORANGE[0], 1);
    expect(g).toBeCloseTo(ORANGE[1], 1);
    expect(b).toBeCloseTo(ORANGE[2], 1);
  });

  it('le gris-bleu de référence prend la couleur des taches', () => {
    const [r, g, b] = recolorerPixel(0.36, 0.4, 0.47, ORANGE, CREME);
    expect(r).toBeCloseTo(CREME[0], 1);
    expect(g).toBeCloseTo(CREME[1], 1);
    expect(b).toBeCloseTo(CREME[2], 1);
  });

  it('les roses (oreilles, nez, joues) et le noir des yeux ne changent pas', () => {
    expect(recolorerPixel(0.85, 0.5, 0.55, ORANGE, CREME)).toEqual([0.85, 0.5, 0.55]);
    expect(recolorerPixel(0.1, 0.05, 0.08, ORANGE, CREME)).toEqual([0.1, 0.05, 0.08]);
  });

  it('garde le grain du duvet : un blanc plus sombre donne un orange plus sombre', () => {
    const clair = recolorerPixel(0.95, 0.95, 0.95, ORANGE, CREME, 0.9);
    const sombre = recolorerPixel(0.8, 0.8, 0.8, ORANGE, CREME, 0.9);
    expect(sombre[0]).toBeLessThan(clair[0]);
  });

  it('recolore des pixels RVBA et marque le duvet dans l’alpha (255), le reste à 250', () => {
    const px = new Uint8ClampedArray([230, 230, 230, 255, 10, 10, 10, 255, 220, 120, 130, 255]);
    recolorerPixels(px, '#2e211b', '#c8662a');
    expect(px[3]).toBe(255);
    expect(px[7]).toBe(250);
    expect(px[11]).toBe(250);
    expect(px[0]).toBeLessThan(80);
  });

  it('le reflet blanc au milieu d’une pupille noire reste blanc', () => {
    // 3 × 3 : un pixel blanc entouré de noir, sur une image 5 × 5 bordée de blanc (pelage).
    const l = 5;
    const px = new Uint8ClampedArray(l * l * 4).fill(230);
    for (let y = 1; y <= 3; y++)
      for (let x = 1; x <= 3; x++) {
        const i = (y * l + x) * 4;
        if (x === 2 && y === 2) continue;
        px[i] = px[i + 1] = px[i + 2] = 10;
      }
    const masque = refletsDesYeux(px, l, l);
    expect(masque[2 * l + 2]).toBe(1);
    expect(masque[0]).toBe(0);
    recolorerPixels(px, '#2e211b', '#c8662a', l, l);
    expect(px[(2 * l + 2) * 4]).toBe(230);
    expect(px[0]).toBeLessThan(80);
  });

  it('pas de liseré clair à la frontière blanc / gris-bleu', () => {
    // Pixel de transition (luminance 0,5) au milieu d'une zone grise (moyenne 0,45) :
    // (luminance 0,75 dans une zone de moyenne 0,45) : il prend la couleur des taches, sans liseré.
    const [r] = recolorerPixel(0.75, 0.75, 0.75, ORANGE, CREME, 0.45);
    expect(r).toBeCloseTo(CREME[0], 1);
    const [r2] = recolorerPixel(0.5, 0.5, 0.5, ORANGE, CREME, 0.5);
    expect(r2).toBeCloseTo(CREME[0], 2);
  });
});
