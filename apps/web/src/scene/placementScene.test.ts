import { describe, expect, it } from 'vitest';
import { CASES_INTERDITES, GRILLE, OBJETS_DEPLACABLES } from '@foliii/content';
import { creerFerme, dispositionDepart, objetsPresents } from '@foliii/game-core';
import {
  REMPLACE_PAR,
  caseSousPoint,
  casesObjet,
  casesOccupees,
  centreCase,
  centreObjet,
  panneauSur,
  placementDepart,
  poseObjet,
  surCaseOccupee,
} from './placementScene';
import { ANNEXE, OBSTACLES, RECT_CABANE, versLaDroite } from './marchePlan';
import { marcheEnScene } from './marcheScene';
import { CHEMIN, CLOTURE, TAILLE } from './plan';

describe('centreObjet', () => {
  it('met un objet d’une case au centre de sa case (x = i − 3,5, z = j − 3,5)', () => {
    expect(centreObjet('foin', { i: 0, j: 0 })).toEqual([-3.5, -3.5]);
    expect(centreObjet('foin', { i: 6, j: 1 })).toEqual([2.5, -2.5]);
    expect(centreObjet('abreuvoir', { i: 7, j: 7 })).toEqual([3.5, 3.5]);
  });

  it('met la mangeoire (2 × 1 selon x) au milieu de ses deux cases', () => {
    expect(centreObjet('mangeoire', { i: 5, j: 1 })).toEqual([2, -2.5]);
    const [a, b] = casesObjet('mangeoire', { i: 5, j: 1 });
    expect([a, b]).toEqual([
      { i: 5, j: 1 },
      { i: 6, j: 1 },
    ]);
  });
});

describe('caseSousPoint', () => {
  it('rend la case sous le point du sol', () => {
    expect(caseSousPoint(-3.5, -3.5)).toEqual({ i: 0, j: 0 });
    expect(caseSousPoint(2.5, -2.5)).toEqual({ i: 6, j: 1 });
    expect(caseSousPoint(-4, -4)).toEqual({ i: 0, j: 0 });
    expect(caseSousPoint(3.99, 3.99)).toEqual({ i: 7, j: 7 });
    expect(caseSousPoint(0, 0)).toEqual({ i: 4, j: 4 });
  });

  it('rend null hors de l’île (ou pour un point faux)', () => {
    expect(caseSousPoint(4, 0)).toBeNull();
    expect(caseSousPoint(0, -4.01)).toBeNull();
    expect(caseSousPoint(Number.NaN, 0)).toBeNull();
    expect(caseSousPoint(0, Infinity)).toBeNull();
  });

  it('retrouve chaque case depuis son centre', () => {
    for (let i = 0; i < GRILLE.colonnes; i++) {
      for (let j = 0; j < GRILLE.rangees; j++) {
        const [x, z] = centreCase({ i, j });
        expect(caseSousPoint(x, z)).toEqual({ i, j });
      }
    }
  });
});

describe('placement de départ', () => {
  it('suit les cases de départ et la ferme neuve', () => {
    const ferme = creerFerme(0);
    const p = placementDepart();
    expect(p.disposition).toEqual(dispositionDepart());
    expect(p.presents).toEqual(objetsPresents(ferme));
    expect(p.presents).toEqual(['foin', 'gamelle', 'biberon']);
    expect(marcheEnScene(ferme).placement).toEqual(p);
  });

  it('remplace le foin et la gamelle par la mangeoire, le biberon par l’abreuvoir', () => {
    expect(placementDepart({ mangeoire: 'achete', abreuvoir: 'niveau' }).presents).toEqual([
      'biberon',
      'mangeoire',
    ]);
    expect(placementDepart({ mangeoire: 'achete', abreuvoir: 'achete' }).presents).toEqual([
      'mangeoire',
      'abreuvoir',
    ]);
    expect(REMPLACE_PAR).toEqual({ mangeoire: 'foin', abreuvoir: 'biberon' });
  });

  it('ne pose rien en double : aucune case prise par deux objets', () => {
    for (const p of [
      placementDepart(),
      placementDepart({ mangeoire: 'achete', abreuvoir: 'achete' }),
    ]) {
      const n = p.presents.flatMap((id) => casesObjet(id, p.disposition[id])).length;
      expect(casesOccupees(p).size).toBe(n);
    }
  });
});

describe('cases où l’on peut poser un objet', () => {
  /** Rectangles (x de, x à, z de, z à) qui se recouvrent vraiment (bord contre bord : non). */
  const recouvre = (
    a: readonly [number, number, number, number],
    b: readonly [number, number, number, number],
  ) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
  const interdite = (i: number, j: number) => CASES_INTERDITES.some(([a, b]) => a === i && b === j);
  const libres: Array<[number, number]> = [];
  for (let i = 0; i < GRILLE.colonnes; i++) {
    for (let j = 0; j < GRILLE.rangees; j++) if (!interdite(i, j)) libres.push([i, j]);
  }

  it('aucune case libre ne touche la cabane, son annexe, le nid, le cactus ou le chemin', () => {
    const annexe = [
      ANNEXE.x - ANNEXE.dx,
      ANNEXE.x + ANNEXE.dx,
      ANNEXE.z - ANNEXE.dz,
      ANNEXE.z + ANNEXE.dz,
    ] as const;
    for (const [i, j] of libres) {
      const c = [i - 4, i - 3, j - 4, j - 3] as const;
      expect(recouvre(c, RECT_CABANE), `${i},${j}`).toBe(false);
      expect(recouvre(c, annexe), `${i},${j}`).toBe(false);
      for (const [cx, cz, r] of OBSTACLES) {
        const px = Math.min(Math.max(cx, c[0]), c[1]);
        const pz = Math.min(Math.max(cz, c[2]), c[3]);
        expect(Math.hypot(px - cx, pz - cz), `${i},${j}`).toBeGreaterThanOrEqual(r - 1e-9);
      }
      expect(CHEMIN.some(([a, b]) => a === i && b === j)).toBe(false);
      // Dans la clôture.
      expect(Math.max(Math.abs(c[0]), Math.abs(c[1]))).toBeLessThanOrEqual(TAILLE / 2);
    }
  });

  it('le panneau d’achat posé sur une case libre ne sort pas de la clôture', () => {
    for (const [i, j] of libres) {
      const [x, z] = centreCase({ i, j });
      const [px, pz] = panneauSur(x, z);
      expect(Math.abs(px) + 0.25, `${i},${j}`).toBeLessThan(CLOTURE.bord);
      expect(Math.abs(pz) + 0.25, `${i},${j}`).toBeLessThan(CLOTURE.bord);
      // Il reste sur la case de l'objet (ou à peine au-delà).
      expect(Math.abs(px - x)).toBeLessThan(0.5);
      expect(Math.abs(pz - z)).toBeLessThan(0.5);
    }
  });

  it('le coin repas de départ reste bien visible, loin du bord de l’écran', () => {
    const bordIle = versLaDroite([TAILLE / 2, -TAILLE / 2]);
    const p = placementDepart({ mangeoire: 'achete', abreuvoir: 'achete' });
    for (const o of [...placementDepart().presents, ...p.presents]) {
      const [x, z] = centreObjet(o, p.disposition[o]);
      expect(versLaDroite([x, z]) + 0.6).toBeLessThan(bordIle * 0.8);
    }
  });

  it('les cases de départ ne sont jamais interdites', () => {
    for (const o of OBJETS_DEPLACABLES) {
      for (const c of casesObjet(o.id, o.caseDepart)) expect(interdite(c.i, c.j)).toBe(false);
    }
  });
});

describe('obstacles des promenades', () => {
  const prises = casesOccupees(placementDepart());

  it('le centre d’une case prise est un obstacle, une case vide non', () => {
    const [fx, fz] = centreObjet('foin', { i: 6, j: 1 });
    expect(surCaseOccupee(prises, fx, fz)).toBe(true);
    expect(surCaseOccupee(prises, 0.5, 2.5)).toBe(false);
  });

  it('la marge écarte le cochon d’Inde du bord de l’objet', () => {
    // Foin en (6, 1) : x de 2 à 3, z de −3 à −2. Juste devant (z = −1,7) : bord à 0,3.
    expect(surCaseOccupee(prises, 2.5, -1.7)).toBe(false);
    expect(surCaseOccupee(prises, 2.5, -1.7, 0.4)).toBe(true);
    expect(surCaseOccupee(new Set(), 2.5, -2.5, 0.4)).toBe(false);
  });
});

describe('poseObjet', () => {
  const p = placementDepart();

  it('pose l’objet à sa case quand rien ne bouge', () => {
    expect(poseObjet('foin', p, null)).toEqual({ x: 2.5, z: -2.5, leve: false });
  });

  it('montre l’objet déplacé, soulevé, à la case visée ; les autres ne bougent pas', () => {
    const d = { objet: 'foin' as const, coin: { i: 5, j: 5 }, valide: true, possibles: [] };
    expect(poseObjet('foin', p, d)).toEqual({ x: 1.5, z: 1.5, leve: true });
    expect(poseObjet('gamelle', p, d)).toEqual({ x: 1.5, z: -1.5, leve: false });
  });

  it('garde l’objet levé à sa place quand le doigt sort de l’île', () => {
    const d = { objet: 'biberon' as const, coin: null, valide: false, possibles: [] };
    expect(poseObjet('biberon', p, d)).toEqual({ x: 1.5, z: -3.5, leve: true });
  });
});
