import { describe, expect, it } from 'vitest';
import { CHANCES_HYBRIDE, REPRODUCTION, TYPES, TYPES_HYBRIDES, type TypeId } from '@foliii/content';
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

describe('hybrides Neige × Prairie', () => {
  it('un Givre et chaque race de la ferme : son hybride, dans les deux sens', () => {
    for (const h of TYPES_HYBRIDES) {
      expect(hybridesDe('givre', h.heritage!)).toEqual([h.id]);
      expect(hybridesDe(h.heritage!, 'givre')).toEqual([h.id]);
      const p = chancesBebe('givre', h.heritage!, SANS_BONUS)[h.id]!;
      const voulue = CHANCES_HYBRIDE[h.rarete as keyof typeof CHANCES_HYBRIDE] / 100;
      // Un peu moins que la chance écrite : le tirage surprise passe avant.
      expect(p).toBeLessThanOrEqual(voulue);
      expect(p).toBeGreaterThan(voulue * 0.9);
    }
  });

  it('Popcorn, Chocolat et Poupi comptent comme leur race', () => {
    expect(hybridesDe('popcorn', 'givre')).toEqual(['granite']);
    expect(hybridesDe('chocolat', 'poupi')).toEqual(['bourrasque']);
  });

  it('jamais d’hybride sans la Neige, ni entre deux hybrides, ni entre deux Givre', () => {
    const autres = TYPES.map((t) => t.id).filter((id) => id !== 'givre' && id !== 'poupi');
    for (const a of autres)
      for (const b of autres) expect(hybridesDe(a, b), `${a} ${b}`).toEqual([]);
    expect(hybridesDe('givre', 'givre')).toEqual([]);
    expect(hybridesDe('givre', 'poupi')).toEqual([]);
  });

  it('un hybride et un Givre d’une autre famille redonnent le même hybride', () => {
    for (const h of TYPES_HYBRIDES) expect(hybridesDe(h.id, 'givre')).toEqual([h.id]);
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
