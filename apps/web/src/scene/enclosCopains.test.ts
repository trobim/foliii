import { describe, expect, it } from 'vitest';
import type { Rotation } from '@foliii/content';
import {
  ENCLOS_COPAINS,
  aireFerme,
  bornerZone,
  casesSansPassage,
  choisirPromenade,
  contourner,
  dansEnclosCopains,
  devantPortillon,
  fonduEnclos,
  herbeLibre,
  memeZone,
  placeCopain,
  segmentLibre,
  suivreZone,
  trajetEntree,
  trajetSortie,
  zoneCopains,
} from './enclosCopains';
import { casesDuDecor, casesObjet, centreCase, cleCase, empriseObjet } from './placementScene';
import { ECART, planDe } from './plan';
import type { Position, Positions } from './voisins';

const TAILLE = 12;
const BORD = planDe(TAILLE).cloture.bord;
/** Les 9 cases de l'enclos posé à `pose` (clés « i,j »). */
const prisesDe = (i: number, j: number, rotation: Rotation) =>
  new Set(casesObjet('enclos', { i, j, rotation }).map(cleCase));
const zoneA = (i: number, j: number, rotation: Rotation = 0) =>
  zoneCopains({ i, j, rotation }, TAILLE, prisesDe(i, j, rotation), BORD);
const proche = (a: readonly number[], b: readonly number[]) => {
  expect(a[0]).toBeCloseTo(b[0]!, 6);
  expect(a[1]).toBeCloseTo(b[1]!, 6);
};
/** Petit hasard fixe pour les tests (suite de nombres de [0, 1[). */
const suite = (...v: number[]) => {
  let k = 0;
  return () => v[k++ % v.length]!;
};

describe('enclos des copains : la zone de promenade', () => {
  it('rotation 0 : zone carrée au centre des 9 cases, portillon vers +z', () => {
    const z = zoneA(2, 3);
    const e = empriseObjet('enclos', { i: 2, j: 3, rotation: 0 }, TAILLE);
    // Centre = case du milieu (i + 1, j + 1).
    proche([z.x, z.z], centreCase({ i: 3, j: 4 }, TAILLE));
    proche([z.x, z.z], [e.x, e.z]);
    expect(z.demiEmprise).toBe(1.5);
    expect(z.demi).toBeCloseTo(1.5 - ENCLOS_COPAINS.margeDedans);
    proche(z.avant, [0, 1]);
    proche(z.porteDedans, [z.x, z.z + z.demi]);
    proche(z.porteDehors, [z.x, z.z + 1.5 + ENCLOS_COPAINS.margeDehors]);
  });

  it('la porte dehors reste sur la case d’accès, la seule que game-core garde libre', () => {
    expect(ENCLOS_COPAINS.margeDehors + ENCLOS_COPAINS.margeChemin).toBeLessThan(1);
  });

  it('le portillon tourne avec l’enclos (quarts de tour horaires, comme casesDe)', () => {
    const avants: Record<Rotation, [number, number]> = {
      0: [0, 1],
      1: [-1, 0],
      2: [0, -1],
      3: [1, 0],
    };
    for (const r of [0, 1, 2, 3] as const) {
      const z = zoneA(2, 3, r);
      proche(z.avant, avants[r]);
      // Un 3 × 3 tourné garde les mêmes cases : même centre.
      proche([z.x, z.z], centreCase({ i: 3, j: 4 }, TAILLE));
      const d = 1.5 + ENCLOS_COPAINS.margeDehors;
      proche(z.porteDehors, [z.x + avants[r][0] * d, z.z + avants[r][1] * d]);
    }
  });

  it('la zone reste à l’intérieur de la clôture, avec la marge d’un cochon d’Inde', () => {
    const z = zoneA(0, 0);
    for (const [x, zz] of [
      [z.x - z.demi, z.z - z.demi],
      [z.x + z.demi, z.z + z.demi],
    ] as const) {
      expect(Math.abs(x - z.x)).toBeLessThanOrEqual(z.demiEmprise - 0.6);
      expect(dansEnclosCopains(z, x, zz)).toBe(true);
    }
    expect(dansEnclosCopains(z, z.x + 1.6, z.z)).toBe(false);
    expect(dansEnclosCopains(z, ...z.porteDehors)).toBe(false);
    proche(bornerZone(z, z.x + 5, z.z - 5), [z.x + z.demi, z.z - z.demi]);
  });

  it('porte dehors bloquée : contre la clôture de la ferme ou sur un objet', () => {
    // Enclos tout au bord avant de la ferme de 12 : la porte dehors tombe hors de la clôture.
    const bas = zoneA(0, 7);
    expect(bas.dehorsLibre).toBe(false);
    // Un objet posé juste devant le portillon.
    const prises = prisesDe(2, 2, 0);
    const z0 = zoneCopains({ i: 2, j: 2, rotation: 0 }, TAILLE, prises, BORD);
    expect(z0.dehorsLibre).toBe(true);
    prises.add('3,5');
    expect(zoneCopains({ i: 2, j: 2, rotation: 0 }, TAILLE, prises, BORD).dehorsLibre).toBe(false);
  });

  it('places de départ des deux copains : dans la zone, assez loin l’une de l’autre', () => {
    const z = zoneA(1, 1);
    const a = placeCopain(z, 0);
    const b = placeCopain(z, 1);
    for (const p of [a, b]) {
      expect(Math.abs(p[0] - z.x)).toBeLessThanOrEqual(z.demi);
      expect(Math.abs(p[1] - z.z)).toBeLessThanOrEqual(z.demi);
    }
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(
      ECART * ENCLOS_COPAINS.ecart,
    );
  });
});

describe('enclos des copains : points de promenade', () => {
  it('toujours dans la zone, jamais trop près de l’autre copain', () => {
    const z = zoneA(1, 1);
    const [ax, az] = placeCopain(z, 0);
    const [bx, bz] = placeCopain(z, 1);
    const moi: Position = { x: ax, z: az };
    const copain: Position = { x: bx, z: bz };
    const carte: Positions = new Map([
      ['a', moi],
      ['b', copain],
    ]);
    for (let k = 0; k < 200; k++) {
      const p = choisirPromenade(z, moi, carte, Math.random);
      if (!p) continue;
      expect(Math.abs(p[0] - z.x)).toBeLessThanOrEqual(z.demi + 1e-9);
      expect(Math.abs(p[1] - z.z)).toBeLessThanOrEqual(z.demi + 1e-9);
      expect(Math.hypot(p[0] - bx, p[1] - bz)).toBeGreaterThanOrEqual(
        ECART * ENCLOS_COPAINS.ecart - 1e-9,
      );
    }
  });

  it('hasard aux bords : coins de la zone ; rien de possible : null', () => {
    const z = zoneA(1, 1);
    const moi: Position = { x: z.x, z: z.z };
    const carte: Positions = new Map([['a', moi]]);
    proche(choisirPromenade(z, moi, carte, suite(0, 0))!, [z.x - z.demi, z.z - z.demi]);
    // Hasard qui vise toujours sous ses pattes : pas de nouveau point.
    expect(choisirPromenade(z, moi, carte, suite(0.5))).toBeNull();
  });
});

describe('enclos des copains : entrer et sortir', () => {
  const AIRE = aireFerme(BORD);
  /** Le chemin `etapes` depuis `depuis` ne touche aucune case prise (sauf le passage du portillon). */
  const libreJusquA = (
    prises: ReadonlySet<string>,
    depuis: readonly [number, number],
    etapes: ReadonlyArray<readonly [number, number]>,
  ) => {
    let p = depuis;
    for (const q of etapes) {
      expect(segmentLibre(prises, p, q, TAILLE)).toBe(true);
      p = q;
    }
  };

  it('entrer depuis devant : tout droit à la porte dehors, puis le portillon', () => {
    const z = zoneA(1, 1);
    const prises = prisesDe(1, 1, 0);
    const depuis = [z.x, z.z + 3] as const;
    const t = trajetEntree(z, depuis, placeCopain(z, 0), prises, AIRE, TAILLE);
    expect('etapes' in t && t.etapes).toEqual([z.porteDehors, z.porteDedans]);
  });

  it('entrer depuis derrière : contourne l’enclos, jamais à travers', () => {
    const z = zoneA(1, 4);
    const prises = prisesDe(1, 4, 0);
    const depuis = [z.x + 0.3, z.z - 2.1] as const;
    // Tout droit, on traverserait l'enclos.
    expect(segmentLibre(prises, depuis, z.porteDehors, TAILLE)).toBe(false);
    const t = trajetEntree(z, depuis, placeCopain(z, 0), prises, AIRE, TAILLE);
    if (!('etapes' in t)) throw new Error('trajet à pied attendu');
    expect(t.etapes.length).toBeGreaterThanOrEqual(3);
    expect(t.etapes.at(-2)).toEqual(z.porteDehors);
    expect(t.etapes.at(-1)).toEqual(z.porteDedans);
    // Le dernier pas (portillon) est le seul qui entre dans l'enclos.
    libreJusquA(prises, t.etapes[0]!, t.etapes.slice(1, -1));
  });

  it('ferme encombrée (les 7 constructions) : trouve son chemin entre les objets', () => {
    // L'enclos de la galerie (cases 0..2 × 5..7) et les 6 autres constructions tout autour, plus
    // le décor (cabane, nid, cactus) : la porte dehors est dans une poche entre l'enclos, le sol
    // tout doux et la clôture de devant.
    const prises = casesSansPassage(
      new Set(
        '0,4 0,5 0,6 0,7 1,5 1,6 1,7 2,4 2,5 2,6 2,7 3,2 3,3 3,4 3,7 3,8 4,2 4,3 4,7 4,8 5,0 5,2 5,3 5,4 6,2 6,3 6,4 6,6 6,7 7,6 7,7'.split(
          ' ',
        ),
      ),
      casesDuDecor(TAILLE),
    );
    const z = zoneCopains({ i: 0, j: 5, rotation: 0 }, TAILLE, prises, BORD);
    expect(z.dehorsLibre).toBe(true);
    for (const depuis of [
      [2, 0],
      [0.2, 1.4],
      [3, 3],
      [4, -1],
    ] as const) {
      const t = trajetEntree(z, depuis, placeCopain(z, 0), prises, AIRE, TAILLE);
      if (!('etapes' in t)) throw new Error(`trajet à pied attendu depuis ${depuis.join(',')}`);
      // Le premier pas peut frôler l'objet dont il s'écarte ; ensuite, rien n'est touché.
      libreJusquA(prises, t.etapes[0]!, t.etapes.slice(1, -1));
    }
  });

  it('pas de chemin simple : fondu doux jusqu’à sa place', () => {
    const z = zoneA(0, 7); // porte dehors hors de la ferme
    const place = placeCopain(z, 1);
    expect(trajetEntree(z, [0, 0], place, prisesDe(0, 7, 0), AIRE, TAILLE)).toEqual({
      fondu: place,
    });
    // Porte libre, mais enfermé entre des objets : fondu aussi.
    const prises = prisesDe(1, 1, 0);
    for (let i = 4; i <= 8; i++)
      for (let j = 4; j <= 8; j++) if (i !== 6 || j !== 6) prises.add(`${i},${j}`);
    const z2 = zoneCopains({ i: 1, j: 1, rotation: 0 }, TAILLE, prises, BORD);
    expect(
      trajetEntree(z2, centreCase({ i: 6, j: 6 }, TAILLE), place, prises, AIRE, TAILLE),
    ).toEqual({ fondu: place });
  });

  it('sortir : porte dedans, portillon, porte dehors ; vers le nid en contournant', () => {
    const z = zoneA(1, 4);
    const prises = prisesDe(1, 4, 0);
    const secours = devantPortillon(z);
    expect(trajetSortie(z, prises, secours, AIRE, null, TAILLE)).toEqual({
      etapes: [z.porteDedans, z.porteDehors, secours],
    });
    const nid = [z.x, z.z - 2.1] as const; // derrière l'enclos
    const t = trajetSortie(z, prises, [0, 0], AIRE, nid, TAILLE);
    if (!('etapes' in t)) throw new Error('trajet à pied attendu');
    expect(t.etapes.slice(0, 2)).toEqual([z.porteDedans, z.porteDehors]);
    expect(t.etapes.at(-1)).toEqual(nid);
    libreJusquA(prises, z.porteDehors, t.etapes.slice(2));
  });

  it('sortir par une porte bloquée : fondu vers le nid, ou vers l’herbe libre', () => {
    const z = zoneA(0, 7);
    const prises = prisesDe(0, 7, 0);
    expect(trajetSortie(z, prises, [1, 1], AIRE, null, TAILLE)).toEqual({ fondu: [1, 1] });
    expect(trajetSortie(z, prises, [1, 1], AIRE, [2, 2], TAILLE)).toEqual({ fondu: [2, 2] });
  });

  it('contourner : tout droit si rien ne gêne', () => {
    expect(contourner([4, 4], [4, 2], prisesDe(1, 1, 0), AIRE, TAILLE)).toEqual([[4, 2]]);
  });

  it('herbe libre : hors de toute case prise, au plus près', () => {
    const prises = prisesDe(1, 1, 0);
    const z = zoneA(1, 1);
    const p = herbeLibre(AIRE, prises, [z.x, z.z], TAILLE);
    expect(segmentLibre(prises, p, p, TAILLE)).toBe(true);
    expect(Math.hypot(p[0] - z.x, p[1] - z.z)).toBeLessThan(3);
    // Et loin d'un copain qui s'y trouve déjà.
    const q = herbeLibre(AIRE, prises, p, TAILLE, (x, zz) => Math.hypot(x - p[0], zz - p[1]) > 1);
    expect(Math.hypot(q[0] - p[0], q[1] - p[1])).toBeGreaterThan(1);
  });
});

describe('enclos des copains : déplacé, il emmène ses occupants', () => {
  it('translation : même place par rapport à l’enclos', () => {
    const a = zoneA(0, 0);
    const b = zoneA(3, 2);
    const p = suivreZone(a, b, a.x + 0.4, a.z - 0.3);
    proche(p, [b.x + 0.4, b.z - 0.3]);
    expect(dansEnclosCopains(b, ...p)).toBe(true);
  });

  it('quart de tour : la place tourne comme le portillon', () => {
    const a = zoneA(1, 1, 0);
    const b = zoneA(1, 1, 1);
    // Juste derrière le portillon (avant +z) → juste derrière le portillon tourné (avant −x).
    proche(suivreZone(a, b, ...a.porteDedans), b.porteDedans);
    expect(memeZone(a, b)).toBe(false);
    expect(memeZone(a, zoneA(1, 1, 0))).toBe(true);
  });
});

describe('fondu doux', () => {
  const ressort = (t: number) => Math.min(1, t / 0.5);
  it('rapetisse en sautillant, change de place, réapparaît, sans NaN', () => {
    expect(fonduEnclos(0, ressort, 0.5)).toMatchObject({ echelle: 1, passe: false });
    const milieu = fonduEnclos(ENCLOS_COPAINS.descente / 2, ressort, 0.5);
    expect(milieu.hauteur).toBeGreaterThan(0);
    expect(milieu.echelle).toBeLessThan(1);
    expect(fonduEnclos(ENCLOS_COPAINS.descente + 0.25, ressort, 0.5)).toMatchObject({
      echelle: expect.closeTo(0.5, 9) as number,
      passe: true,
      fini: false,
    });
    expect(fonduEnclos(5, ressort, 0.5)).toEqual({
      echelle: 1,
      hauteur: 0,
      passe: true,
      fini: true,
    });
    expect(fonduEnclos(Number.NaN, ressort, 0.5).echelle).toBe(1);
  });
});
