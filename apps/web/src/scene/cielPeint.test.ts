import { describe, expect, it } from 'vitest';
import {
  cadrageCiel,
  DEBUT_MER,
  FENETRE_CIEL,
  HAUTEUR_CIEL,
  LARGEUR_CIEL,
  planMer,
  planNuages,
} from './cielPeint';

describe('ciel peint', () => {
  it('les nuages du ciel restent au-dessus de la mer de nuages', () => {
    for (const n of planNuages()) {
      const bas = Math.max(...n.boules.map((b) => n.y + b.y + b.r));
      expect(bas).toBeLessThan(HAUTEUR_CIEL * DEBUT_MER);
    }
  });

  it('la mer de nuages couvre tout le bas de la texture', () => {
    const rangees = planMer();
    expect(rangees.at(-1)!.every((b) => b.y + b.r >= HAUTEUR_CIEL)).toBe(true);
  });

  it('vue de dessus, la fenêtre ne montre plus le ciel du haut', () => {
    const haut = cadrageCiel(0.5, 0, 0);
    const dessus = cadrageCiel(0.5, 0, 1);
    // v = 1 en haut de la texture : la fenêtre du bas a son sommet sous le début de la mer.
    expect(haut.decalageY + haut.repetitionY).toBeCloseTo(1);
    expect(dessus.decalageY + dessus.repetitionY).toBeLessThan(1 - DEBUT_MER + 0.1);
    expect(dessus.decalageY).toBeCloseTo(0);
  });

  it('le ciel est le même à chaque partie', () => {
    expect(planNuages()).toEqual(planNuages());
  });

  it("la largeur de l'écran couvre une part du tour qui garde des pixels carrés", () => {
    const { repetition } = cadrageCiel(0.5, 0, 0.5);
    expect(repetition * LARGEUR_CIEL).toBeCloseTo(0.5 * FENETRE_CIEL);
  });

  it('un tour complet de caméra ramène le même ciel', () => {
    const a = cadrageCiel(0.75, 0.4, 0.3).decalage;
    const b = cadrageCiel(0.75, 0.4 + 2 * Math.PI, 0.3).decalage;
    expect(a).toBeCloseTo(b);
  });
});
