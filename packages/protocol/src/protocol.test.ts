import { describe, expect, it } from 'vitest';
import { FermeSchema, SanteSchema } from './index';

it('valide une réponse de santé', () => {
  expect(
    SanteSchema.parse({ ok: true, jeu: 'Guinea Pig Foliii', version: 'abc', env: 'preview' }).env,
  ).toBe('preview');
  expect(() => SanteSchema.parse({ ok: false })).toThrow();
});

describe('FermeSchema', () => {
  const cochon = {
    id: 'mimou',
    nom: 'Mimou',
    satiete: 72.5,
    hydratation: 80,
    bonheur: 64.25,
    dernierCalinLe: 0,
  };
  const ferme = {
    version: 1,
    creeLe: 1_000,
    majLe: 2_000,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: 2_000,
    visites: 1,
    cochons: [cochon, { ...cochon, id: 'poupi', nom: 'Poupi' }],
  };

  it('relit une sauvegarde valide', () => {
    expect(FermeSchema.parse(ferme)).toEqual(ferme);
  });

  it('retire les champs inconnus', () => {
    expect(FermeSchema.parse({ ...ferme, intrus: 1 })).toEqual(ferme);
  });

  it('refuse une sauvegarde abîmée', () => {
    const abimees: unknown[] = [
      null,
      'ferme',
      {},
      { ...ferme, version: 2 },
      { ...ferme, proprete: 101 },
      { ...ferme, proprete: -1 },
      { ...ferme, champignons: -1 },
      { ...ferme, champignons: 1.5 },
      { ...ferme, visites: 0 },
      { ...ferme, majLe: Number.NaN },
      { ...ferme, cochons: 'aucun' },
      { ...ferme, cochons: [{ ...cochon, satiete: 120 }] },
      { ...ferme, cochons: [{ ...cochon, bonheur: '50' }] },
      { ...ferme, cochons: [{ ...cochon, nom: undefined }] },
      { ...ferme, cochons: [cochon, cochon] },
    ];
    for (const a of abimees) expect(FermeSchema.safeParse(a).success).toBe(false);
  });
});
