import { describe, expect, it } from 'vitest';
import { empreintes, FIN_Z, pisteTouchee, surPiste } from './traces';

describe('les traces dans la neige', () => {
  it('trois pistes de gauche à droite, qui ne se croisent jamais', () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const [a, b, c] = [0, 1, 2].map((k) => surPiste(k, t).x);
      expect(b! - a!).toBeGreaterThan(0.55);
      expect(c! - b!).toBeGreaterThan(0.55);
    }
  });

  it('toucher une trace choisit sa piste, même un peu à côté', () => {
    for (const k of [0, 1, 2]) {
      for (const t of [0.3, 0.6, 1]) {
        const p = surPiste(k, t);
        expect(pisteTouchee({ x: p.x + 0.3, z: p.z })).toBe(k);
        expect(pisteTouchee({ x: p.x - 0.3, z: p.z })).toBe(k);
      }
    }
  });

  it('chaque genre se reconnaît : la coupée s’arrête, la vieille a des trous, le retour est à l’envers', () => {
    const fraiche = empreintes(1, 'fraiche', 7);
    const bout = (l: { z: number }[]) => Math.min(...l.map((p) => p.z));
    expect(bout(fraiche)).toBeLessThan(FIN_Z + 1);
    expect(bout(empreintes(1, 'coupee', 7))).toBeGreaterThan(FIN_Z / 2 - 1.5);
    expect(empreintes(1, 'vieille', 7).length).toBeLessThan(fraiche.length);
    // Cap de π : vers −z, la forêt ; proche de 0 : vers Popcorn.
    for (const p of fraiche) expect(Math.cos(p.cap)).toBeLessThan(-0.7);
    for (const p of empreintes(1, 'retour', 7)) expect(Math.cos(p.cap)).toBeGreaterThan(0.7);
  });
});
