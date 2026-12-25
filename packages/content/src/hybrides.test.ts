import { describe, expect, it } from 'vitest';
import {
  CHANCES_HYBRIDE,
  MANTEAUX,
  MELANGES_MONDES,
  RECETTES,
  RECETTES_HYBRIDES,
  SAUVAGE_DU_MONDE,
  TEXTES_HYBRIDES,
  TYPES,
  TYPES_HYBRIDES,
  type MondeId,
} from './index';

const type = (id: string) => TYPES.find((t) => t.id === id)!;

const MONDES_IDS = Object.keys(SAUVAGE_DU_MONDE) as MondeId[];
const DE_LA_FERME = TYPES_HYBRIDES.filter((t) => t.heritage);

describe('hybrides monde × ferme', () => {
  it.each(MONDES_IDS)('%s : chaque race de la ferme a son hybride, et un seul', (monde) => {
    const races = TYPES.filter((t) => t.source === 'naissance').map((t) => t.id);
    const ici = DE_LA_FERME.filter((t) => t.origine === monde);
    expect(ici.map((t) => t.heritage).sort()).toEqual([...races].sort());
    for (const h of ici) expect(h.mondes).toEqual([monde]);
  });

  it('un hybride garde le poil de sa race et n’est jamais plus courant qu’elle', () => {
    const ordre = ['commun', 'peu-commun', 'rare', 'epique', 'legendaire'];
    for (const h of DE_LA_FERME) {
      const race = type(h.heritage!);
      const poil = ({ duvet, rosettes, couronne, frise }: typeof h.visuel) => ({
        duvet,
        rosettes,
        couronne,
        frise,
      });
      expect(poil(h.visuel), h.id).toEqual(poil(race.visuel));
      expect(h.nourriturePreferee, h.id).toBe(race.nourriturePreferee);
      expect(ordre.indexOf(h.rarete), h.id).toBeGreaterThanOrEqual(ordre.indexOf(race.rarete));
      expect(h.source).toBe('hybride');
    }
  });
});

describe('mélanges de deux mondes', () => {
  it('un par duo de mondes, sous le cadenas du monde qui s’ouvre en dernier', () => {
    const duos = MONDES_IDS.flatMap((a, i) => MONDES_IDS.slice(i + 1).map((b) => [a, b]));
    expect(MELANGES_MONDES.map((t) => t.mondes)).toEqual(expect.arrayContaining(duos));
    expect(MELANGES_MONDES).toHaveLength(duos.length);
    for (const t of MELANGES_MONDES) {
      expect(t.origine, t.id).toBe(t.mondes![1]);
      expect(t.heritage, t.id).toBeUndefined();
      expect(t.rarete).toBe('legendaire');
    }
  });
});

describe('tous les hybrides', () => {
  it('un secret du carnet chacun : le sauvage du monde + sa race, ou deux sauvages', () => {
    for (const h of TYPES_HYBRIDES) {
      const r = RECETTES.filter((x) => x.resultat === h.id);
      expect(r, h.id).toHaveLength(1);
      const [a, b] = h.mondes!;
      const autre = b ? SAUVAGE_DU_MONDE[b] : h.heritage;
      expect(r[0]!.parents).toEqual([SAUVAGE_DU_MONDE[a!], autre]);
      expect(r[0]!.chance).toBe(
        b ? CHANCES_HYBRIDE.melange : CHANCES_HYBRIDE[h.rarete as keyof typeof CHANCES_HYBRIDE],
      );
    }
    expect(RECETTES_HYBRIDES).toHaveLength(TYPES_HYBRIDES.length);
    // Deux secrets ne demandent jamais le même duo.
    const duos = RECETTES.map((r) => [...r.parents].sort().join('+'));
    expect(new Set(duos).size).toBe(duos.length);
  });

  it('noms tous différents, aussi courts que leur page et que l’indice', () => {
    expect(new Set(TYPES.map((t) => t.nom)).size).toBe(TYPES.length);
    for (const h of TYPES_HYBRIDES) expect(h.particularite.length, h.id).toBeLessThanOrEqual(70);
    const { indice, indiceMelange, monde } = TEXTES_HYBRIDES;
    const noms = Object.values(monde);
    for (const a of noms) {
      expect(indice.replace('{monde}', a).length).toBeLessThanOrEqual(70);
      for (const b of noms)
        expect(
          indiceMelange.replace('{monde}', a).replace('{autre}', b).length,
        ).toBeLessThanOrEqual(70);
    }
    expect(Object.keys(MANTEAUX).sort()).toEqual([...MONDES_IDS].sort());
  });
});
