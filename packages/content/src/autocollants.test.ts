import { describe, expect, it } from 'vitest';
import { AUTOCOLLANTS, autocollantsDe, autocollantsGagnes, couronneGagnee } from './autocollants';
import { JEUX } from './jeux';

describe('autocollants', () => {
  it('chaque jeu en a six', () => {
    for (const { id } of JEUX) expect(autocollantsDe(id), id).toHaveLength(6);
    expect(AUTOCOLLANTS).toHaveLength(JEUX.length * 6);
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
