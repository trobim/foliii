import { describe, expect, it } from 'vitest';
import type { Stockage } from '@foliii/navigateur/compte';
import { fusionnerCannon } from '@foliii/protocol';
import { Compte, depuisCompte, versCompte } from './compte';
import { DEBUT, acheter, noter, type Progression } from './regles';

const memoire = (depart: Record<string, string> = {}): Stockage => {
  const m = new Map(Object.entries(depart));
  return { getItem: (c) => m.get(c) ?? null, setItem: (c, v) => void m.set(c, v) };
};
const jamais = (() => Promise.reject(new Error('pas de réseau'))) as typeof fetch;
const avancee = (): Progression => {
  let p = DEBUT;
  for (const n of [1, 2, 3]) [p] = noter(p, n, 3);
  return acheter(p, 'murs');
};

describe('la sauvegarde', () => {
  it('fait l’aller-retour sans rien perdre, pièces dépensées comprises', () => {
    const p = avancee();
    expect(p.ameliorations.murs).toBe(1);
    expect(depuisCompte(versCompte(p))).toEqual(p);
  });
  it('se retrouve à la prochaine ouverture', () => {
    const s = memoire();
    new Compte(s, jamais).garder(avancee());
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('reprend une partie de la première version', () => {
    const s = memoire({ 'popcorn-cannon.progression': JSON.stringify(avancee()) });
    expect(new Compte(s, jamais).progression).toEqual(avancee());
    expect(new Compte(s, jamais).progression).toEqual(avancee());
  });
  it('une sauvegarde abîmée ne bloque pas le jeu', () => {
    const s = memoire({ 'popcorn-cannon.sauvegarde.appareil': '{oups' });
    expect(new Compte(s, jamais).progression).toEqual(DEBUT);
  });
  it('deux appareils : le meilleur de chacun, jamais de pièces en dette', () => {
    const [plus] = noter(DEBUT, 1, 1);
    const m = depuisCompte(fusionnerCannon(versCompte(avancee()), versCompte(plus)));
    expect(m.niveau).toBe(4);
    expect(m.etoiles[1]).toBe(3);
    expect(m.pieces).toBeGreaterThanOrEqual(0);
  });
});
