import { describe, expect, it } from 'vitest';
import { Color, OrthographicCamera, PerspectiveCamera, SRGBColorSpace } from 'three';
import { SOINS } from '@foliii/content';
import {
  HABILLAGE,
  PX,
  PX_FIN,
  barreVisible,
  PX_HAUT_BARRE,
  UNITE_PIXEL_MIN,
  couleurSante,
  partArrondie,
  tailleBarre,
  teintesRemplissage,
  unitesParPixel,
  vers,
} from './BarreSante';
import { FOV_PRAIRIE, distancePourEchelle } from './CameraLibre';
import { PALETTES } from './palettes';

const p = PALETTES.prairie;

/** Teinte (degrés) d'une couleur de palette. */
function teinte(c: string): number {
  const hsl = { h: 0, s: 0, l: 0 };
  new Color(c.slice(0, 7)).getHSL(hsl, SRGBColorSpace);
  return hsl.h * 360;
}

describe('barre de santé', () => {
  it('suit les seuils de SOINS.humeur, sans jamais de rouge (dégradé compris)', () => {
    expect(couleurSante(100, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content, p)).toBe(p.sante.bien);
    expect(couleurSante(SOINS.humeur.content - 1, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof, p)).toBe(p.sante.moyen);
    expect(couleurSante(SOINS.humeur.bof - 1, p)).toBe(p.sante.faible);
    expect(couleurSante(0, p)).toBe(p.sante.faible);
    // Jamais de rouge : toutes les teintes du dégradé brillant restent entre l'orange et le vert.
    for (const c of [p.sante.bien, p.sante.moyen, p.sante.faible]) {
      for (const t of teintesRemplissage(c)) {
        expect(teinte(t), t).toBeGreaterThanOrEqual(25);
        expect(teinte(t)).toBeLessThanOrEqual(140);
      }
    }
  });

  it('a un contour blanc, une pilule épaisse et un cœur qui dépasse à gauche', () => {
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
    expect(partArrondie(55)).toBeCloseTo(0.56);
    expect(partArrondie(55.4)).toBe(partArrondie(55));
  });

  it('garde une taille constante à l’écran en orthographique, jamais sous le plancher', () => {
    const o = new OrthographicCamera();
    o.zoom = 33;
    expect(unitesParPixel(o, 915, 10) * 33).toBeCloseTo(1);
    o.zoom = 100;
    expect(unitesParPixel(o, 915, 10)).toBeCloseTo(UNITE_PIXEL_MIN);
  });

  it('garde une taille constante à l’écran en perspective, quelle que soit la distance', () => {
    const c = new PerspectiveCamera(FOV_PRAIRIE);
    const hauteur = 915;
    const d = distancePourEchelle(33, hauteur);
    // À la distance de départ : 1 px CSS = 1/33 unité, comme l'ancien zoom orthographique.
    expect(unitesParPixel(c, hauteur, d) * 33).toBeCloseTo(1);
    // Deux fois plus loin, un pixel couvre deux fois plus de scène : la barre garde sa taille.
    expect(unitesParPixel(c, hauteur, d * 2)).toBeCloseTo(unitesParPixel(c, hauteur, d) * 2);
    // Très près : plancher, la barre grandit avec la scène.
    expect(unitesParPixel(c, hauteur, 0.1)).toBeCloseTo(UNITE_PIXEL_MIN);
  });

  it('glisse en douceur vers la nouvelle santé, sans saut ni dépassement', () => {
    let v = 40;
    const pas: number[] = [];
    for (let i = 0; i < 60; i++) {
      v = vers(v, 90, 1 / 60);
      pas.push(v);
    }
    // Chaque image avance un peu, jamais au-delà de la cible.
    expect(pas[0]).toBeGreaterThan(40);
    expect(pas[0]).toBeLessThan(50);
    expect(Math.max(...pas)).toBeLessThanOrEqual(90);
    // En une seconde, la barre est arrivée.
    expect(v).toBe(90);
  });

  it('fine et discrète : au plus deux tiers de la grande barre (demande de Fabio)', () => {
    expect(PX_FIN.barreLargeur).toBeLessThanOrEqual((PX.barreLargeur * 2) / 3);
    expect(PX_FIN.barreHauteur).toBeLessThanOrEqual((PX.barreHauteur * 2) / 3);
    expect(PX_FIN.coeur).toBeLessThanOrEqual((PX.coeur * 2) / 3);
    expect(tailleBarre(PX_FIN.barreLargeur, PX_FIN).hauteur).toBe(PX_FIN.coeur);
  });

  it('se montre seulement au besoin (choix B) ou quand on touche le cochon d’Inde', () => {
    expect(barreVisible(100, false)).toBe(false);
    expect(barreVisible(SOINS.humeur.content, false)).toBe(false);
    expect(barreVisible(SOINS.humeur.content - 1, false)).toBe(true);
    expect(barreVisible(10, false)).toBe(true);
    expect(barreVisible(100, true)).toBe(true);
  });
});
