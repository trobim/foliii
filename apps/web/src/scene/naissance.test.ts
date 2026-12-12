import { describe, expect, it } from 'vitest';
import { HEROS } from '@foliii/content';
import { ressortApparition } from './CochonPromeneur';
import { identite } from './Prairie';

describe('apparition d’un bébé', () => {
  it('part de rien, rebondit un peu et se pose à sa taille', () => {
    expect(ressortApparition(0)).toBe(0);
    expect(ressortApparition(-1)).toBe(0);
    const pic = Math.max(...Array.from({ length: 100 }, (_, k) => ressortApparition(k / 100)));
    expect(pic).toBeGreaterThan(1.05);
    // Ressort doux : le rebond reste petit.
    expect(pic).toBeLessThan(1.25);
    expect(ressortApparition(5)).toBe(1);
  });
});

describe('identité d’un cochon d’Inde de la scène', () => {
  it('ferme v2 : id et race', () => {
    expect(identite({ id: 'bebe-3', type: 'teddy' })).toEqual({ id: 'bebe-3', type: 'teddy' });
  });

  it('ancienne forme (héros) : son id sert de race', () => {
    const popcorn = HEROS.find((h) => h.id === 'popcorn');
    if (!popcorn) throw new Error('popcorn');
    expect(identite({ heros: popcorn })).toEqual({ id: 'popcorn', type: 'popcorn' });
  });
});
