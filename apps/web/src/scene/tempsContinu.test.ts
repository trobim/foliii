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

  it('un bébé né juste avant le carnet ou un mini-défi est visible après', () => {
    // Bug de prod : l'horloge de la scène repart de 0 quand la 3D se met en pause.
    const naissance = 300;
    // Ancienne façon (horloge de la scène) : le début est dans le futur, le bébé reste à 0.
    const horlogeRemiseAZero = 1.5;
    expect(ressortApparition(horlogeRemiseAZero - naissance)).toBe(0);
    // Temps continu : il avance image par image, même à travers la pause.
    let temps = naissance;
    for (let i = 0; i < 90; i++) temps = avancerTemps(temps, 1 / 60);
    expect(ressortApparition(temps - naissance)).toBe(1);
  });
});
