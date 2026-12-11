import { describe, expect, it } from 'vitest';
import {
  DIAMETRE_COCHON,
  FOV_PRAIRIE,
  PLACE_MENU,
  distanceAmortie,
  distancePourTenir,
  hauteurTeteVoulue,
} from './CameraLibre';

describe('zoom amorti', () => {
  it('glisse vers la distance voulue sans la dépasser, puis s’y pose', () => {
    let d = 10;
    const vues: number[] = [];
    for (let i = 0; i < 120; i++) {
      d = distanceAmortie(d, 20, 1 / 60, 9);
      vues.push(d);
    }
    expect(vues[0]).toBeGreaterThan(10);
    expect(vues[0]).toBeLessThan(12);
    expect(vues.every((v, i) => i === 0 || v >= (vues[i - 1] ?? 0))).toBe(true);
    expect(d).toBe(20);
  });

  it('ne fait pas de bond après une image très lente', () => {
    expect(distanceAmortie(10, 20, 2, 9)).toBeLessThan(20);
  });
});

describe('cadrage du cochon d’Inde choisi', () => {
  it('pose la tête pour que tout le menu tienne entre la ligne du haut et le bas', () => {
    const h = 900;
    const tete = hauteurTeteVoulue(h);
    const centre = tete + PLACE_MENU.sousLaTete;
    expect(centre - PLACE_MENU.dessus).toBeGreaterThanOrEqual(PLACE_MENU.hautReserve);
    expect(centre + PLACE_MENU.dessous).toBeLessThanOrEqual(h - PLACE_MENU.margeBas);
  });

  it('sur un écran trop bas, garde d’abord la fiche du haut visible', () => {
    const tete = hauteurTeteVoulue(400);
    expect(tete + PLACE_MENU.sousLaTete - PLACE_MENU.dessus).toBe(PLACE_MENU.hautReserve);
  });

  it('recule assez pour que le cochon d’Inde tienne dans l’anneau', () => {
    const h = 800;
    const d = distancePourTenir(DIAMETRE_COCHON, PLACE_MENU.diametreCochon, h);
    const pxParUnite = h / (2 * Math.tan((FOV_PRAIRIE * Math.PI) / 360) * d);
    expect(DIAMETRE_COCHON * pxParUnite).toBeCloseTo(PLACE_MENU.diametreCochon, 5);
    expect(distancePourTenir(DIAMETRE_COCHON, 90, h)).toBeGreaterThan(d);
  });
});
