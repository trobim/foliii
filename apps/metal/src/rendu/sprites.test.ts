import { describe, expect, it } from 'vitest';
import { NIVEAUX_METAL } from '@foliii/protocol';
import { NIVEAUX } from '../regles';
import { feuillesDe } from './sprites';

describe('les dessins d’un niveau', () => {
  it('viennent avec ceux des légumes et des armes des autres niveaux', () => {
    // Piment et oignon de la serre, ail de la grotte ; au volcan, le poireau du supermarché.
    expect([...feuillesDe('frigo')].sort()).toEqual(['commune', 'frigo', 'grotte', 'serre']);
    expect(feuillesDe('volcan')).toContain('frigo');
    expect(feuillesDe('volcan')).toContain('grotte');
    expect(feuillesDe('volcan')).toContain('serre');
  });

  it('ne chargent rien de trop au début', () => {
    expect([...feuillesDe('potager')]).toEqual(['commune']);
  });

  it('existent pour tous les légumes de tous les niveaux', () => {
    for (const n of NIVEAUX_METAL) if (n in NIVEAUX) expect(() => feuillesDe(n)).not.toThrow();
  });
});
