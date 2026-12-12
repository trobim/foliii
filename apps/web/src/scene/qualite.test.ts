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
    expect(QUALITES.basse.occlusion).toBe(0);
    expect(QUALITES.moyenne.dpr).toBeLessThan(QUALITES.haute.dpr);
    expect(QUALITES.moyenne.occlusion).toBeLessThan(QUALITES.haute.occlusion);
  });

  it('l’occlusion est toujours calculée en demi-résolution (elle est relue floue)', () => {
    expect(QUALITES.haute.occlusionDemi).toBe(true);
    expect(QUALITES.moyenne.occlusionDemi).toBe(true);
  });

  it('sur ordinateur, la qualité moyenne allège l’anticrénelage ; sur téléphone rien ne change', () => {
    expect(reglagesPour('moyenne', ORDINATEUR).msaa).toBe(2);
    expect(reglagesPour('moyenne', ORDINATEUR).occlusion).toBe(QUALITES.moyenne.occlusion);
    expect(reglagesPour('moyenne', TELEPHONE)).toEqual(QUALITES.moyenne);
    expect(reglagesPour('haute', ORDINATEUR)).toEqual(QUALITES.haute);
    expect(reglagesPour('basse', ORDINATEUR)).toEqual(QUALITES.basse);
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
