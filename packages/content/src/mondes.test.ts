import { describe, expect, it } from 'vitest';
import { MONDES_AVENTURE_IDS, TEXTES_MONDES } from './mondes';
import { TEXTES_JEUX_ESPACE } from './espace';
import { TEXTES_JEUX_JUNGLE } from './jungle';
import { TEXTES_JEUX_VOLCAN } from './volcan';

const textes = (x: unknown): string[] =>
  typeof x === 'string'
    ? [x]
    : typeof x === 'object' && x !== null
      ? Object.values(x).flatMap(textes)
      : [];

describe('textes des mondes', () => {
  it.each(MONDES_AVENTURE_IDS)('monde %s : des phrases courtes, sans émoji', (id) => {
    for (const t of textes(TEXTES_MONDES[id])) {
      expect(t.length, t).toBeLessThanOrEqual(75);
      expect(t).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('les consignes des jeux tiennent en 50 caractères', () => {
    for (const t of textes([TEXTES_JEUX_VOLCAN, TEXTES_JEUX_JUNGLE, TEXTES_JEUX_ESPACE]))
      expect(t.length, t).toBeLessThanOrEqual(50);
  });
});
