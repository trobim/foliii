import { describe, expect, it } from 'vitest';
import { PAS_MAX, avancerTemps } from './tempsContinu';
import { ressortApparition } from './CochonPromeneur';

describe('avancerTemps', () => {
  it('avance de la durée de chaque image', () => {
    expect(avancerTemps(1, 0.016)).toBeCloseTo(1.016);
  });

  it('ne recule jamais et ne saute pas après une longue pause', () => {
    expect(avancerTemps(5, -3)).toBe(5);
    expect(avancerTemps(5, Number.NaN)).toBe(5);
    expect(avancerTemps(5, 40)).toBe(5 + PAS_MAX);
  });

  it("un bébé né juste avant un mini-défi est visible à la fin de son apparition", () => {
    // Bug de prod : l'horloge de la scène repart de 0 quand le mini-défi s'ouvre (pause de la 3D).
    // Avec le temps continu, l'apparition commencée avant la pause se termine quand même.
    let temps = 300;
    const debut = temps;
    for (let i = 0; i < 90; i++) temps = avancerTemps(temps, 1 / 60);
    expect(ressortApparition(temps - debut)).toBe(1);
  });
});
