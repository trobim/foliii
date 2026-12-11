import { describe, expect, it } from 'vitest';
import { FermeSchema, FermeV1Schema, SanteSchema } from './index';

it('valide une réponse de santé', () => {
  expect(
    SanteSchema.parse({ ok: true, jeu: 'Guinea Pig Foliii', version: 'abc', env: 'preview' }).env,
  ).toBe('preview');
  expect(() => SanteSchema.parse({ ok: false })).toThrow();
});

const besoins = { satiete: 72.5, hydratation: 80, bonheur: 64.25, dernierCalinLe: 0 };

describe('FermeV1Schema (ancienne sauvegarde)', () => {
  const ferme = {
    version: 1,
    creeLe: 1_000,
    majLe: 2_000,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: 2_000,
    visites: 1,
    cochons: [
      { id: 'mimou', nom: 'Mimou', ...besoins },
      { id: 'poupi', nom: 'Poupi', ...besoins },
    ],
  };
  it('relit une v1, refuse une v2', () => {
    expect(FermeV1Schema.parse(ferme)).toEqual(ferme);
    expect(FermeV1Schema.safeParse({ ...ferme, version: 2 }).success).toBe(false);
  });
});

describe('FermeSchema (v2)', () => {
  const popcorn = {
    id: 'popcorn',
    nom: 'Popcorn',
    ...besoins,
    type: 'popcorn',
    sexe: 'male',
    neLe: 1_000,
  };
  const chocolat = {
    ...popcorn,
    id: 'chocolat',
    nom: 'Chocolat',
    type: 'chocolat',
    sexe: 'femelle',
  };
  const bebe = {
    ...popcorn,
    id: 'bebe-1',
    nom: 'Biscotte',
    type: 'couronne',
    parents: ['popcorn', 'chocolat'],
    pauseJusquA: 5_000,
    nomDonne: true,
  };
  const ferme = {
    version: 2,
    creeLe: 1_000,
    majLe: 2_000,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: 2_000,
    visites: 1,
    cochons: [popcorn, chocolat, bebe],
    carnet: { types: { popcorn: 1, chocolat: 1, couronne: 1 }, recettes: ['americain+abyssin'] },
    nid: {
      parents: ['popcorn', 'chocolat'],
      debut: 2_000,
      finPrevue: 182_000,
      bonusMiniDefi: true,
      tresContents: false,
      graine: -12,
    },
    prochainId: 2,
  };

  it('relit une sauvegarde valide', () => {
    expect(FermeSchema.parse(ferme)).toEqual(ferme);
    expect(FermeSchema.parse({ ...ferme, nid: null }).nid).toBeNull();
  });

  it('retire les champs inconnus', () => {
    expect(FermeSchema.parse({ ...ferme, intrus: 1 })).toEqual(ferme);
  });

  it('refuse une sauvegarde abîmée', () => {
    const abimees: unknown[] = [
      null,
      'ferme',
      {},
      { ...ferme, version: 1 },
      { ...ferme, proprete: 101 },
      { ...ferme, proprete: -1 },
      { ...ferme, champignons: -1 },
      { ...ferme, champignons: 1.5 },
      { ...ferme, visites: 0 },
      { ...ferme, majLe: Number.NaN },
      { ...ferme, cochons: 'aucun' },
      { ...ferme, cochons: [{ ...popcorn, satiete: 120 }] },
      { ...ferme, cochons: [{ ...popcorn, bonheur: '50' }] },
      { ...ferme, cochons: [{ ...popcorn, nom: undefined }] },
      { ...ferme, cochons: [{ ...popcorn, sexe: 'autre' }] },
      { ...ferme, cochons: [{ ...popcorn, type: '' }] },
      { ...ferme, cochons: [{ ...bebe, parents: ['popcorn'] }] },
      { ...ferme, cochons: [popcorn, popcorn] },
      { ...ferme, carnet: { types: { popcorn: -1 }, recettes: [] } },
      { ...ferme, carnet: { types: {} } },
      { ...ferme, prochainId: 0 },
      { ...ferme, nid: { ...ferme.nid, parents: ['popcorn', 'fantome'] } },
      { ...ferme, nid: { ...ferme.nid, graine: 1.5 } },
    ];
    for (const a of abimees) expect(FermeSchema.safeParse(a).success).toBe(false);
  });
});
