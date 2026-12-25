import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { OBJETS_DEPLACABLES, type ObjetId } from '@foliii/content';
import { casesDe, dispositionDepart } from '@foliii/game-core';
import {
  CONSTRUCTIONS,
  GRANDS_OBJETS,
  REGLAGES,
  cadrerEmprise,
  empriseConstruction,
  estConstruction,
  estGrandObjet,
  modelesAPrecharger,
  ombreConstruction,
  type ConstructionMeshyId,
} from './constructionsScene';
import { constructionsAchetables } from './marcheScene';
import { casesOccupees, empriseObjet, surCaseOccupee } from './placementScene';

/**
 * Dimensions (x, y, z) des modèles allégés de apps/web/public/modeles (mesurées après
 * `tools/meshy/lisser.mjs` + gltf-transform, section « Constructions repensées à la taille des cochons d'Inde » de tools/meshy/LISEZMOI.md).
 */
const DIMS: Record<ConstructionMeshyId, [number, number, number]> = {
  cachetteMaison: [1.901, 1.589, 1.876],
  cachetteFoin: [1.893, 1.517, 1.781],
  jouets: [1.883, 1.864, 1.743],
  tunnel: [1.903, 1.167, 1.156],
  solDoux: [1.903, 0.698, 1.903],
  aireJeu: [1.894, 0.818, 1.902],
};

/** Les constructions qui ont un modèle Meshy (les grands objets sont des formes en code). */
const MESHY = Object.keys(DIMS) as ConstructionMeshyId[];

const EPS = 1e-9;

describe('constructions de J6 dans la scène', () => {
  it('chaque construction est un objet déplaçable acheté, avec son modèle allégé', () => {
    for (const id of CONSTRUCTIONS) {
      const o = OBJETS_DEPLACABLES.find((x) => x.id === id);
      expect(o?.achat).toBe(id);
      expect(estConstruction(id)).toBe(true);
    }
    expect(estConstruction('mangeoire')).toBe(false);
    expect(estConstruction('foin')).toBe(false);
  });

  it('les fichiers des modèles existent et restent légers (moins de 300 Ko)', async () => {
    const { MODELES } = await import('./Modele');
    for (const id of MESHY) {
      const url = MODELES[REGLAGES[id].modele];
      const chemin = fileURLToPath(new URL(`../../public${url}`, import.meta.url));
      expect(existsSync(chemin), chemin).toBe(true);
      expect(statSync(chemin).size).toBeLessThan(300 * 1024);
    }
  });

  it('emprises en cases : 1×1 (jouets), 2×1 (tunnel), 2×2, grands objets 3×3 et 3×2', () => {
    expect(empriseConstruction('jouets')).toEqual({ largeur: 1, profondeur: 1 });
    expect(empriseConstruction('cachetteMaison')).toEqual({ largeur: 2, profondeur: 2 });
    expect(empriseConstruction('cachetteFoin')).toEqual({ largeur: 2, profondeur: 2 });
    expect(empriseConstruction('tunnel')).toEqual({ largeur: 2, profondeur: 1 });
    expect(empriseConstruction('solDoux')).toEqual({ largeur: 2, profondeur: 2 });
    expect(empriseConstruction('aireJeu')).toEqual({ largeur: 2, profondeur: 2 });
    expect(empriseConstruction('fontaine')).toEqual({ largeur: 3, profondeur: 3 });
    expect(empriseConstruction('grandeRoue')).toEqual({ largeur: 3, profondeur: 2 });
    expect(empriseConstruction('serre')).toEqual({ largeur: 2, profondeur: 2 });
  });

  it('chaque modèle tient dans son emprise moins la marge, sous sa hauteur maximale', () => {
    for (const id of MESHY) {
      const r = REGLAGES[id];
      const { largeur, profondeur } = empriseConstruction(id);
      const [dx, dy, dz] = DIMS[id];
      const [sx, sy, sz] = cadrerEmprise(DIMS[id], largeur, profondeur, r);
      expect(dx * sx).toBeLessThanOrEqual(largeur - 2 * r.marge + EPS);
      expect(dz * sz).toBeLessThanOrEqual(profondeur - 2 * r.marge + EPS);
      expect(dy * sy).toBeLessThanOrEqual(r.hauteurMax + EPS);
      // Il remplit vraiment son emprise : un côté au moins touche la marge.
      expect(
        Math.max(dx * sx - (largeur - 2 * r.marge), dz * sz - (profondeur - 2 * r.marge)),
      ).toBeCloseTo(0, 9);
    }
  });

  it('sans étirement, le modèle garde ses proportions en x et z', () => {
    const [sx, , sz] = cadrerEmprise([2, 1, 1], 3, 3, { marge: 0, hauteurMax: 9, etirementMax: 1 });
    expect(sx).toBeCloseTo(1.5);
    expect(sz).toBeCloseTo(1.5);
  });

  it('le tunnel s’allonge jusqu’au bout de ses 2 cases (étirement borné)', () => {
    const r = REGLAGES.tunnel;
    const [sx, sy, sz] = cadrerEmprise(DIMS.tunnel, 2, 1, r);
    expect(DIMS.tunnel[0] * sx).toBeCloseTo(2 - 2 * r.marge, 6);
    expect(sx / sz).toBeLessThanOrEqual(r.etirementMax + EPS);
    expect(sy).toBeLessThanOrEqual(sz + EPS);
  });

  it('un modèle trop haut est tassé en hauteur (pas plus haut que sa limite)', () => {
    const r = REGLAGES.jouets;
    const haut: [number, number, number] = [1, 4, 1];
    const [, sy, sz] = cadrerEmprise(haut, 1, 1, r);
    expect(haut[1] * sy).toBeCloseTo(r.hauteurMax, 9);
    expect(sy).toBeLessThan(sz);
  });

  it('emprise nulle ou dimension nulle : pas de NaN', () => {
    const e = cadrerEmprise([0, 0, 0], 0, 0, { marge: 0.06, hauteurMax: 1, etirementMax: 1 });
    for (const v of e) expect(Number.isFinite(v)).toBe(true);
  });

  it('l’ombre douce reste dans l’emprise', () => {
    for (const id of CONSTRUCTIONS) {
      const [l, p] = ombreConstruction(id);
      const e = empriseConstruction(id);
      expect(l).toBeLessThanOrEqual(e.largeur);
      expect(p).toBeLessThanOrEqual(e.profondeur);
    }
  });

  it('les cases d’une construction posée sont des obstacles pour les cochons d’Inde', () => {
    const disposition = {
      ...dispositionDepart(),
      aireJeu: { i: 0, j: 4, rotation: 0 as const },
      tunnel: { i: 4, j: 5, rotation: 1 as const },
    };
    const prises = casesOccupees({ disposition, presents: ['aireJeu', 'tunnel'] });
    // 2 × 2 pour l'aire de jeu, 2 cases (tournées : selon j) pour le tunnel.
    expect(prises.size).toBe(4 + 2);
    for (const c of casesDe('aireJeu', disposition.aireJeu, 0))
      expect(prises.has(`${c.i},${c.j}`)).toBe(true);
    expect(prises.has('4,5')).toBe(true);
    expect(prises.has('4,6')).toBe(true);
    // Au centre de l'emprise : bloqué ; loin : libre.
    const e = empriseObjet('aireJeu', disposition.aireJeu);
    expect(surCaseOccupee(prises, e.x, e.z, 0.3)).toBe(true);
    expect(surCaseOccupee(prises, e.x + 3, e.z - 3, 0.3)).toBe(false);
  });

  it('précharge seulement les constructions présentes ou achetables', () => {
    expect(modelesAPrecharger([])).toEqual([]);
    expect(modelesAPrecharger(['foin', 'mangeoire'])).toEqual([]);
    expect(modelesAPrecharger(['aireJeu'], ['tunnel', 'mangeoire'])).toEqual(['tunnel', 'aireJeu']);
  });

  it('les grands objets sont en code : rien à télécharger', () => {
    expect(CONSTRUCTIONS.filter(estGrandObjet)).toEqual([...GRANDS_OBJETS]);
    expect([...MESHY, ...GRANDS_OBJETS].sort()).toEqual([...CONSTRUCTIONS].sort());
    expect(modelesAPrecharger([...GRANDS_OBJETS])).toEqual([]);
  });

  it('achetables : niveau atteint, pas encore achetées, constructions seulement', () => {
    const etat = (id: string, e: string) => ({ achat: { id }, etat: { etat: e } });
    const liste = constructionsAchetables([
      etat('cachetteMaison', 'disponible'),
      etat('cachetteFoin', 'pasAssez'),
      etat('tunnel', 'niveau'),
      etat('jouets', 'achete'),
      etat('aireJeu', 'pasDePlace'),
      etat('mangeoire', 'disponible'),
    ] as Parameters<typeof constructionsAchetables>[0]);
    expect(liste).toEqual<ObjetId[]>(['cachetteMaison', 'cachetteFoin', 'aireJeu']);
  });
});
