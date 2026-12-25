import { describe, expect, it } from 'vitest';
import { DUREE_FRETILLE, formeFretille, fretillement, fretiller } from './fretille';

describe('frétillement d’un objet touché', () => {
  it('court, qui s’éteint, puis plus rien', () => {
    expect(formeFretille(-0.1)).toBeNull();
    const debut = formeFretille(0.05)!;
    expect(Math.abs(debut.rz)).toBeGreaterThan(0);
    expect(debut.ecrase).toBeLessThan(1);
    expect(formeFretille(DUREE_FRETILLE)).toBeNull();
    expect(DUREE_FRETILLE).toBeLessThanOrEqual(0.6);
  });

  it('lu par objet, oublié une fois fini', () => {
    fretiller('tunnel', 1000);
    expect(fretillement('tunnel', 1100)).not.toBeNull();
    expect(fretillement('jouets', 1100)).toBeNull();
    expect(fretillement('tunnel', 1000 + DUREE_FRETILLE * 1000 + 1)).toBeNull();
    expect(fretillement('tunnel', 1100)).toBeNull();
  });
});
