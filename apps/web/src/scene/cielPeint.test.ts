import { describe, expect, it } from 'vitest';
import { cadrageFond, FENETRE_FOND, HORIZON } from './cielPeint';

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
});
