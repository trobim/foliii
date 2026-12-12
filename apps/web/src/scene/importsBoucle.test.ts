import { describe, expect, it, vi } from 'vitest';

/**
 * Régression (12 décembre 2026) : une boucle d'imports (Prairie → NidDouillet → CochonPromeneur →
 * Prairie) laissait HAUT_COCHON indéfini au chargement de NidDouillet. La zone d'appui du nid
 * valait NaN, ce qui faussait le tri des appuis : toucher un cochon d'Inde tombait sur le sol.
 */
describe('ordre de chargement de la scène', () => {
  it('la zone d’appui du nid est un nombre, quel que soit le module chargé en premier', async () => {
    for (const premier of [
      './Prairie',
      './NidDouillet',
      './CochonPromeneur',
      './Marche',
      './Villageois',
      './Achats3D',
    ]) {
      vi.resetModules();
      await import(premier);
      const { ZONE_NID } = await import('./NidDouillet');
      expect(Number.isFinite(ZONE_NID.hauteur), premier).toBe(true);
      expect(Number.isFinite(ZONE_NID.rayon), premier).toBe(true);
      // J3 : les zones d'appui du marché aussi (Villageois et Achats3D importent CochonPromeneur).
      const { ZONE_VILLAGEOIS } = await import('./Villageois');
      const { HAUT_ZONE_EMPLACEMENT } = await import('./Achats3D');
      expect(Number.isFinite(ZONE_VILLAGEOIS.hauteur), premier).toBe(true);
      expect(Number.isFinite(HAUT_ZONE_EMPLACEMENT), premier).toBe(true);
    }
  });
});
