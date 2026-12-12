import { describe, expect, it } from 'vitest';
import {
  ECART_ECRAN_VILLAGEOIS,
  longueur,
  marcheDe,
  panneauDe,
  pointSur,
  trajetArrivee,
  trajetCochonConfie,
  trajetDepart,
  versLaDroite,
  zoneEmplacement,
  type Emplacement,
} from './marchePlan';
import { empriseCabane, rectZoneCabane, type RectSol } from './cabaneScene';
import { MARGE_ENCLOS } from './plan';
import { PORTE, distancePlan } from './portePlan';

const TAILLES = [8, 10, 12, 14] as const;

const fini = (...v: number[]) => v.every((x) => Number.isFinite(x));

describe.each(TAILLES)('ferme de %i cases', (t) => {
  const m = marcheDe(t);
  const f = m.ferme;
  const {
    portillon: PORTILLON,
    milieuPortillon: MILIEU_PORTILLON,
    cheminVillage: CHEMIN_VILLAGE,
    allee: ALLEE,
    porteArrivee: PORTE_ARRIVEE,
    porteDepart: PORTE_DEPART,
    paves: PAVES,
    placesVillageois: PLACES_VILLAGEOIS,
    mangeoire: MANGEOIRE,
    abreuvoir: ABREUVOIR,
    obstacles: OBSTACLES,
  } = m;
  const { cloture: CLOTURE, enclos: ENCLOS, ile: ILE, nid: NID } = f;
  const TAILLE = t;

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

    it('le chemin du village couvre la bande ajoutée à l’île, d’un coin à l’autre', () => {
      const { devant, cote } = CHEMIN_VILLAGE;
      expect(ILE.cote).toBe(TAILLE + 2);
      expect([devant.xMin, devant.xMax, devant.zMin, devant.zMax]).toEqual([
        -t / 2,
        t / 2 + 1.5,
        t / 2,
        t / 2 + 1.5,
      ]);
      expect([cote.xMin, cote.xMax, cote.zMin, cote.zMax]).toEqual([
        t / 2,
        t / 2 + 1.5,
        -t / 2,
        t / 2 + 1.5,
      ]);
      // Le portillon donne sur le chemin.
      expect(devant.xMin).toBeLessThan(PORTILLON.x0);
      expect(devant.xMax).toBeGreaterThan(PORTILLON.x1);
      expect(PORTILLON.z).toBeLessThanOrEqual(devant.zMin);
    });

    it('les pavés couvrent le chemin sans doublon, sur l’île, jamais sous une porte', () => {
      const cles = new Set(PAVES.map((p) => `${Math.round(p.x * 4)}|${Math.round(p.z * 4)}`));
      expect(cles.size).toBe(PAVES.length);
      expect(PAVES.length).toBeGreaterThan(70);
      for (const p of PAVES) {
        expect(p.x - p.l / 2).toBeGreaterThanOrEqual(ILE.xMin);
        expect(p.x + p.l / 2).toBeLessThanOrEqual(ILE.xMax);
        expect(p.z - p.p / 2).toBeGreaterThanOrEqual(ILE.zMin);
        expect(p.z + p.p / 2).toBeLessThanOrEqual(ILE.zMax);
        // Hors de la ferme : sur la bande du village.
        expect(p.x > TAILLE / 2 || p.z > TAILLE / 2).toBe(true);
        for (const porte of [PORTE_ARRIVEE, PORTE_DEPART]) {
          const dedans =
            Math.abs(p.x - porte.x) < PORTE.cases / 2 - 0.1 &&
            Math.abs(p.z - porte.z) < PORTE.cases / 2 - 0.1;
          expect(dedans).toBe(false);
        }
      }
    });

    it('une porte magique sur chaque coin, alignée sur la grille, tournée le long du chemin', () => {
      for (const p of [PORTE_ARRIVEE, PORTE_DEPART]) {
        // Brique 2 × 2 : son centre est sur un coin de case, son emprise reste sur l'île.
        expect(Number.isInteger(p.x)).toBe(true);
        expect(Number.isInteger(p.z)).toBe(true);
        expect(p.x - PORTE.cases / 2).toBeGreaterThanOrEqual(ILE.xMin);
        expect(p.x + PORTE.cases / 2).toBeLessThanOrEqual(ILE.xMax);
        expect(p.z - PORTE.cases / 2).toBeGreaterThanOrEqual(ILE.zMin);
        expect(p.z + PORTE.cases / 2).toBeLessThanOrEqual(ILE.zMax);
      }
      // Arrivée au coin gauche (son avant vers +x), départ au coin droit (son avant vers +z).
      expect([PORTE_ARRIVEE.x, PORTE_ARRIVEE.z]).toEqual([ILE.xMin + 1, ALLEE]);
      expect([PORTE_DEPART.x, PORTE_DEPART.z]).toEqual([ALLEE, ILE.zMin + 1]);
      expect(distancePlan(PORTE_ARRIVEE, 0, ALLEE)).toBeGreaterThan(0);
      expect(distancePlan(PORTE_DEPART, ALLEE, ALLEE)).toBeGreaterThan(0);
    });

    it('les places des villageois sont sur le chemin, bien écartées, et le portillon reste libre', () => {
      const { devant } = CHEMIN_VILLAGE;
      for (const [x, z] of PLACES_VILLAGEOIS) {
        expect(fini(x, z)).toBe(true);
        expect(x).toBeGreaterThan(PORTE_ARRIVEE.x + PORTE.cases / 2);
        expect(x).toBeLessThan(devant.xMax - 0.25);
        expect(z).toBeGreaterThan(TAILLE / 2 + 0.25);
        expect(z).toBeLessThan(devant.zMax - 0.2);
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
          expect(Math.abs(attente[i]! - attente[j]!)).toBeGreaterThanOrEqual(
            ECART_ECRAN_VILLAGEOIS,
          );
        }
      }
    });

    it('la droite de l’écran suit (+x, -z)', () => {
      expect(versLaDroite([1, 0])).toBeCloseTo(Math.SQRT1_2);
      expect(versLaDroite([0, 1])).toBeCloseTo(-Math.SQRT1_2);
      expect(versLaDroite([1, 1])).toBeCloseTo(0);
    });
  });

  describe('emplacements de la mangeoire et de l’abreuvoir', () => {
    const emplacements = [MANGEOIRE, ABREUVOIR];

    it('sont dans la ferme, hors de l’enclos des cochons d’Inde', () => {
      for (const e of emplacements) {
        expect(fini(e.x, e.z, e.dx, e.dz)).toBe(true);
        expect(Math.abs(e.x) + e.dx).toBeLessThan(CLOTURE.bord);
        expect(Math.abs(e.z) + e.dz).toBeLessThan(CLOTURE.bord);
        // Le bord d'un cochon d'Inde (centre au plus près + rayon) n'atteint pas le contour.
        expect(e.x + e.dx).toBeLessThan(ENCLOS.xMin + MARGE_ENCLOS - 0.5);
      }
    });

    it('ne chevauchent ni la cabane, ni le nid, ni le cactus, ni l’un l’autre', () => {
      const [x0, x1, z0, z1] = f.rectCabane;
      for (const e of emplacements) {
        const dedansCabane =
          e.x + e.dx > x0 && e.x - e.dx < x1 && e.z + e.dz > z0 && e.z - e.dz < z1;
        expect(dedansCabane).toBe(false);
        for (const [cx, cz, r] of OBSTACLES) {
          const px = Math.min(Math.max(cx, e.x - e.dx), e.x + e.dx);
          const pz = Math.min(Math.max(cz, e.z - e.dz), e.z + e.dz);
          expect(Math.hypot(px - cx, pz - cz)).toBeGreaterThan(r);
        }
        const [px, pz] = panneauDe(e);
        expect(fini(px, pz)).toBe(true);
      }
      expect(Math.abs(MANGEOIRE.z - ABREUVOIR.z)).toBeGreaterThan(MANGEOIRE.dz + ABREUVOIR.dz);
    });
  });

  describe('la cabane, à tous ses niveaux, laisse libres les emplacements et le nid', () => {
    /** Vrai si deux rectangles au sol (x de, x à, z de, z à) se coupent. */
    const coupe = (a: RectSol, b: RectSol) =>
      a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
    /** Un emplacement élargi de sa zone d'appui (contour, panneau, marge). */
    const elargi = (e: Emplacement): RectSol => {
      const z = zoneEmplacement(e);
      const r: RectSol = [
        z.x - z.largeur / 2,
        z.x + z.largeur / 2,
        z.z - z.profondeur / 2,
        z.z + z.profondeur / 2,
      ];
      // La zone couvre bien le contour et son panneau.
      const [px, pz] = panneauDe(e);
      expect(r[0]).toBeLessThanOrEqual(e.x - e.dx);
      expect(r[1]).toBeGreaterThanOrEqual(Math.max(e.x + e.dx, px));
      expect(r[2]).toBeLessThanOrEqual(Math.min(e.z - e.dz, pz));
      expect(r[3]).toBeGreaterThanOrEqual(Math.max(e.z + e.dz, pz));
      return r;
    };
    const sols = [
      { nom: `emprise du niveau ${f.niveau}`, r: empriseCabane(f.cabane) },
      { nom: `zone d'appui du niveau ${f.niveau}`, r: rectZoneCabane(f.cabane) },
    ];

    it('ni l’emprise ni la zone d’appui ne coupent la mangeoire ou l’abreuvoir', () => {
      for (const [nomE, e] of [
        ['mangeoire', MANGEOIRE],
        ['abreuvoir', ABREUVOIR],
      ] as const) {
        const r = elargi(e);
        for (const s of sols) expect(coupe(s.r, r), `${s.nom} / ${nomE}`).toBe(false);
        expect(coupe(f.rectCabane, r), `f.rectCabane / ${nomE}`).toBe(false);
      }
    });

    it('ni l’emprise ni la zone d’appui ne coupent le nid', () => {
      for (const s of sols) {
        const [x0, x1, z0, z1] = s.r;
        const px = Math.min(Math.max(NID.x, x0), x1);
        const pz = Math.min(Math.max(NID.z, z0), z1);
        expect(Math.hypot(px - NID.x, pz - NID.z), s.nom).toBeGreaterThan(NID.rayon);
      }
    });

    it('f.rectCabane couvre toutes les emprises et zones d’appui', () => {
      for (const { r } of sols) {
        expect(f.rectCabane[0]).toBeLessThanOrEqual(r[0]);
        expect(f.rectCabane[1]).toBeGreaterThanOrEqual(r[1]);
        expect(f.rectCabane[2]).toBeLessThanOrEqual(r[2]);
        expect(f.rectCabane[3]).toBeGreaterThanOrEqual(r[3]);
      }
    });

    it('cabanes et emplacements restent hors du chemin du village et des portes magiques', () => {
      const { devant, cote } = CHEMIN_VILLAGE;
      const interdits: Array<{ nom: string; r: RectSol }> = [
        { nom: 'chemin de devant', r: [devant.xMin, devant.xMax, devant.zMin, devant.zMax] },
        { nom: 'chemin de côté', r: [cote.xMin, cote.xMax, cote.zMin, cote.zMax] },
        ...[PORTE_ARRIVEE, PORTE_DEPART].map((p, i) => ({
          nom: `porte ${i + 1}`,
          r: [
            p.x - PORTE.cases / 2,
            p.x + PORTE.cases / 2,
            p.z - PORTE.cases / 2,
            p.z + PORTE.cases / 2,
          ] as RectSol,
        })),
      ];
      const occupes = [
        ...sols,
        { nom: 'f.rectCabane', r: f.rectCabane },
        { nom: 'mangeoire', r: elargi(MANGEOIRE) },
        { nom: 'abreuvoir', r: elargi(ABREUVOIR) },
      ];
      for (const o of occupes)
        for (const i of interdits) expect(coupe(o.r, i.r), `${o.nom} / ${i.nom}`).toBe(false);
      // Les emplacements restent dans la clôture (les villageois ne les frôlent jamais).
      for (const e of [MANGEOIRE, ABREUVOIR]) {
        const r = elargi(e);
        expect(r[0]).toBeGreaterThan(-CLOTURE.bord);
        expect(r[3]).toBeLessThan(CLOTURE.bord);
      }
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
        const chemin = trajetCochonConfie([1, 1], place, m);
        expect(chemin.some(([x, z]) => x === MILIEU_PORTILLON && z < PORTILLON.z)).toBe(true);
        expect(chemin.some(([x, z]) => x === MILIEU_PORTILLON && z > PORTILLON.z)).toBe(true);
        const fin = chemin[chemin.length - 1]!;
        expect(Math.hypot(fin[0] - place[0], fin[1] - place[1])).toBeLessThan(0.9);
        expect(Number.isFinite(longueur(chemin))).toBe(true);
      }
    });

    it('les villageois sortent de la porte du coin gauche et rentrent dans celle du coin droit', () => {
      for (const place of PLACES_VILLAGEOIS) {
        const arrivee = trajetArrivee(place, m);
        const depart = trajetDepart(place, m);
        // Ils commencent et finissent cachés derrière une porte, et passent par son milieu.
        const debut = arrivee[0]!;
        expect(distancePlan(PORTE_ARRIVEE, debut[0], debut[1])).toBeLessThan(
          -PORTE.cache.profondeur / 2,
        );
        expect(debut[1]).toBe(PORTE_ARRIVEE.z);
        expect(arrivee.at(-1)).toEqual(place);
        const fin = depart.at(-1)!;
        expect(distancePlan(PORTE_DEPART, fin[0], fin[1])).toBeLessThan(
          -PORTE.cache.profondeur / 2,
        );
        expect(fin[0]).toBe(PORTE_DEPART.x);
        expect(depart[0]).toEqual(place);
        // Tout le reste du trajet est sur l'île.
        for (const [x, z] of [...arrivee.slice(1), ...depart.slice(0, -1)]) {
          expect(x).toBeGreaterThanOrEqual(ILE.xMin);
          expect(z).toBeGreaterThanOrEqual(ILE.zMin);
        }
      }
    });
  });
});

describe.each(TAILLES)('ferme de %i cases : rien ne se chevauche', (t) => {
  const m = marcheDe(t);
  const f = m.ferme;
  const coupe = (a: RectSol, b: RectSol) =>
    a[0] < b[1] && b[0] < a[1] && a[2] < b[3] && b[2] < a[3];
  const rond = (x: number, z: number, r: number): RectSol => [x - r, x + r, z - r, z + r];
  /** Distance d'un point à un rectangle. */
  const loin = (x: number, z: number, r: RectSol) =>
    Math.hypot(x - Math.min(Math.max(x, r[0]), r[1]), z - Math.min(Math.max(z, r[2]), r[3]));
  const demi = t / 2;
  const tuile = ([i, j]: readonly [number, number]): RectSol => [
    i - demi + 0.05,
    i - demi + 0.95,
    j - demi + 0.05,
    j - demi + 0.95,
  ];

  it('la cabane laisse libres le portillon, les portes, le chemin du village et le chemin intérieur', () => {
    const cabane = f.rectCabane;
    const p = m.portillon;
    expect(coupe(cabane, [p.x0 - 0.2, p.x1 + 0.2, p.z - 1, p.z + 0.5])).toBe(false);
    for (const porte of [m.porteArrivee, m.porteDepart])
      expect(coupe(cabane, rond(porte.x, porte.z, PORTE.cases / 2))).toBe(false);
    const { devant, cote } = m.cheminVillage;
    expect(coupe(cabane, [devant.xMin, devant.xMax, devant.zMin, devant.zMax])).toBe(false);
    expect(coupe(cabane, [cote.xMin, cote.xMax, cote.zMin, cote.zMax])).toBe(false);
    // Le chemin intérieur part de la porte : sa première case frôle la façade (moins de 0,2),
    // les suivantes sont devant.
    const emprise = empriseCabane(f.cabane);
    f.chemin.forEach((c, k) => {
      const r = tuile(c);
      if (k === 0) expect(emprise[3] - r[2]).toBeLessThan(0.2);
      else expect(coupe(emprise, r)).toBe(false);
    });
  });

  it('nid, coin repas et cactus restent hors de la cabane et du chemin intérieur', () => {
    const ronds: Array<[string, number, number, number]> = [
      ['nid', f.nid.x, f.nid.z, f.nid.rayon],
      ['foin', f.foin.x, f.foin.z, 0.7],
      ['gamelle', f.gamelle.x, f.gamelle.z, 0.45],
      ['biberon', f.biberon.x, f.biberon.z, 0.2],
      ['cactus', f.cactus.x, f.cactus.z, 0.5],
    ];
    for (const [nom, x, z, r] of ronds) {
      expect(loin(x, z, f.rectCabane), `${nom} / cabane`).toBeGreaterThan(r - 0.05);
      // Le cactus frôle le bord du chemin (comme au départ), sans jamais être dessus.
      for (const c of f.chemin)
        expect(loin(x, z, tuile(c)), `${nom} / chemin`).toBeGreaterThan(r * 0.3);
      // Dans la clôture.
      expect(Math.abs(x) + r * 0.5, nom).toBeLessThan(f.cloture.bord + 0.1);
      expect(Math.abs(z) + r * 0.5, nom).toBeLessThan(f.cloture.bord + 0.1);
    }
    // Les cochons d'Inde (enclos, marge comprise) ne marchent ni sur le nid ni sur le coin repas.
    const e = f.enclos;
    const promenade: RectSol = [
      e.xMin + MARGE_ENCLOS - 0.5,
      e.xMax - MARGE_ENCLOS + 0.5,
      e.zMin + MARGE_ENCLOS - 0.5,
      e.zMax - MARGE_ENCLOS + 0.5,
    ];
    expect(coupe(promenade, f.rectCabane)).toBe(false);
    for (const [nom, x, z, r] of ronds.slice(0, 4))
      expect(loin(x, z, promenade), `${nom} / enclos`).toBeGreaterThan(r * 0.8);
  });

  it('la boîte aux lettres (J5) reste hors de la cabane, des chemins, du portillon et des achats', () => {
    const b = f.boite;
    const r = rond(b.x, b.z, b.rayon);
    expect(coupe(r, f.rectCabane)).toBe(false);
    for (const c of f.chemin) expect(coupe(r, tuile(c))).toBe(false);
    const { devant, cote } = m.cheminVillage;
    expect(coupe(r, [devant.xMin, devant.xMax, devant.zMin, devant.zMax])).toBe(false);
    expect(coupe(r, [cote.xMin, cote.xMax, cote.zMin, cote.zMax])).toBe(false);
    const p = m.portillon;
    expect(coupe(r, [p.x0 - 0.2, p.x1 + 0.2, p.z - 1, p.z + 0.5])).toBe(false);
    for (const porte of [m.porteArrivee, m.porteDepart])
      expect(coupe(r, rond(porte.x, porte.z, PORTE.cases / 2))).toBe(false);
    for (const e of [m.mangeoire, m.abreuvoir])
      expect(coupe(r, [e.x - e.dx, e.x + e.dx, e.z - e.dz, e.z + e.dz])).toBe(false);
    // Hors de portée des cochons d'Inde : la demi-largeur d'un cochon d'Inde (0,4) au moins entre
    // la boîte et les centres possibles (enclos moins MARGE_ENCLOS).
    const e = f.enclos;
    const centres: RectSol = [
      e.xMin + MARGE_ENCLOS,
      e.xMax - MARGE_ENCLOS,
      e.zMin + MARGE_ENCLOS,
      e.zMax - MARGE_ENCLOS,
    ];
    expect(loin(b.x, b.z, centres) - b.rayon).toBeGreaterThanOrEqual(0.4);
  });

  it('les emplacements et leurs zones d’appui restent sur l’île et hors de l’enclos', () => {
    for (const e of [m.mangeoire, m.abreuvoir]) {
      const z = zoneEmplacement(e);
      expect(z.x - z.largeur / 2).toBeGreaterThan(-demi);
      expect(e.x + e.dx).toBeLessThan(f.enclos.xMin + MARGE_ENCLOS - 0.5);
    }
  });
});
