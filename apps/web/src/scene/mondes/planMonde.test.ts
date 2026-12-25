import { describe, expect, it } from 'vitest';
import { MONDES } from '@foliii/content';
import { PLAN_ESPACE, PLAN_JUNGLE, PLAN_VOLCAN } from './planMonde';

describe.each([
  ['volcan', PLAN_VOLCAN],
  ['jungle', PLAN_JUNGLE],
  ['espace', PLAN_ESPACE],
] as const)('plan du monde %s', (monde, plan) => {
  it('une place libre par sauvage, loin les unes des autres', () => {
    expect(plan.places).toHaveLength(MONDES[monde].sauvages);
    plan.places.forEach(([x, z], k) => {
      expect(plan.libre(x, z), `place ${k}`).toBe(true);
      plan.places.slice(k + 1).forEach(([a, b]) => {
        expect(Math.hypot(a - x, b - z)).toBeGreaterThan(1.6);
      });
    });
  });

  it('les promenades restent sur les cases libres, et chacun peut bouger', () => {
    let n = 7;
    const hasard = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (const place of plan.places) {
      let ici = place;
      let pas = 0;
      for (let k = 0; k < 60; k++) {
        const cible = plan.prochaineCible(ici, hasard);
        expect(plan.libre(...cible)).toBe(true);
        if (cible !== ici) pas++;
        ici = cible;
      }
      expect(pas).toBeGreaterThan(30);
    }
  });

  it('le héros se tient devant son repaire, personne d’autre ne passe là', () => {
    expect(plan.libre(...plan.devant)).toBe(false);
  });
});
