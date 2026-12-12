import { describe, expect, it } from 'vitest';
import {
  QUALITES,
  baisser,
  monter,
  plafondQualite,
  qualiteDeDepart,
  reglagesPour,
  seuilsFluidite,
} from './qualite';

const ORDINATEUR = { tactile: false, petitCote: 1080 };
const TELEPHONE = { tactile: true, petitCote: 412 };

describe('qualité du rendu', () => {
  it('un ordinateur démarre en haute, un téléphone ou une tablette en moyenne', () => {
    expect(qualiteDeDepart({ tactile: false, petitCote: 800 })).toBe('haute');
    expect(qualiteDeDepart({ tactile: true, petitCote: 412 })).toBe('moyenne');
    expect(qualiteDeDepart({ tactile: true, petitCote: 768 })).toBe('moyenne');
  });

  it('baisse et remonte d’un cran, sans dépasser le plafond de l’appareil', () => {
    expect(baisser('haute')).toBe('moyenne');
    expect(baisser('basse')).toBe('basse');
    expect(monter('basse')).toBe('moyenne');
    expect(monter('moyenne', 'moyenne')).toBe('moyenne');
    expect(monter('haute', 'moyenne')).toBe('haute');
    expect(plafondQualite({ tactile: true, petitCote: 412 })).toBe('moyenne');
    expect(plafondQualite({ tactile: true, petitCote: 768 })).toBe('haute');
  });

  it('chaque cran coûte moins que le précédent', () => {
    expect(QUALITES.moyenne.dpr).toBeLessThan(QUALITES.haute.dpr);
    expect(QUALITES.basse.dpr).toBeLessThan(QUALITES.moyenne.dpr);
    expect(QUALITES.basse.ombre).toBeLessThan(QUALITES.moyenne.ombre);
  });

  it('l’anticrénelage est le FXAA à chaque cran (plus de MSAA ni d’occlusion en direct)', () => {
    for (const n of ['haute', 'moyenne', 'basse'] as const) {
      expect(QUALITES[n].fxaa).toBe(true);
      expect(QUALITES[n]).not.toHaveProperty('msaa');
      expect(QUALITES[n]).not.toHaveProperty('occlusion');
    }
  });

  it('sur ordinateur, les crans plus bas gardent les effets et baissent la netteté 3D', () => {
    const moyenne = reglagesPour('moyenne', ORDINATEUR);
    const basse = reglagesPour('basse', ORDINATEUR);
    expect(moyenne.echelle).toBe(0.8);
    expect(basse.echelle).toBeLessThan(moyenne.echelle);
    for (const r of [moyenne, basse]) {
      expect(r.fxaa).toBe(true);
      expect(r.ombre).toBe(QUALITES.haute.ombre);
      expect(r.rayonOmbre).toBe(QUALITES.haute.rayonOmbre);
    }
    expect(reglagesPour('haute', ORDINATEUR)).toEqual(QUALITES.haute);
  });

  it('sur téléphone et tablette, rien ne change (pleine netteté à chaque cran)', () => {
    for (const n of ['haute', 'moyenne', 'basse'] as const) {
      expect(reglagesPour(n, TELEPHONE)).toEqual(QUALITES[n]);
      expect(QUALITES[n].echelle).toBe(1);
    }
  });

  it('un ordinateur à 60 Hz qui tourne à 43 images/s baisse d’un cran', () => {
    const [bas, haut] = seuilsFluidite(60, ORDINATEUR);
    expect(43).toBeLessThan(bas);
    expect(haut).toBeLessThan(60);
    expect(seuilsFluidite(60, TELEPHONE)).toEqual([40, 60]);
    expect(seuilsFluidite(120, TELEPHONE)).toEqual([60, 100]);
    expect(seuilsFluidite(144, ORDINATEUR)).toEqual([60, 100]);
  });
});
