import { describe, expect, it } from 'vitest';
import {
  cadrageFond,
  cadrageTour,
  FENETRE_FOND,
  HAUTEUR_FOND,
  HORIZON,
  planEtoiles,
  planNuages,
} from './cielPeint';

/** Haut de la fenêtre montrée, en part de la texture depuis le haut. */
const hautFenetre = (plongee: number) => {
  const { repetitionY, decalageY } = cadrageFond(plongee);
  return 1 - (decalageY + repetitionY);
};

describe('fond de la Prairie', () => {
  it('caméra au plus bas : on voit le ciel en haut de l’écran', () => {
    expect(hautFenetre(0)).toBeCloseTo(0);
  });

  it('vue de dessus : plus de ciel, seulement le sol', () => {
    expect(hautFenetre(1)).toBeGreaterThan(HORIZON);
    expect(hautFenetre(1) + FENETRE_FOND).toBeCloseTo(1);
  });

  it('la fenêtre reste dans la texture', () => {
    for (const p of [-1, 0, 0.3, 0.7, 1, 2]) {
      const { repetitionY, decalageY } = cadrageFond(p);
      expect(decalageY).toBeGreaterThanOrEqual(0);
      expect(decalageY + repetitionY).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('les nuages restent dans le ciel, au-dessus de l’horizon : jamais vus de dessus', () => {
    const nuages = planNuages();
    expect(nuages.length).toBeGreaterThan(3);
    for (const boules of nuages) {
      for (const b of boules) expect(b.y + b.r).toBeLessThan(HAUTEUR_FOND * HORIZON);
    }
    // Vue de dessus, le haut de la fenêtre est sous tous les nuages.
    const bas = Math.max(...nuages.flat().map((b) => b.y + b.r));
    expect(hautFenetre(1) * HAUTEUR_FOND).toBeGreaterThan(bas);
  });

  it('les étoiles de la nuit sont toutes au-dessus de l’horizon', () => {
    const etoiles = planEtoiles();
    expect(etoiles.length).toBeGreaterThan(200);
    for (const e of etoiles) {
      expect(e.y + e.r).toBeLessThan(HAUTEUR_FOND * HORIZON);
      expect(e.eclat).toBeGreaterThanOrEqual(0);
      expect(e.eclat).toBeLessThanOrEqual(1);
    }
  });

  it('un tour complet de caméra ramène le même ciel', () => {
    expect(cadrageTour(0.5, 0.4).decalage).toBeCloseTo(
      cadrageTour(0.5, 0.4 + 2 * Math.PI).decalage,
    );
  });
});
