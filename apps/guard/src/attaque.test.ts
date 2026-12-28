import { describe, expect, it } from 'vitest';
import { garderDefense, lireDefense, oublierDefense, type Defense } from './attaque';

function memoire() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}
const MIENNE: Defense = { joueur: 'zoe', ami: 'mila', numero: 1, gestes: [[3, 1, 0, 18]], foin: 4 };

describe('la défense gardée', () => {
  it('attend son attaque, pour ce joueur et ce défi seulement', () => {
    const m = memoire();
    expect(lireDefense(m, 'zoe', 'mila', 1)).toBeNull();
    garderDefense(m, MIENNE);
    expect(lireDefense(m, 'zoe', 'mila', 1)).toEqual(MIENNE);
    // Le frère, sur la même tablette, a lui aussi un premier défi de Mila.
    expect(lireDefense(m, 'leo', 'mila', 1)).toBeNull();
    expect(lireDefense(m, 'zoe', 'tom', 1)).toBeNull();
    expect(lireDefense(m, 'zoe', 'mila', 2)).toBeNull();
    oublierDefense(m);
    expect(lireDefense(m, 'zoe', 'mila', 1)).toBeNull();
  });

  it('un appareil plein ou abîmé ne bloque rien', () => {
    const plein = {
      getItem: () => '{',
      setItem: () => {
        throw new Error('plein');
      },
    };
    expect(garderDefense(plein, MIENNE)).toBe(MIENNE);
    expect(lireDefense(plein, 'zoe', 'mila', 1)).toBeNull();
  });
});
