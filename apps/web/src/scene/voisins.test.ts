import { describe, expect, it } from 'vitest';
import { ECART, PLACES_NID, planDe } from './plan';
import {
  pasBloque,
  pasBloqueSerre,
  seRapproche,
  tropPres,
  type Position,
  type Positions,
} from './voisins';

const { enclos: ENCLOS } = planDe();

const carte = (...ps: Position[]): Positions => new Map(ps.map((p, i) => [`c${i}`, p]));

/** Un pas de `longueur` de `moi` vers (cx, cz). */
const pasVers = (moi: Position, cx: number, cz: number, longueur = 0.05) => {
  const d = Math.hypot(cx - moi.x, cz - moi.z);
  return [moi.x + ((cx - moi.x) / d) * longueur, moi.z + ((cz - moi.z) / d) * longueur] as const;
};

describe('voisinage des cochons d’Inde', () => {
  it('un copain à distance : on peut avancer vers lui jusqu’à l’écart, pas plus', () => {
    const moi = { x: 0, z: 0 };
    const copain = { x: ECART + 0.5, z: 0 };
    const c = carte(moi, copain);
    expect(pasBloque(c, moi, 0.3, 0)).toBe(false);
    expect(pasBloque(c, moi, 0.6, 0)).toBe(true);
    expect(tropPres(c, moi, 0.6, 0)).toBe(true);
  });

  it('en allant manger ou jouer, on se serre : bloqué plus près, jamais en s’éloignant', () => {
    const moi = { x: 0, z: 0 };
    const copain = { x: ECART, z: 0 };
    const c = carte(moi, copain);
    expect(pasBloque(c, moi, 0.05, 0)).toBe(true);
    expect(pasBloqueSerre(c, moi, 0.05, 0, 0.6)).toBe(false);
    expect(pasBloqueSerre(c, moi, ECART * 0.45, 0, 0.6)).toBe(true);
    expect(pasBloqueSerre(c, moi, -0.05, 0, 0.6)).toBe(false);
  });

  it('déjà trop près : se rapprocher est bloqué, s’éloigner est permis', () => {
    const moi = { x: 0, z: 0 };
    const copain = { x: 1, z: 0 };
    const c = carte(moi, copain);
    expect(seRapproche(c, moi, 0.05, 0)).toBe(true);
    expect(pasBloque(c, moi, -0.05, 0)).toBe(false);
    // De côté, la distance grandit aussi : permis.
    expect(pasBloque(c, moi, 0, 0.05)).toBe(false);
  });

  it('régression : les deux parents serrés au nid repartent dans l’enclos après la sieste', () => {
    // Bug de prod (12 décembre 2026) : les places du nid sont plus près que l'écart ; chaque pas
    // était jugé « se rapproche » et les deux parents restaient figés au nid pour toujours.
    const [a, b] = PLACES_NID;
    const pa = { x: a[0], z: a[1] };
    const pb = { x: b[0], z: b[1] };
    expect(Math.hypot(pa.x - pb.x, pa.z - pb.z)).toBeLessThan(ECART);
    const c = carte(pa, pb);
    const centre = [(ENCLOS.xMin + ENCLOS.xMax) / 2, (ENCLOS.zMin + ENCLOS.zMax) / 2] as const;
    // Simule la promenade : chacun vise le centre de l'enclos, l'un après l'autre, image par image.
    // Au moins l'un des deux s'éloigne, puis l'autre suit : aucun ne reste figé.
    const depart = { a: { ...pa }, b: { ...pb } };
    for (let i = 0; i < 400; i++) {
      for (const moi of [pa, pb]) {
        const [nx, nz] = pasVers(moi, centre[0] + (moi === pa ? -1 : 1), centre[1]);
        if (!pasBloque(c, moi, nx, nz)) {
          moi.x = nx;
          moi.z = nz;
        }
      }
    }
    expect(Math.hypot(pa.x - depart.a.x, pa.z - depart.a.z)).toBeGreaterThan(1);
    expect(Math.hypot(pb.x - depart.b.x, pb.z - depart.b.z)).toBeGreaterThan(1);
  });
});
