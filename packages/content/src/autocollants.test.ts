import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  AUTOCOLLANTS,
  autocollantsDe,
  autocollantsGagnes,
  COURONNE,
  couronneGagnee,
  imageAutocollant,
} from './autocollants';
import { JEUX } from './jeux';

const PUBLIC = fileURLToPath(new URL('../../../apps/web/public', import.meta.url));

describe('autocollants', () => {
  it('chaque jeu en a six, avec ses images', () => {
    for (const { id } of JEUX) {
      expect(autocollantsDe(id), id).toHaveLength(6);
      expect(existsSync(PUBLIC + imageAutocollant(`fond-${id}`)), id).toBe(true);
    }
    expect(AUTOCOLLANTS).toHaveLength(JEUX.length * 6);
    for (const id of [...AUTOCOLLANTS.map((a) => a.id), COURONNE, 'album'])
      expect(existsSync(PUBLIC + imageAutocollant(id)), id).toBe(true);
  });

  it('se gagnent quand la mesure atteint le but', () => {
    const ids = (niveaux: number) => autocollantsGagnes('machine', { niveaux }).map((a) => a.id);
    expect(ids(2)).toEqual([]);
    expect(ids(3)).toEqual(['machine-1']);
    expect(ids(10)).toEqual(['machine-1', 'machine-2', 'machine-3']);
    // Un jeu jamais ouvert ne donne rien.
    expect(autocollantsGagnes('farm', {})).toEqual([]);
  });

  it('un de chaque jeu, n’importe lequel, donne la couronne', () => {
    const gagnes = new Set(JEUX.map(({ id }, i) => `${id}-${(i % 6) + 1}`));
    expect(couronneGagnee(gagnes)).toBe(true);
    gagnes.delete('pop-3');
    expect(couronneGagnee(gagnes)).toBe(false);
  });
});
