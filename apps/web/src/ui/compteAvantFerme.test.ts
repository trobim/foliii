import { ADRESSE_PORTAIL } from '@foliii/content';
import { expect, it, vi } from 'vitest';
import script from '../../public/farm/compte.js?raw';
import page from '../../farm/index.html?raw';
import { CLE_COMPTE, CLE_ESSAI_SANS_COMPTE } from './compte';

/** Joue le petit script de farm/index.html avec ce stockage ; rend l'adresse où il renvoie. */
function ouvrirFerme(stockage: Record<string, string> | null): string | undefined {
  const replace = vi.fn<(adresse: string) => void>();
  const localStorage = {
    getItem: (cle: string) => {
      if (!stockage) throw new Error('refusé');
      return stockage[cle] ?? null;
    },
  };
  new Function('localStorage', 'document', 'location', script)(
    localStorage,
    { documentElement: { style: {} } },
    { replace },
  );
  return replace.mock.calls[0]?.[0];
}

it('sans compte, la ferme renvoie à la connexion avant de montrer son chargement', () => {
  expect(ouvrirFerme({})).toBe(ADRESSE_PORTAIL);
  expect(ouvrirFerme({ [CLE_COMPTE]: '' })).toBe(ADRESSE_PORTAIL);
  expect(page.indexOf('/farm/compte.js')).toBeGreaterThan(0);
  expect(page.indexOf('/farm/compte.js')).toBeLessThan(page.indexOf('accueil-statique'));
});

it('avec un compte (ou en parcours automatique, ou stockage refusé), la ferme s’ouvre', () => {
  expect(ouvrirFerme({ [CLE_COMPTE]: '{}' })).toBeUndefined();
  expect(ouvrirFerme({ [CLE_ESSAI_SANS_COMPTE]: '1' })).toBeUndefined();
  expect(ouvrirFerme(null)).toBeUndefined();
});
