import { describe, expect, it } from 'vitest';
import { cadrageCiel, HAUTEUR_CIEL, LARGEUR_CIEL, planNuages } from './cielPeint';

describe('ciel peint', () => {
  it('les nuages restent dans le haut du ciel, au-dessus de la ferme', () => {
    for (const n of planNuages()) {
      const bas = Math.max(...n.boules.map((b) => n.y + b.y + b.r));
      const haut = Math.min(...n.boules.map((b) => n.y + b.y - b.r));
      expect(bas).toBeLessThan(HAUTEUR_CIEL * 0.6);
      expect(haut).toBeGreaterThan(HAUTEUR_CIEL * 0.03);
    }
  });

  it('le ciel est le même à chaque partie', () => {
    expect(planNuages()).toEqual(planNuages());
  });

  it("la largeur de l'écran couvre une part du tour qui garde des pixels carrés", () => {
    const { repetition } = cadrageCiel(0.5, 0);
    expect(repetition * LARGEUR_CIEL).toBeCloseTo(0.5 * HAUTEUR_CIEL);
  });

  it('un tour complet de caméra ramène le même ciel', () => {
    const a = cadrageCiel(0.75, 0.4).decalage;
    const b = cadrageCiel(0.75, 0.4 + 2 * Math.PI).decalage;
    expect(a).toBeCloseTo(b);
  });
});
