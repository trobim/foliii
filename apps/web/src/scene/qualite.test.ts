import { describe, expect, it } from 'vitest';
import { QUALITES, baisser, monter, plafondQualite, qualiteDeDepart } from './qualite';

describe('qualité du rendu', () => {
  it('un ordinateur démarre en haute, un téléphone en moyenne, un petit appareil en basse', () => {
    expect(qualiteDeDepart({ tactile: false, petitCote: 800, coeurs: 8 })).toBe('haute');
    expect(qualiteDeDepart({ tactile: true, petitCote: 412, coeurs: 8 })).toBe('moyenne');
    expect(qualiteDeDepart({ tactile: true, petitCote: 412, coeurs: 4 })).toBe('basse');
    expect(qualiteDeDepart({ tactile: true, petitCote: 412, coeurs: 0 })).toBe('moyenne');
  });

  it('baisse et remonte d’un cran, sans dépasser le plafond de l’appareil', () => {
    expect(baisser('haute')).toBe('moyenne');
    expect(baisser('basse')).toBe('basse');
    expect(monter('basse')).toBe('moyenne');
    expect(monter('moyenne', 'moyenne')).toBe('moyenne');
    expect(monter('haute', 'moyenne')).toBe('haute');
    expect(plafondQualite({ tactile: true, petitCote: 412, coeurs: 8 })).toBe('moyenne');
    expect(plafondQualite({ tactile: true, petitCote: 768, coeurs: 8 })).toBe('haute');
  });

  it('chaque cran coûte moins que le précédent', () => {
    expect(QUALITES.basse.occlusion).toBe(0);
    expect(QUALITES.moyenne.dpr).toBeLessThan(QUALITES.haute.dpr);
    expect(QUALITES.moyenne.occlusion).toBeLessThan(QUALITES.haute.occlusion);
  });
});
