import { describe, expect, it } from 'vitest';
import { EXTENSIONS } from '@foliii/content';
import { ileDeTaille } from './plan';
import { debordsSocle, englobant, rectZone } from './zonesPlan';

describe('zones de terrain dans la scène', () => {
  it('la case (0, 0) est l’île de la ferme, à toutes les tailles', () => {
    for (const t of [8, 10, 12, 14]) {
      const ile = ileDeTaille(t);
      expect(rectZone({ colonne: 0, rangee: 0 }, t)).toEqual({
        xMin: ile.xMin,
        xMax: ile.xMax,
        zMin: ile.zMin,
        zMax: ile.zMax,
      });
    }
  });

  it('les zones se collent bord à bord, sans trou ni chevauchement, et s’écartent avec la ferme', () => {
    for (const t of [8, 14]) {
      const ile = ileDeTaille(t);
      const gauche = rectZone({ colonne: -1, rangee: 0 }, t);
      expect(gauche.xMax).toBe(ile.xMin);
      expect(gauche.xMax - gauche.xMin).toBe(EXTENSIONS.largeur);
      expect([gauche.zMin, gauche.zMax]).toEqual([ile.zMin, ile.zMax]);
      const loin = rectZone({ colonne: -2, rangee: 0 }, t);
      expect(loin.xMax).toBe(gauche.xMin);
      const devant = rectZone({ colonne: 1, rangee: 1 }, t);
      expect([devant.xMin, devant.zMin]).toEqual([ile.xMax, ile.zMax]);
      // Bords entiers : les tuiles tombent pile sur les cases, le damier continue.
      for (const v of Object.values(loin)) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('englobant et débords du socle', () => {
    const t = 8;
    const r = englobant([
      rectZone({ colonne: 0, rangee: 0 }, t),
      rectZone({ colonne: -1, rangee: 0 }, t),
    ]);
    expect(r.xMin).toBe(ileDeTaille(t).xMin - EXTENSIONS.largeur);
    const d = debordsSocle({ colonne: -1, rangee: 0 }, [{ colonne: 0, rangee: 0 }]);
    expect(d).toEqual({ gauche: 0, droite: 0.4, fond: 0, devant: 0 });
  });
});
