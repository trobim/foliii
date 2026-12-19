import { describe, expect, it } from 'vitest';
import { OBJETS_DEPLACABLES, PLANTES } from '@foliii/content';
import { creerFerme, deplacerObjet, objetsPresents } from '@foliii/game-core';
import { champignonsDe, decalageTourne, dessinsPlantes, planteSoulevee } from './plantesScene';
import { lieuxDeJeu } from './jeuxScene';
import {
  casesOccupees,
  centreCase,
  placementDepart,
  type PlacementEnScene,
} from './placementScene';

const enScene = (f = creerFerme(0)): PlacementEnScene => ({
  disposition: f.disposition,
  presents: objetsPresents(f),
});

describe('petites plantes dans la scène', () => {
  it('toutes les plantes de départ sont dessinées, chacune dans sa case', () => {
    const d = dessinsPlantes(placementDepart(), 8);
    expect(d.map((p) => p.id)).toEqual([...PLANTES]);
    for (const p of d) {
      const [cx, cz] = centreCase(placementDepart().disposition[p.id], 8);
      expect(Math.abs(p.x - cx)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(p.z - cz)).toBeLessThanOrEqual(0.5);
    }
  });

  it('au même endroit qu’avant : la fleur de droite en (3,15 ; 2,05)', () => {
    const fleur = dessinsPlantes(placementDepart(), 8).find((p) => p.id === 'fleur1')!;
    expect(fleur.x).toBeCloseTo(3.15);
    expect(fleur.z).toBeCloseTo(2.05);
  });

  it('une plante déplacée est dessinée à sa nouvelle case ; la soulevée est à part', () => {
    const r = deplacerObjet(creerFerme(0), 'buisson1', { i: 6, j: 5 }, 1);
    expect(r.ok).toBe(true);
    const p = dessinsPlantes(enScene(r.ferme), 8).find((x) => x.id === 'buisson1')!;
    const [cx, cz] = centreCase({ i: 6, j: 5 }, 8);
    expect(Math.hypot(p.x - cx, p.z - cz)).toBeLessThanOrEqual(0.5 * Math.SQRT2);
    expect(dessinsPlantes(enScene(r.ferme), 8, 'buisson1').map((x) => x.id)).not.toContain(
      'buisson1',
    );
    const dep = {
      objet: 'buisson1' as const,
      rotation: 0 as const,
      coin: null,
      valide: true,
      possibles: [],
    };
    expect(planteSoulevee(dep)).toBe('buisson1');
    expect(planteSoulevee({ ...dep, objet: 'foin' })).toBeNull();
    expect(planteSoulevee(null)).toBeNull();
  });

  it('le décalage tourne avec la plante (quart de tour : (x, z) → (−z, x) vu de dessus)', () => {
    const [x, z] = decalageTourne({ x: 0.3, z: 0.1 }, -Math.PI / 2);
    expect(x).toBeCloseTo(-0.1);
    expect(z).toBeCloseTo(0.3);
  });

  it('une famille de champignons : 3 pour une graine paire, 2 pour une impaire, toujours pareils', () => {
    const centre = { x: 1, z: 2, angle: 0 };
    expect(champignonsDe({ ...centre, graine: 0 })).toHaveLength(3);
    expect(champignonsDe({ ...centre, graine: 1 })).toHaveLength(2);
    expect(champignonsDe({ ...centre, graine: 4 })).toEqual(
      champignonsDe({ ...centre, graine: 4 }),
    );
    for (const c of champignonsDe({ ...centre, graine: 0 })) {
      expect(Math.hypot(c.x - 1, c.z - 2)).toBeLessThan(0.25);
    }
  });

  it('chaque plante du contenu a un genre connu', () => {
    for (const o of OBJETS_DEPLACABLES.filter((x) => x.plante)) {
      expect(['fleur', 'buisson', 'champignons']).toContain(o.plante!.genre);
    }
  });

  it('une fleur devant le bec du biberon ne lui prend pas son entrée', () => {
    const r = deplacerObjet(creerFerme(0), 'fleur1', { i: 5, j: 1 }, 0);
    expect(r.ok).toBe(true);
    const p = enScene(r.ferme);
    const lieux = lieuxDeJeu(p, casesOccupees(p, 8, true), 8);
    const avant = lieuxDeJeu(placementDepart(), casesOccupees(placementDepart(), 8, true), 8);
    expect(lieux.map((l) => l.objet)).toEqual(avant.map((l) => l.objet));
  });
});
