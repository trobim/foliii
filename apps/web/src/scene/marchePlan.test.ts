import { describe, expect, it } from 'vitest';
import {
  ABREUVOIR,
  ANNEXE,
  ENTREE_VILLAGE,
  MANGEOIRE,
  MILIEU_PORTILLON,
  OBSTACLES,
  PARVIS,
  ECART_ECRAN_VILLAGEOIS,
  PLACES_VILLAGEOIS,
  PORTILLON,
  RECT_CABANE,
  longueur,
  panneauDe,
  pointSur,
  trajetArrivee,
  trajetCochonConfie,
  trajetDepart,
  versLaDroite,
} from './marchePlan';
import { BIBERON, CHEMIN, CLOTURE, ENCLOS, FOIN, GAMELLE, MARGE_ENCLOS, NID, TAILLE } from './plan';

const fini = (...v: number[]) => v.every((x) => Number.isFinite(x));

describe('barrière du village et parvis', () => {
  it('le portillon est l’ouverture de la clôture de devant', () => {
    const pas = (2 * CLOTURE.bord) / (CLOTURE.poteaux - 1);
    expect(PORTILLON.x1 - PORTILLON.x0).toBeCloseTo(pas);
    expect(PORTILLON.z).toBe(CLOTURE.bord);
    expect(fini(PORTILLON.x0, PORTILLON.x1, MILIEU_PORTILLON)).toBe(true);
    // Pas dans un coin : visible au milieu de l'écran.
    expect(PORTILLON.x0).toBeGreaterThan(-CLOTURE.bord + pas);
    expect(PORTILLON.x1).toBeLessThan(CLOTURE.bord - pas);
  });

  it('le parvis est collé à l’île, devant le portillon, sans dépasser ses côtés', () => {
    expect(PARVIS.zMin).toBeLessThanOrEqual(TAILLE / 2);
    expect(PARVIS.xMin).toBeGreaterThanOrEqual(-TAILLE / 2);
    expect(PARVIS.xMax).toBeLessThanOrEqual(TAILLE / 2);
    expect(PARVIS.xMin).toBeLessThan(PORTILLON.x0);
    expect(PARVIS.xMax).toBeGreaterThan(PORTILLON.x1);
  });

  it('les places des villageois sont sur le parvis, bien écartées, et le portillon reste libre', () => {
    for (const [x, z] of [...PLACES_VILLAGEOIS, ENTREE_VILLAGE]) {
      expect(fini(x, z)).toBe(true);
      expect(x).toBeGreaterThan(PARVIS.xMin + 0.25);
      expect(x).toBeLessThan(PARVIS.xMax - 0.25);
      expect(z).toBeGreaterThan(TAILLE / 2 + 0.25);
      expect(z).toBeLessThan(PARVIS.zMax - 0.2);
    }
    for (const [x] of PLACES_VILLAGEOIS)
      expect(Math.abs(x - MILIEU_PORTILLON)).toBeGreaterThan(0.6);
    for (let i = 0; i < PLACES_VILLAGEOIS.length; i++) {
      for (let j = 0; j < i; j++) {
        const a = PLACES_VILLAGEOIS[i]!;
        const b = PLACES_VILLAGEOIS[j]!;
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.9);
      }
    }
  });
});

describe('villageois côte à côte vus de la caméra', () => {
  it('les trois places d’attente ne se recouvrent pas à l’écran (téléphone et tablette)', () => {
    const attente = PLACES_VILLAGEOIS.slice(0, 3).map(versLaDroite);
    for (let i = 0; i < attente.length; i++) {
      for (let j = 0; j < i; j++) {
        expect(Math.abs(attente[i]! - attente[j]!)).toBeGreaterThanOrEqual(ECART_ECRAN_VILLAGEOIS);
      }
    }
  });

  it('la droite de l’écran suit (+x, -z)', () => {
    expect(versLaDroite([1, 0])).toBeCloseTo(Math.SQRT1_2);
    expect(versLaDroite([0, 1])).toBeCloseTo(-Math.SQRT1_2);
    expect(versLaDroite([1, 1])).toBeCloseTo(0);
  });
});

describe('emplacements de la mangeoire et de l’abreuvoir (coin repas)', () => {
  const emplacements = [MANGEOIRE, ABREUVOIR];
  /** Rectangles (x de, x à, z de, z à) qui se recouvrent ? */
  const recouvre = (
    a: readonly [number, number, number, number],
    b: readonly [number, number, number, number],
  ) => a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
  const rect = (e: { x: number; z: number; dx: number; dz: number }) =>
    [e.x - e.dx, e.x + e.dx, e.z - e.dz, e.z + e.dz] as const;
  /** Un cochon d'Inde adulte mesure environ 0,9 × 1,1. */
  const COCHON = { large: 0.9, long: 1.1 };

  it('sont dans la clôture, hors de l’enclos : un cochon d’Inde n’y entre jamais', () => {
    for (const e of emplacements) {
      expect(fini(e.x, e.z, e.dx, e.dz)).toBe(true);
      expect(Math.abs(e.x) + e.dx).toBeLessThan(CLOTURE.bord);
      expect(Math.abs(e.z) + e.dz).toBeLessThan(CLOTURE.bord);
      // Le bord d'un cochon d'Inde (centre au plus près + demi-longueur) n'atteint pas l'objet.
      expect(e.z + e.dz).toBeLessThan(ENCLOS.zMin + MARGE_ENCLOS - COCHON.long / 2);
      const [px, pz] = panneauDe(e);
      expect(fini(px, pz)).toBe(true);
      expect(Math.abs(px) + 0.35).toBeLessThan(CLOTURE.bord);
      expect(Math.abs(pz) + 0.2).toBeLessThan(CLOTURE.bord);
      expect(pz).toBeLessThan(ENCLOS.zMin + MARGE_ENCLOS - COCHON.long / 2);
    }
  });

  it('ne chevauchent ni la cabane, ni son annexe, ni le nid, ni le cactus, ni le chemin, ni l’un l’autre', () => {
    const annexe = rect(ANNEXE);
    for (const e of emplacements) {
      expect(recouvre(rect(e), RECT_CABANE)).toBe(false);
      expect(recouvre(rect(e), annexe)).toBe(false);
      for (const [cx, cz, r] of OBSTACLES) {
        const px = Math.min(Math.max(cx, e.x - e.dx), e.x + e.dx);
        const pz = Math.min(Math.max(cz, e.z - e.dz), e.z + e.dz);
        expect(Math.hypot(px - cx, pz - cz)).toBeGreaterThan(r);
        // Le panneau (rayon 0,35) ne se plante ni dans le cactus ni dans le nid.
        const [qx, qz] = panneauDe(e);
        expect(Math.hypot(qx - cx, qz - cz)).toBeGreaterThan(r + 0.35);
      }
      for (const [i, j] of CHEMIN) {
        const tuile = [
          i - TAILLE / 2,
          i - TAILLE / 2 + 1,
          j - TAILLE / 2,
          j - TAILLE / 2 + 1,
        ] as const;
        expect(recouvre(rect(e), tuile)).toBe(false);
      }
    }
    expect(recouvre(rect(MANGEOIRE), rect(ABREUVOIR))).toBe(false);
    // Chaque panneau reste hors de l'autre objet.
    const [mx, mz] = panneauDe(MANGEOIRE);
    const [ax, az] = panneauDe(ABREUVOIR);
    expect(recouvre([mx - 0.35, mx + 0.35, mz - 0.2, mz + 0.2], rect(ABREUVOIR))).toBe(false);
    expect(recouvre([ax - 0.35, ax + 0.35, az - 0.2, az + 0.2], rect(MANGEOIRE))).toBe(false);
  });

  it('sont grands : la mangeoire fait une fois et demie un cochon d’Inde adulte', () => {
    expect(Math.max(MANGEOIRE.dx, MANGEOIRE.dz) * 2).toBeGreaterThanOrEqual(1.5 * COCHON.long);
    expect(Math.min(MANGEOIRE.dx, MANGEOIRE.dz) * 2).toBeGreaterThanOrEqual(COCHON.long);
    expect(Math.min(ABREUVOIR.dx, ABREUVOIR.dz) * 2).toBeGreaterThanOrEqual(COCHON.large);
  });

  it('remplacent le foin, la gamelle et le biberon, à leur place', () => {
    for (const [x, z] of [
      [FOIN.x, FOIN.z],
      [GAMELLE.x, GAMELLE.z],
    ] as const) {
      expect(Math.abs(x - MANGEOIRE.x)).toBeLessThanOrEqual(MANGEOIRE.dx);
      expect(Math.abs(z - MANGEOIRE.z)).toBeLessThanOrEqual(MANGEOIRE.dz);
    }
    // Le biberon est sur la clôture du fond, juste derrière l'abreuvoir.
    expect(Math.abs(BIBERON.x - ABREUVOIR.x)).toBeLessThanOrEqual(ABREUVOIR.dx);
    expect(BIBERON.z).toBeLessThan(ABREUVOIR.z - ABREUVOIR.dz);
  });

  it('forment un coin repas bien visible : côte à côte, et pas au bord de l’écran', () => {
    // Le haut abreuvoir est derrière la mangeoire basse, vu de la caméra (plus x + z est petit,
    // plus c'est loin) : il dépasse au-dessus d'elle, aucun ne cache l'autre.
    expect(ABREUVOIR.x + ABREUVOIR.z).toBeLessThan(MANGEOIRE.x + MANGEOIRE.z - 1);
    // Juste à côté l'un de l'autre.
    expect(MANGEOIRE.z - MANGEOIRE.dz - (ABREUVOIR.z + ABREUVOIR.dz)).toBeLessThan(0.5);
    // Le coin de l'île est au bord de l'écran sur téléphone : le coin repas reste bien en deçà.
    const bordIle = versLaDroite([TAILLE / 2, -TAILLE / 2]);
    for (const e of emplacements) {
      const coin = versLaDroite([e.x + e.dx, e.z - e.dz]);
      expect(coin).toBeLessThan(bordIle * 0.8);
      expect(versLaDroite(panneauDe(e)) + 0.4).toBeLessThan(bordIle * 0.8);
    }
  });

  it('l’annexe de la cabane agrandie ne touche pas le nid et reste dans la clôture', () => {
    const px = Math.min(Math.max(NID.x, ANNEXE.x - ANNEXE.dx), ANNEXE.x + ANNEXE.dx);
    const pz = Math.min(Math.max(NID.z, ANNEXE.z - ANNEXE.dz), ANNEXE.z + ANNEXE.dz);
    expect(Math.hypot(px - NID.x, pz - NID.z)).toBeGreaterThan(NID.rayon);
    expect(Math.abs(ANNEXE.z) + ANNEXE.dz).toBeLessThan(CLOTURE.bord);
  });
});

describe('trajets', () => {
  const sortie = { x: 0, z: 0, angle: 0 };

  it('pointSur ne donne jamais NaN, même avec des valeurs étranges', () => {
    for (const points of [
      [],
      [[1, 2]],
      [
        [0, 0],
        [0, 0],
      ],
      [
        [0, 0],
        [3, 4],
      ],
    ] as const) {
      for (const d of [Number.NaN, -1, 0, 2.5, 99, Infinity]) {
        pointSur(points, d, sortie);
        expect(fini(sortie.x, sortie.z, sortie.angle)).toBe(true);
      }
    }
  });

  it('pointSur suit la ligne et s’arrête au bout', () => {
    const ligne = [
      [0, 0],
      [3, 4],
    ] as const;
    expect(longueur(ligne)).toBe(5);
    pointSur(ligne, 2.5, sortie);
    expect(sortie.x).toBeCloseTo(1.5);
    expect(sortie.z).toBeCloseTo(2);
    pointSur(ligne, 50, sortie);
    expect([sortie.x, sortie.z]).toEqual([3, 4]);
  });

  it('le cochon d’Inde confié passe par le portillon et finit à côté du villageois', () => {
    for (const place of PLACES_VILLAGEOIS) {
      const chemin = trajetCochonConfie([1, 1], place);
      expect(chemin.some(([x, z]) => x === MILIEU_PORTILLON && z < PORTILLON.z)).toBe(true);
      expect(chemin.some(([x, z]) => x === MILIEU_PORTILLON && z > PORTILLON.z)).toBe(true);
      const fin = chemin[chemin.length - 1]!;
      expect(Math.hypot(fin[0] - place[0], fin[1] - place[1])).toBeLessThan(0.9);
      expect(Number.isFinite(longueur(chemin))).toBe(true);
    }
  });

  it('les villageois arrivent et repartent par le bout du parvis', () => {
    for (const place of PLACES_VILLAGEOIS) {
      expect(trajetArrivee(place)[0]).toEqual(ENTREE_VILLAGE);
      expect(trajetArrivee(place).at(-1)).toEqual(place);
      expect(trajetDepart(place).at(-1)).toEqual(ENTREE_VILLAGE);
    }
  });
});
