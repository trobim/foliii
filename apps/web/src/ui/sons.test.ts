import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import type { Evenement, Message } from '@foliii/game-core';
import { SONS, sonDeLAction, sonDesEvenements } from './sons';

const m: Message = { groupe: 'carnet', cle: 'complet', valeurs: {} };

describe('sons (J2+)', () => {
  it('crunch quand on nourrit, glou glou quand on donne à boire, rien après un refus', () => {
    const nourrir = { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' } as const;
    expect(sonDeLAction(nourrir, { ok: true })).toBe('crunch');
    expect(sonDeLAction({ type: 'eau', cochonId: 'popcorn' }, { ok: true })).toBe('glouglou');
    expect(sonDeLAction(nourrir, { ok: false })).toBeNull();
    expect(sonDeLAction({ type: 'calin', cochonId: 'popcorn' }, { ok: true })).toBeNull();
  });

  it('petit cri à la naissance (avant le courrier), carillon pour la carte postale', () => {
    const naissance: Evenement = {
      type: 'naissance',
      parents: ['popcorn', 'chocolat'],
      bebes: ['bebe-1'],
      message: m,
    };
    const carte: Evenement = {
      type: 'cartePostale',
      cochonId: 'bebe-2',
      carte: 'titicaca',
      message: m,
    };
    expect(sonDesEvenements([carte, naissance])).toBe('cri');
    expect(sonDesEvenements([carte])).toBe('courrier');
    expect(sonDesEvenements([])).toBeNull();
  });

  it('chaque son a son fichier, petit (moins de 30 Ko), et un volume doux', () => {
    for (const { fichier, volume } of Object.values(SONS)) {
      const chemin = new URL(`../../public${fichier}`, import.meta.url);
      expect(existsSync(chemin)).toBe(true);
      expect(statSync(chemin).size).toBeLessThan(30_000);
      expect(volume).toBeGreaterThan(0);
      expect(volume).toBeLessThanOrEqual(0.7);
    }
  });
});
