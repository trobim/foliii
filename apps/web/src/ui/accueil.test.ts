import { describe, expect, it } from 'vitest';
import { essaiSansCompte, CLE_ESSAI_SANS_COMPTE } from './compte';
import { stockageEnMemoire } from './sauvegarde';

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
