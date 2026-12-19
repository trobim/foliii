import { describe, expect, it } from 'vitest';
import { COTES_FERME, type CoteFerme } from '@foliii/content';
import { bandesDesCotes, formeDe, rectDeCases } from './formeScene';
import { COULOIR_RUISSEAU, RUISSEAU, dansCouloirRuisseau, jardinDe } from './jardinPlan';
import { planDe } from './plan';
import {
  DEGAGE_BROUETTE,
  DEGAGE_PANNEAU,
  dansRect,
  panneauTerrain,
  rectTerrain,
  terrainVivant,
} from './terrainsPlan';

const TAILLES = [8, 10, 12, 14] as const;

/** Distance au bord extérieur de la bande du côté `cote`. */
function depuisBord(cote: CoteFerme, r: ReturnType<typeof rectDeCases>, x: number, z: number) {
  switch (cote) {
    case 'gauche':
      return x - r.xMin;
    case 'droite':
      return r.xMax - x;
    case 'arriere':
      return z - r.zMin;
    case 'avant':
      return r.zMax - z;
  }
}

describe('Jardin des copains acheté (rendu C)', () => {
  it.each(COTES_FERME)('jardin %s : tout le décor reste dans sa bande', (cote) => {
    for (const t of TAILLES) {
      const bande = formeDe(t, bandesDesCotes([cote])).bandesAchetees[0]!;
      expect(bande.genre).toBe('copains');
      const j = jardinDe(bande);
      const r = rectDeCases(bande);
      const tout = [...j.ruisseau.map(([x, z]) => ({ x, z })), j.pont, ...j.pierres, ...j.fleurs];
      for (const p of tout) expect(dansRect(r, p.x, p.z)).toBe(true);
      for (const b of [...j.buissons, ...j.feuilles]) expect(dansRect(r, b.x, b.z)).toBe(true);
    }
  });

  it.each(COTES_FERME)(
    'jardin %s : le ruisseau longe le bord extérieur, le pont l’enjambe',
    (cote) => {
      const bande = formeDe(10, bandesDesCotes([cote])).bandesAchetees[0]!;
      const j = jardinDe(bande);
      const r = rectDeCases(bande);
      expect(j.ruisseau.length).toBeGreaterThan(10);
      for (const [x, z] of j.ruisseau) {
        const d = depuisBord(cote, r, x, z);
        // Dans la première rangée de cases (le 2e nid se pose au milieu de la bande).
        expect(d - RUISSEAU.largeur / 2).toBeGreaterThan(0.2);
        expect(d + RUISSEAU.largeur / 2).toBeLessThan(1);
        expect(dansCouloirRuisseau([bande], x, z)).toBe(true);
      }
      expect(depuisBord(cote, r, j.pont.x, j.pont.z)).toBeLessThan(1);
      // Les pas japonais vont du pied du pont (hors de l'eau) vers l'intérieur de la ferme.
      const d = j.pierres.map((p) => depuisBord(cote, r, p.x, p.z));
      expect(Math.min(...d)).toBeGreaterThan(
        RUISSEAU.milieu + RUISSEAU.ondulation + RUISSEAU.largeur / 2,
      );
      expect(Math.max(...d)).toBeGreaterThan(3);
    },
  );

  it('le couloir du ruisseau ne touche ni le reste de la ferme ni une autre bande', () => {
    const f = formeDe(10, bandesDesCotes(['gauche']));
    const bande = f.bandesAchetees[0]!;
    const r = rectDeCases(bande);
    expect(dansCouloirRuisseau([bande], r.xMin + COULOIR_RUISSEAU + 0.1, r.zMin + 2)).toBe(false);
    expect(dansCouloirRuisseau([bande], r.xMax + 1, r.zMin + 2)).toBe(false);
    expect(dansCouloirRuisseau([], r.xMin + 0.5, r.zMin + 2)).toBe(false);
  });
});

describe('terrain à vendre vivant (friche à défricher, rendu B)', () => {
  it.each(COTES_FERME)('terrain %s : friche dedans, panneau et brouette dégagés', (cote) => {
    for (const t of TAILLES) {
      const p = planDe(t);
      const r = rectTerrain(cote, p.ile);
      const panneau = panneauTerrain(cote, r, { x: 0, z: 0 });
      const v = terrainVivant(cote, r, panneau);
      const cases = (r.xMax - r.xMin) * (r.zMax - r.zMin);
      // Des taches d'herbe, mais pas partout (on voit la terre), et peu d'objets : c'est léger.
      expect(v.plaques.length).toBeGreaterThan(cases * 0.6);
      expect(v.plaques.length).toBeLessThan(cases * 3.5);
      expect(v.buissons.length).toBeGreaterThan(0);
      expect(v.cailloux.length).toBeGreaterThan(0);
      expect(v.pousses.length).toBeGreaterThan(0);
      expect(v.souches.length).toBeGreaterThan(0);
      const objets = v.buissons.length + v.cailloux.length + v.pousses.length;
      expect(objets).toBeLessThan(cases);
      for (const pl of v.plaques) {
        // Une plaque ne déborde jamais de la bande.
        const demi = pl.taille;
        expect(dansRect(r, pl.x - demi, pl.z - demi) && dansRect(r, pl.x + demi, pl.z + demi)).toBe(
          true,
        );
      }
      for (const b of [...v.buissons, ...v.cailloux, ...v.pousses, ...v.souches]) {
        expect(dansRect(r, b.x, b.z)).toBe(true);
        expect(Math.hypot(b.x - panneau[0], b.z - panneau[1])).toBeGreaterThan(DEGAGE_PANNEAU);
        expect(Math.hypot(b.x - v.brouette.x, b.z - v.brouette.z)).toBeGreaterThan(DEGAGE_BROUETTE);
      }
      expect(dansRect(r, v.brouette.x, v.brouette.z)).toBe(true);
      expect(v.papillons.length).toBeGreaterThan(0);
    }
  });

  it('toujours le même terrain (hasard fixe)', () => {
    const r = rectTerrain('gauche', planDe(8).ile);
    const panneau = panneauTerrain('gauche', r, { x: 0, z: 0 });
    expect(terrainVivant('gauche', r, panneau)).toEqual(terrainVivant('gauche', r, panneau));
  });
});
