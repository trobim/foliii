import { describe, expect, it } from 'vitest';
import { SOINS } from '@foliii/content';
import { creerFerme, satisfaction, type Cochon, type Ferme } from '@foliii/game-core';
import { barreVisible } from '../scene/BarreSante';
import { SEUIL_BAS } from './Jauge';
import { santeBarre } from './santeBarre';

const ferme0 = creerFerme(0);
const ferme = (c: Partial<Cochon>): Ferme => ({
  ...ferme0,
  proprete: 100,
  cochons: [{ ...ferme0.cochons[0]!, satiete: 100, hydratation: 100, bonheur: 100, ...c }],
});

describe('santeBarre : la barre de la scène suit le « ! » de la fiche', () => {
  it('tout va bien : barre cachée', () => {
    const f = ferme({});
    expect(barreVisible(santeBarre(f.cochons[0]!, f), false)).toBe(false);
  });

  it('bonheur au plancher seul : la santé globale reste haute, mais la barre se montre', () => {
    const f = ferme({ bonheur: SOINS.plancher });
    const c = f.cochons[0]!;
    // Le plancher est bien sous le seuil de la fiche : l'alerte peut vraiment arriver.
    expect(SOINS.plancher).toBeLessThan(SEUIL_BAS);
    expect(barreVisible(satisfaction(c, f), false)).toBe(false);
    expect(santeBarre(c, f)).toBe(SOINS.plancher);
    expect(barreVisible(santeBarre(c, f), false)).toBe(true);
  });

  it('faim ou soif basse seule : la barre se montre aussi', () => {
    for (const besoin of ['satiete', 'hydratation'] as const) {
      const f = ferme({ [besoin]: SOINS.plancher });
      expect(barreVisible(santeBarre(f.cochons[0]!, f), false)).toBe(true);
    }
  });

  it('même seuil que la fiche : juste au seuil, pas d’alerte', () => {
    for (const besoin of ['satiete', 'hydratation', 'bonheur'] as const) {
      // Un besoin fractionnaire arrondi au seuil : pas de « ! » dans la fiche, pas de barre.
      for (const v of [SEUIL_BAS, SEUIL_BAS - 0.3]) {
        const f = ferme({ [besoin]: v });
        expect(barreVisible(santeBarre(f.cochons[0]!, f), false)).toBe(false);
      }
    }
  });
});
