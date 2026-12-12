import { describe, expect, it } from 'vitest';
import {
  ACCES_FIXES_PAR_TAILLE,
  CASES_INTERDITES,
  CASES_INTERDITES_PAR_TAILLE,
  DECOR_PAR_TAILLE,
  GRILLE,
  OBJETS_DEPLACABLES,
  TAILLES_FERME,
  bornesGrille,
} from '@foliii/content';
import {
  casesAcces,
  casesPossibles,
  creerFerme,
  dispositionDepart,
  objetsPresents,
} from '@foliii/game-core';
import {
  REMPLACE_PAR,
  angleRotation,
  caseSousPoint,
  caseSousPointLibre,
  casesDuDecor,
  casesObjet,
  casesOccupees,
  centreCase,
  centreObjet,
  empriseObjet,
  panneauSur,
  placementDepart,
  poseObjet,
  surCaseOccupee,
  type Rotation,
} from './placementScene';
import { versLaDroite } from './marchePlan';
import { marcheEnScene } from './marcheScene';
import { BOITE, CACTUS, NID, PLACES_NID, planDe, placesNid } from './plan';

/** Ferme de départ (8 × 8) : CASES_INTERDITES et ACCES_FIXES sont écrits pour elle. */
const TAILLE = 8;
const { rectCabane: RECT_CABANE, cloture: CLOTURE } = planDe(TAILLE);
const CHEMIN = planDe(TAILLE).chemin;

describe('centreObjet', () => {
  it('met un objet d’une case au centre de sa case (x = i − 3,5, z = j − 3,5)', () => {
    expect(centreObjet('foin', { i: 0, j: 0, rotation: 0 })).toEqual([-3.5, -3.5]);
    expect(centreObjet('foin', { i: 6, j: 2, rotation: 0 })).toEqual([2.5, -1.5]);
    expect(centreObjet('abreuvoir', { i: 7, j: 7, rotation: 0 })).toEqual([3.5, 3.5]);
  });

  it('un objet d’une case ne bouge pas quand il tourne', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      expect(centreObjet('abreuvoir', { i: 5, j: 0, rotation })).toEqual([1.5, -3.5]);
    }
  });

  it('met la mangeoire (2 × 1 selon x) au milieu de ses deux cases', () => {
    expect(centreObjet('mangeoire', { i: 5, j: 2, rotation: 0 })).toEqual([2, -1.5]);
    expect(casesObjet('mangeoire', { i: 5, j: 2, rotation: 0 })).toEqual([
      { i: 5, j: 2 },
      { i: 6, j: 2 },
    ]);
    expect(empriseObjet('mangeoire', { i: 5, j: 2, rotation: 2 })).toEqual({
      x: 2,
      z: -1.5,
      dx: 1,
      dz: 0.5,
    });
  });

  it('la mangeoire tournée d’un quart de tour est longue selon z (j), centrée sur ses 2 cases', () => {
    for (const rotation of [1, 3] as const) {
      const pose = { i: 5, j: 3, rotation };
      expect(casesObjet('mangeoire', pose)).toEqual([
        { i: 5, j: 3 },
        { i: 5, j: 4 },
      ]);
      expect(centreObjet('mangeoire', pose)).toEqual([1.5, 0]);
      expect(empriseObjet('mangeoire', pose)).toEqual({ x: 1.5, z: 0, dx: 0.5, dz: 1 });
    }
  });

  it('tourne de −rotation × π/2 autour de y (quart de tour horaire vu de dessus)', () => {
    expect(angleRotation(0)).toBe(0);
    expect(angleRotation(1)).toBeCloseTo(-Math.PI / 2);
    expect(angleRotation(2)).toBeCloseTo(-Math.PI);
    expect(angleRotation(3)).toBeCloseTo((-3 * Math.PI) / 2);
    // Le côté « avant » (+z, le bol de l'abreuvoir) tourné par Three.js arrive bien sur la case
    // d'accès de game-core : rotation.y = θ envoie (0, 0, 1) sur (sin θ, 0, cos θ).
    for (const rotation of [0, 1, 2, 3] as const) {
      const angle = angleRotation(rotation);
      const [acces] = casesAcces('abreuvoir', { i: 4, j: 4 }, rotation);
      const attendu = [Math.round(Math.sin(angle)) + 0, Math.round(Math.cos(angle)) + 0];
      expect([acces!.i - 4, acces!.j - 4], `rotation ${rotation}`).toEqual(attendu);
    }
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
    // Le nid, Piquou et la boîte aux lettres sont toujours là (12 décembre 2026 : tout se déplace).
    expect(p.presents).toEqual(['foin', 'gamelle', 'biberon', 'nid', 'piquou', 'boite']);
    expect(marcheEnScene(ferme).placement).toEqual(p);
  });

  it('remplace le foin et la gamelle par la mangeoire, le biberon par l’abreuvoir', () => {
    expect(placementDepart({ mangeoire: 'achete', abreuvoir: 'niveau' }).presents).toEqual([
      'biberon',
      'mangeoire',
      'nid',
      'piquou',
      'boite',
    ]);
    expect(placementDepart({ mangeoire: 'achete', abreuvoir: 'achete' }).presents).toEqual([
      'mangeoire',
      'abreuvoir',
      'nid',
      'piquou',
      'boite',
    ]);
    expect(REMPLACE_PAR).toEqual({ mangeoire: 'foin', abreuvoir: 'biberon' });
  });

  it('les poses de départ portent leur rotation (0)', () => {
    for (const id of placementDepart().presents) {
      expect(placementDepart().disposition[id].rotation).toBe(0);
    }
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

  it('ferme de départ : aucune case libre ne touche la cabane ou le chemin', () => {
    // Le nid, Piquou et la boîte aux lettres ne sont plus des obstacles fixes : ce sont des objets
    // déplaçables, leurs cases sont prises par leur pose (`casesOccupees`).
    for (const [i, j] of libres) {
      const c = [i - 4, i - 3, j - 4, j - 3] as const;
      expect(recouvre(c, RECT_CABANE), `${i},${j}`).toBe(false);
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
      const pose = { ...o.caseDepart, rotation: o.rotationDepart };
      for (const c of casesObjet(o.id, pose)) expect(interdite(c.i, c.j)).toBe(false);
    }
  });
});

describe('obstacles des promenades', () => {
  const prises = casesOccupees(placementDepart());

  it('le centre d’une case prise est un obstacle, une case vide non', () => {
    const [fx, fz] = centreObjet('foin', { i: 6, j: 2, rotation: 0 });
    expect(surCaseOccupee(prises, fx, fz)).toBe(true);
    expect(surCaseOccupee(prises, 0.5, 2.5)).toBe(false);
  });

  it('la marge écarte le cochon d’Inde du bord de l’objet', () => {
    // Foin en (6, 2) : x de 2 à 3, z de −2 à −1. Juste devant (z = −0,7) : bord à 0,3.
    expect(surCaseOccupee(prises, 2.5, -0.7)).toBe(false);
    expect(surCaseOccupee(prises, 2.5, -0.7, 0.4)).toBe(true);
    expect(surCaseOccupee(new Set(), 2.5, -1.5, 0.4)).toBe(false);
  });

  it('la mangeoire tournée bouche les cases de son emprise tournée', () => {
    const p = placementDepart({ mangeoire: 'achete', abreuvoir: 'achete' });
    const tournee = {
      ...p,
      disposition: { ...p.disposition, mangeoire: { i: 6, j: 3, rotation: 1 as const } },
    };
    const cases = casesOccupees(tournee);
    expect(cases.has('6,3')).toBe(true);
    expect(cases.has('6,4')).toBe(true);
    expect(cases.has('7,3')).toBe(false);
    expect(surCaseOccupee(cases, 2.5, 0.5)).toBe(true);
    expect(surCaseOccupee(cases, 3.5, -0.5)).toBe(false);
  });
});

describe('poseObjet', () => {
  const p = placementDepart();

  it('pose l’objet à sa case quand rien ne bouge', () => {
    expect(poseObjet('foin', p, null)).toEqual({ x: 2.5, z: -1.5, angle: 0, leve: false });
  });

  it('montre l’objet déplacé, soulevé, à la case visée ; les autres ne bougent pas', () => {
    const d = {
      objet: 'foin' as const,
      rotation: 0 as const,
      coin: { i: 5, j: 5 },
      valide: true,
      possibles: [],
    };
    expect(poseObjet('foin', p, d)).toEqual({ x: 1.5, z: 1.5, angle: 0, leve: true });
    expect(poseObjet('gamelle', p, d)).toEqual({ x: 1.5, z: -1.5, angle: 0, leve: false });
  });

  it('garde l’objet levé à sa place quand le doigt sort de l’île', () => {
    const d = {
      objet: 'biberon' as const,
      rotation: 0 as const,
      coin: null,
      valide: false,
      possibles: [],
    };
    expect(poseObjet('biberon', p, d)).toEqual({ x: 1.5, z: -3.5, angle: 0, leve: true });
  });

  it('montre la mangeoire tournée pendant le déplacement, autour du centre de son emprise', () => {
    const ferme = { ...creerFerme(0), achats: ['mangeoire' as const] };
    const pm = placementDepart({ mangeoire: 'achete', abreuvoir: 'niveau' });
    const possibles = casesPossibles(ferme, 'mangeoire', 1);
    expect(possibles.length).toBeGreaterThan(0);
    const coin = possibles[0]!;
    const d = { objet: 'mangeoire' as const, rotation: 1 as const, coin, valide: true, possibles };
    const vu = poseObjet('mangeoire', pm, d);
    expect([vu.x, vu.z]).toEqual([coin.i + 0.5 - 4, coin.j + 1 - 4]);
    expect(vu.angle).toBeCloseTo(-Math.PI / 2);
    expect(vu.leve).toBe(true);
    // Posée (rien ne bouge) : rotation 0, longue selon x.
    expect(poseObjet('mangeoire', pm, null)).toEqual({ x: 2, z: -1.5, angle: 0, leve: false });
  });
});

describe('le nid, Piquou et la boîte aux lettres se déplacent (tout se déplace)', () => {
  const depart = placementDepart();
  const pose = (
    objet: 'nid' | 'piquou' | 'boite',
    i: number,
    j: number,
    rotation: Rotation = 0,
  ) => ({
    ...depart,
    disposition: { ...depart.disposition, [objet]: { i, j, rotation } },
  });

  it('à leur case de départ, la scène les montre à NID, CACTUS et BOITE', () => {
    expect(poseObjet('nid', depart, null)).toEqual({ x: 1, z: 0, angle: 0, leve: false });
    expect([NID.x, NID.z]).toEqual([1, 0]);
    expect(poseObjet('piquou', depart, null)).toEqual({ x: -1.5, z: 2.5, angle: 0, leve: false });
    expect([CACTUS.x, CACTUS.z]).toEqual([-1.5, 2.5]);
    expect(poseObjet('boite', depart, null)).toEqual({ x: 3.5, z: 1.5, angle: 0, leve: false });
    expect([BOITE.x, BOITE.z]).toEqual([3.5, 1.5]);
  });

  it('le nid de 2 × 2 cases est centré sur son emprise et y tient', () => {
    const p = pose('nid', 5, 5);
    expect(casesObjet('nid', p.disposition.nid)).toEqual([
      { i: 5, j: 5 },
      { i: 6, j: 5 },
      { i: 5, j: 6 },
      { i: 6, j: 6 },
    ]);
    expect(poseObjet('nid', p, null)).toEqual({ x: 2, z: 2, angle: 0, leve: false });
    const { dx, dz } = empriseObjet('nid', p.disposition.nid);
    expect(NID.rayon).toBeLessThanOrEqual(Math.min(dx, dz));
    // Tourné, il reste sur ses 4 cases (il est rond : seul son angle change).
    const tourne = pose('nid', 5, 5, 1);
    expect(poseObjet('nid', tourne, null)).toMatchObject({ x: 2, z: 2 });
    expect(poseObjet('nid', tourne, null).angle).toBeCloseTo(-Math.PI / 2);
  });

  it('nid déplacé : les places des deux parents le suivent, dans le panier', () => {
    const { x, z } = poseObjet('nid', pose('nid', 5, 5), null);
    const places = placesNid(x, z);
    for (const [k, [px, pz, angle]] of places.entries()) {
      expect(Math.hypot(px - x, pz - z)).toBeLessThan(NID.rayon);
      // Même place, relativement au nid, qu'au départ ; toujours tournés vers la caméra.
      expect(px - x).toBeCloseTo(PLACES_NID[k]![0] - NID.x);
      expect(pz - z).toBeCloseTo(PLACES_NID[k]![1] - NID.z);
      expect(angle).toBe(PLACES_NID[k]![2]);
    }
  });

  it('le nid levé suit la case visée pendant un déplacement', () => {
    const d = {
      objet: 'nid' as const,
      rotation: 0 as const,
      coin: { i: 5, j: 5 },
      valide: true,
      possibles: [],
    };
    expect(poseObjet('nid', depart, d)).toEqual({ x: 2, z: 2, angle: 0, leve: true });
  });

  it('Piquou et la boîte déplacés : au centre de leur nouvelle case, tournés avec elle', () => {
    expect(poseObjet('piquou', pose('piquou', 6, 1), null)).toEqual({
      x: 2.5,
      z: -2.5,
      angle: 0,
      leve: false,
    });
    expect(poseObjet('boite', pose('boite', 0, 6, 2), null)).toMatchObject({ x: -3.5, z: 2.5 });
    expect(poseObjet('boite', pose('boite', 0, 6, 2), null).angle).toBeCloseTo(-Math.PI);
  });

  it('leurs cases sont des obstacles des promenades, là où ils sont', () => {
    expect(surCaseOccupee(casesOccupees(depart), NID.x, NID.z)).toBe(true);
    const ailleurs = casesOccupees(pose('nid', 5, 5));
    expect(surCaseOccupee(ailleurs, NID.x, NID.z)).toBe(false);
    expect(surCaseOccupee(ailleurs, 2, 2)).toBe(true);
    expect(surCaseOccupee(casesOccupees(pose('piquou', 6, 1)), 2.5, -2.5)).toBe(true);
    expect(surCaseOccupee(casesOccupees(pose('piquou', 6, 1)), CACTUS.x, CACTUS.z)).toBe(false);
  });
});

describe('repère des poses dans une ferme qui grandit', () => {
  it('la grille des poses reste au milieu : même centre de case à toutes les tailles', () => {
    for (const t of TAILLES_FERME) {
      expect(centreCase({ i: 0, j: 0 }, t)).toEqual([-3.5, -3.5]);
      expect(centreCase({ i: 6, j: 5 }, t)).toEqual([2.5, 1.5]);
      expect(centreObjet('mangeoire', { i: 5, j: 2, rotation: 0 }, t)).toEqual([2, -1.5]);
    }
  });

  it('retrouve chaque case de la ferme depuis son centre (de −d à 7 + d), à toutes les tailles', () => {
    for (const t of TAILLES_FERME) {
      const { min, max } = bornesGrille(t);
      expect(max - min + 1).toBe(t);
      for (let i = min; i <= max; i++)
        for (let j = min; j <= max; j++) {
          const [x, z] = centreCase({ i, j }, t);
          expect([x, z]).toEqual([i - 3.5, j - 3.5]);
          expect(caseSousPoint(x, z, t)).toEqual({ i, j });
          expect(caseSousPointLibre(x, z, t)).toEqual({ i, j });
        }
      // Juste hors de la ferme (au-delà de la clôture) : pas de case pour poser.
      expect(caseSousPoint(-t / 2 - 0.5, 0, t)).toBeNull();
      expect(caseSousPoint(0, t / 2 + 0.5, t)).toBeNull();
      // Les cases de l'anneau extérieur n'existent pas dans une ferme plus petite.
      if (min < 0) expect(caseSousPoint(...centreCase({ i: min, j: 0 }, t), 8)).toBeNull();
    }
  });

  it('le panneau d’achat reste dans la clôture de la ferme, sur toutes ses cases', () => {
    for (const t of TAILLES_FERME) {
      const bord = planDe(t).cloture.bord;
      const { min, max } = bornesGrille(t);
      for (let i = min; i <= max; i++)
        for (let j = min; j <= max; j++) {
          const [px, pz] = panneauSur(...centreCase({ i, j }, t), t);
          expect(Math.abs(px) + 0.25).toBeLessThan(bord);
          expect(Math.abs(pz) + 0.25).toBeLessThan(bord);
        }
    }
  });

  // Garde-fou contre la dérive scène ↔ règles : DECOR_PAR_TAILLE est généré depuis casesDuDecor.
  it.each(TAILLES_FERME)('ferme de %i : casesDuDecor est exactement DECOR_PAR_TAILLE', (t) => {
    const d = casesDuDecor(t);
    const attendu = DECOR_PAR_TAILLE[t]!;
    const enPaires = (cs: readonly { i: number; j: number }[]) => cs.map((c) => [c.i, c.j]);
    // Le nid, Piquou et la boîte aux lettres ne sont plus du décor (« tout se déplace »).
    expect(Object.keys(attendu).sort()).toEqual(['cabane', 'chemin']);
    for (const k of ['cabane', 'chemin'] as const) {
      // Élément par élément, ordre compris (l'ordre du chemin compte : porte puis portillon).
      expect(enPaires(d[k]), k).toEqual(attendu[k].map(([i, j]) => [i, j]));
    }
    const porte = ACCES_FIXES_PAR_TAILLE[t]!.find((a) => a.id === 'porte-cabane');
    expect(d.porteCabane).not.toBeNull();
    expect([d.porteCabane!.i, d.porteCabane!.j]).toEqual(porte && [...porte.case]);
  });

  it.each(TAILLES_FERME)(
    'ferme de %i : le décor de la scène prend exactement CASES_INTERDITES_PAR_TAILLE',
    (t) => {
      const d = casesDuDecor(t);
      const cle = (c: { i: number; j: number }) => `${c.i},${c.j}`;
      const decor = new Set([...d.cabane, ...d.chemin].map(cle));
      const interdites = new Set(CASES_INTERDITES_PAR_TAILLE[t]!.map(([i, j]) => `${i},${j}`));
      expect([...decor].sort()).toEqual([...interdites].sort());
      // Tout le décor tient dans la ferme.
      const { min, max } = bornesGrille(t);
      for (const k of decor) {
        const [i, j] = k.split(',').map(Number) as [number, number];
        expect(i >= min && i <= max && j >= min && j <= max, k).toBe(true);
      }
    },
  );
});
