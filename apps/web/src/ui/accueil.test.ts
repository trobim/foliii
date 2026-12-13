import { describe, expect, it } from 'vitest';
import { TEXTES } from '@foliii/content';
import { essaiSansCompte, CLE_ESSAI_SANS_COMPTE } from './compte';
import { stockageEnMemoire } from './sauvegarde';

describe('écran d’accueil', () => {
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
