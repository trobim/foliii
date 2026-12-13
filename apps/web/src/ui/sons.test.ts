import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import type { Action, Evenement, Message } from '@foliii/game-core';
import {
  LISTE_MUSIQUES,
  MUSIQUES,
  MUSIQUE_PAR_DEFAUT,
  SONS,
  bornerVolume,
  estMusique,
  sonDeLAction,
  sonDesEvenements,
} from './sons';

const m: Message = { groupe: 'carnet', cle: 'complet', valeurs: {} };

describe('sons (J2+)', () => {
  it('crunch quand on nourrit, glou glou quand on donne à boire, rien après un refus', () => {
    const nourrir = { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' } as const;
    expect(sonDeLAction(nourrir, { ok: true })).toBe('crunch');
    expect(sonDeLAction({ type: 'eau', cochonId: 'popcorn' }, { ok: true })).toBe('glouglou');
    expect(sonDeLAction(nourrir, { ok: false })).toBeNull();
    expect(sonDeLAction({ type: 'nettoyer' }, { ok: true })).toBe('balai');
    expect(
      sonDeLAction({ type: 'nommer', cochonId: 'popcorn', nom: 'Nougat' }, { ok: true }),
    ).toBeNull();
  });

  it('couic couic pour une friandise ou une envie satisfaite, ronron pour un câlin', () => {
    const champi = {
      type: 'nourrir',
      cochonId: 'popcorn',
      nourriture: 'champignons-exotiques',
    } as const;
    const foin = { type: 'nourrir', cochonId: 'popcorn', nourriture: 'foin' } as const;
    const envie: Message = { groupe: 'marche', cle: 'envies.satisfaite', valeurs: {} };
    expect(sonDeLAction(champi, { ok: true })).toBe('couic');
    expect(sonDeLAction(foin, { ok: true, message: envie })).toBe('couic');
    expect(sonDeLAction(foin, { ok: true, message: m })).toBe('crunch');
    expect(sonDeLAction({ type: 'calin', cochonId: 'popcorn' }, { ok: true })).toBe('ronron');
    expect(sonDeLAction({ type: 'calin', cochonId: 'popcorn' }, { ok: false })).toBeNull();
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

  it('petits sons des gestes : acheter, confier, récompense, poser', () => {
    expect(sonDeLAction({ type: 'acheter', achat: 'mangeoire' } as Action, { ok: true })).toBe(
      'piece',
    );
    expect(sonDeLAction({ type: 'recompenseQuete' }, { ok: true })).toBe('bravo');
    expect(sonDeLAction({ type: 'recompenseQuete' }, { ok: false })).toBeNull();
    const poser = {
      type: 'deplacerObjet',
      objet: 'foin',
      vers: { i: 1, j: 1 },
      rotation: 0,
    } as Action;
    expect(sonDeLAction(poser, { ok: true })).toBe('pose');
  });

  it('la musique par défaut est la première du choix, « Aucune » reste possible', () => {
    expect(MUSIQUE_PAR_DEFAUT).toBe(LISTE_MUSIQUES[0]);
    expect(LISTE_MUSIQUES).toHaveLength(4);
    expect(estMusique('fatCat')).toBe(true);
    expect(estMusique('toString')).toBe(false);
    expect(estMusique(null)).toBe(false);
  });

  it('un volume de réglage reste entre 0 et 1, 1 par défaut', () => {
    expect(bornerVolume(0.4)).toBe(0.4);
    expect(bornerVolume(3)).toBe(1);
    expect(bornerVolume(-1)).toBe(0);
    expect(bornerVolume(undefined)).toBe(1);
    expect(bornerVolume('x')).toBe(1);
  });

  it('chaque musique a son fichier (moins de 2 Mo) et un volume bas', () => {
    for (const { fichier, volume } of Object.values(MUSIQUES)) {
      const chemin = new URL(`../../public${fichier}`, import.meta.url);
      expect(existsSync(chemin)).toBe(true);
      expect(statSync(chemin).size).toBeLessThan(2_000_000);
      expect(volume).toBeLessThanOrEqual(0.35);
    }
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

describe('préchargement des petits sons (accueil)', () => {
  it('sons coupés : rien à charger, la barre ne les attend pas', async () => {
    const { prechargerSons } = await import('./sons');
    const appels: [number, number][] = [];
    prechargerSons(0, (c, t) => appels.push([c, t]));
    expect(appels).toEqual([[0, 0]]);
  });
});
