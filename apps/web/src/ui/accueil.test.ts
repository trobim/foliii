import { describe, expect, it } from 'vitest';
import { TEXTES } from '@foliii/content';
import { essaiSansCompte, CLE_ESSAI_SANS_COMPTE } from './compte';
import { pourcentAccueil } from './Accueil';
import { stockageEnMemoire } from './sauvegarde';

describe('écran d’accueil', () => {
  it('la barre n’est jamais vide, jamais pleine avant la fin', () => {
    expect(pourcentAccueil(false, 0, 0)).toBe(5);
    expect(pourcentAccueil(false, 1, 4)).toBe(5);
    expect(pourcentAccueil(false, 42.4, 4)).toBe(42);
    expect(pourcentAccueil(false, 100, 4)).toBe(99);
    expect(pourcentAccueil(true, 10, 4)).toBe(100);
  });

  it('« Jouer » tient en un mot', () => {
    expect(TEXTES.compte.accueil.jouer).toMatch(/^\p{L}+$/u);
  });
});

describe('essai sans compte (parcours automatiques)', () => {
  it('seulement avec la clé posée à « 1 »', () => {
    const s = stockageEnMemoire();
    expect(essaiSansCompte(s)).toBe(false);
    s.setItem(CLE_ESSAI_SANS_COMPTE, 'oui');
    expect(essaiSansCompte(s)).toBe(false);
    s.setItem(CLE_ESSAI_SANS_COMPTE, '1');
    expect(essaiSansCompte(s)).toBe(true);
  });
});
