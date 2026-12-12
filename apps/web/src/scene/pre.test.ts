import { describe, expect, it } from 'vitest';
import { ACHATS, NIVEAUX } from '@foliii/content';
import { agir, creerFerme, type Ferme } from '@foliii/game-core';
import { brumeDe, marcheEnScene } from './marcheScene';
import { departsPre, promenadePre, sectionsPre } from './Pre';
import { rectZone } from './zonesPlan';

const T0 = 1_000 * 3_600_000;
const ENCLOS = ACHATS.find((a) => a.id === 'enclos')!;
const riche = (): Ferme => ({
  ...creerFerme(T0),
  pieces: 10_000,
  xp: NIVEAUX.find((n) => n.niveau === ENCLOS.niveau)!.xp,
});

describe('pré des copains dans la brume', () => {
  it('la brume montre le pré, à sa case de départ, verrouillé tant que le niveau manque', () => {
    const b = brumeDe(creerFerme(T0));
    expect(b).toMatchObject({ id: 'enclos', zone: { colonne: -1, rangee: 0 }, etat: 'niveau' });
    expect(b?.niveau).toBe(ENCLOS.niveau);
    expect(brumeDe(riche())?.etat).toBe('disponible');
    expect(brumeDe({ ...riche(), pieces: 0 })?.etat).toBe('pasAssez');
  });

  it('une fois acheté, la brume disparaît et le pré apparaît dans la scène', () => {
    const f = agir(
      riche(),
      { type: 'acheter', achat: 'enclos', zone: { colonne: 0, rangee: -1 } },
      T0,
    ).ferme;
    const m = marcheEnScene(f);
    expect(m.brume).toBeNull();
    expect(m.pre).toEqual({ colonne: 0, rangee: -1 });
    expect(m.zones).toContainEqual({ colonne: 0, rangee: -1 });
  });

  it('clôture : une section par case de bord, sauf le côté qui longe la ferme', () => {
    const r = rectZone({ colonne: -1, rangee: 0 }, 8);
    const l = r.xMax - r.xMin;
    const p = r.zMax - r.zMin;
    expect(sectionsPre(r, {})).toHaveLength(2 * l + 2 * p);
    expect(sectionsPre(r, { droite: true })).toHaveLength(2 * l + p);
    const d = rectZone({ colonne: 0, rangee: -1 }, 8);
    const ld = d.xMax - d.xMin;
    const pd = d.zMax - d.zMin;
    expect(sectionsPre(d, { devant: true })).toHaveLength(ld + 2 * pd);
  });

  it('les copains se promènent dans le pré, et partent de dedans', () => {
    const c = { colonne: -1, rangee: 0 } as const;
    const r = rectZone(c, 8);
    const e = promenadePre(c, 8);
    expect(e.xMin).toBeGreaterThan(r.xMin);
    expect(e.xMax).toBeLessThan(r.xMax);
    for (const [x, z] of departsPre(e, 2)) {
      expect(x).toBeGreaterThanOrEqual(e.xMin);
      expect(x).toBeLessThanOrEqual(e.xMax);
      expect(z).toBeGreaterThanOrEqual(e.zMin);
      expect(z).toBeLessThanOrEqual(e.zMax);
    }
  });
});
