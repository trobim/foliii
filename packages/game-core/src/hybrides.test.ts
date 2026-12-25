import { describe, expect, it } from 'vitest';
import {
  CHANCES_HYBRIDE,
  MELANGES_MONDES,
  REPRODUCTION,
  SAUVAGE_DU_MONDE,
  TYPES,
  TYPES_HYBRIDES,
  type TypeId,
} from '@foliii/content';
import {
  avancerFerme,
  chancesBebe,
  creerFerme,
  estHeros,
  migrerFerme,
  peutOffrir,
  recevoirCadeau,
  type Cochon,
  type Ferme,
} from './index';
import { lancerNaissance } from './naissances';

const T0 = 1_000 * 3_600_000;
const SANS_BONUS = { tresContents: false, miniDefi: false };
const HYBRIDES = new Set<TypeId>(TYPES_HYBRIDES.map((t) => t.id));

const cochon = (id: string, type: TypeId, sexe: 'male' | 'femelle', p: Partial<Cochon> = {}) =>
  ({
    id,
    nom: 'Glaçon',
    satiete: 100,
    hydratation: 100,
    bonheur: 100,
    dernierCalinLe: 0,
    type,
    sexe,
    neLe: T0,
    ...p,
  }) satisfies Cochon;

const hybridesDe = (a: TypeId, b: TypeId) =>
  (Object.keys(chancesBebe(a, b, SANS_BONUS)) as TypeId[]).filter((id) => HYBRIDES.has(id));

const DE_LA_FERME = TYPES_HYBRIDES.filter((t) => t.heritage);
const SAUVAGES = Object.values(SAUVAGE_DU_MONDE);
const sauvageDe = (h: (typeof TYPES_HYBRIDES)[number], k = 0) => SAUVAGE_DU_MONDE[h.mondes![k]!];

describe('hybrides', () => {
  it('le sauvage d’un monde et chaque race de la ferme : son hybride, dans les deux sens', () => {
    for (const h of DE_LA_FERME) {
      const s = sauvageDe(h);
      expect(hybridesDe(s, h.heritage!)).toEqual([h.id]);
      expect(hybridesDe(h.heritage!, s)).toEqual([h.id]);
      const p = chancesBebe(s, h.heritage!, SANS_BONUS)[h.id]!;
      const voulue = CHANCES_HYBRIDE[h.rarete as keyof typeof CHANCES_HYBRIDE] / 100;
      // Un peu moins que la chance écrite : le tirage surprise passe avant.
      expect(p).toBeLessThanOrEqual(voulue);
      expect(p).toBeGreaterThan(voulue * 0.9);
    }
  });

  it('deux sauvages de deux mondes : leur mélange, dans les deux sens', () => {
    for (const m of MELANGES_MONDES) {
      expect(hybridesDe(sauvageDe(m), sauvageDe(m, 1))).toEqual([m.id]);
      expect(hybridesDe(sauvageDe(m, 1), sauvageDe(m))).toEqual([m.id]);
    }
  });

  it('Popcorn, Chocolat, Poupi et Mimou comptent comme leur race', () => {
    expect(hybridesDe('popcorn', 'givre')).toEqual(['granite']);
    expect(hybridesDe('chocolat', 'poupi')).toEqual(['bourrasque']);
    expect(hybridesDe('popcorn', 'mimou')).toEqual(['flambeau']);
    expect(hybridesDe('poupi', 'mimou')).toEqual(['vapeur']);
  });

  it('jamais d’hybride sans un copain d’un monde, ni entre deux du même monde', () => {
    const duMonde: TypeId[] = [...SAUVAGES, 'poupi', 'mimou'];
    const autres = TYPES.map((t) => t.id).filter((id) => !duMonde.includes(id));
    for (const a of autres)
      for (const b of autres) expect(hybridesDe(a, b), `${a} ${b}`).toEqual([]);
    for (const s of SAUVAGES) expect(hybridesDe(s, s)).toEqual([]);
    expect(hybridesDe('givre', 'poupi')).toEqual([]);
    expect(hybridesDe('braise', 'mimou')).toEqual([]);
  });

  it('un hybride compte comme sa race ; un mélange ne fait que des bébés de la ferme', () => {
    for (const h of DE_LA_FERME) expect(hybridesDe(h.id, sauvageDe(h))).toEqual([h.id]);
    // Il peut aussi changer de monde : un Granité et une Braise font un Flambeau.
    expect(hybridesDe('granite', 'braise')).toEqual(['flambeau']);
    for (const m of MELANGES_MONDES)
      for (const t of TYPES) {
        expect(hybridesDe(m.id, t.id), `${m.id} ${t.id}`).toEqual([]);
        const total = Object.values(chancesBebe(m.id, t.id, SANS_BONUS)).reduce((a, p) => a + p, 0);
        expect(total).toBeCloseTo(1);
      }
  });

  /** La première graine dont la portée contient un Granité. */
  function fermeAvecGranite(): { ferme: Ferme; bebe: Cochon; maintenant: number } {
    const base = creerFerme(T0);
    const f: Ferme = {
      ...base,
      cochons: [...base.cochons, cochon('givre-1', 'givre', 'femelle', { adopteAu: 'neige' })],
    };
    const maintenant = T0 + REPRODUCTION.gestationMinutes * 60_000 + 1000;
    for (let graine = 1; graine < 50; graine++) {
      const ferme = avancerFerme(
        lancerNaissance(f, ['popcorn', 'givre-1'], true, graine, T0),
        maintenant,
      );
      const bebe = ferme.cochons.find((c) => c.type === 'granite');
      if (bebe) return { ferme, bebe, maintenant };
    }
    throw new Error('aucun Granité en 50 portées');
  }

  it('naît au nid, remplit sa page et son secret, et survit à la sauvegarde', () => {
    const { ferme, bebe } = fermeAvecGranite();
    expect(ferme.carnet.types.granite).toBeGreaterThan(0);
    expect(ferme.carnet.recettes).toContain('givre+americain');
    const relue = migrerFerme(JSON.parse(JSON.stringify(ferme)))!;
    expect(relue.cochons.find((c) => c.id === bebe.id)?.type).toBe('granite');
    expect(relue.carnet.recettes).toContain('givre+americain');
  });

  it('ce n’est pas un héros : il se confie, et un bébé s’offre à un copain', () => {
    const { ferme, bebe, maintenant } = fermeAvecGranite();
    expect(estHeros(bebe)).toBe(false);
    expect(peutOffrir(ferme, bebe.id, maintenant)).toBe(true);
    const cadeau = {
      type: 'bebe' as const,
      cochon: { ...bebe, ageMs: 0 },
    };
    const r = recevoirCadeau(creerFerme(T0), cadeau as never, 'Lulu', 'c1', T0);
    expect('ferme' in r && r.ferme.carnet.types.granite).toBe(1);
  });
});
