import { describe, expect, it } from 'vitest';
import { DELAI_DOUBLE_APPUI, estDoubleAppui } from './doubleAppui';

describe('double appui sur un cochon d’Inde (referme sa fiche)', () => {
  it('deux appuis rapides sur le même cochon : double appui', () => {
    expect(estDoubleAppui({ id: 'mimou', t: 1000 }, 'mimou', 1200)).toBe(true);
    expect(estDoubleAppui({ id: 'mimou', t: 1000 }, 'mimou', 1000 + DELAI_DOUBLE_APPUI)).toBe(true);
  });

  it('trop lent, autre cochon ou premier appui : pas de double appui', () => {
    expect(estDoubleAppui({ id: 'mimou', t: 1000 }, 'mimou', 1001 + DELAI_DOUBLE_APPUI)).toBe(
      false,
    );
    expect(estDoubleAppui({ id: 'mimou', t: 1000 }, 'poupi', 1100)).toBe(false);
    expect(estDoubleAppui(null, 'mimou', 1100)).toBe(false);
  });
});
