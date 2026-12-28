import { describe, expect, it } from 'vitest';
import { defaut, demonter, ecrire, OUTILS_MAX, remonter, resout } from './atelier';

/** Un miroir puis un prisme, trois grains. */
const BON = ['......', '>..\\..', '....#.', '#.....', 'b..p.r', '......', '..#j..', '......'];
const VIDE = BON.map(() => '......');

describe('le casse-tête inventé', () => {
  it('se démonte pour l’ami, puis se remonte', () => {
    const { plateau, pieces } = demonter(BON);
    expect(plateau.tiroir).toEqual(['miroir', 'prisme']);
    expect(plateau.grains).toHaveLength(3);
    expect(pieces).toContainEqual({ outil: 'miroir', sens: '\\', x: 3, y: 1 });
    expect(remonter(BON, pieces)).toEqual(BON);
    expect(remonter(BON, []).join('')).not.toMatch(/[/\\pRB]/);
  });

  it('dit ce qui manque avant de partir', () => {
    expect(defaut(VIDE)).toBe('torche');
    expect(defaut(ecrire(VIDE, 0, 0, '>'))).toBe('grain');
    expect(defaut(ecrire(BON, 3, 1, '.'))).toBe('eteint');
    // La lumière va droit au grain : un miroir posé à côté n'y change rien.
    expect(defaut(['>..j./', ...VIDE.slice(1)])).toBe('facile');
    expect(defaut(['p'.repeat(OUTILS_MAX), ...BON.slice(1)])).toBe('trop');
    expect(defaut(BON)).toBeNull();
  });

  it('n’accepte qu’une vraie réponse', () => {
    expect(resout(BON, BON)).toBe(true);
    expect(resout(BON, remonter(BON, []))).toBe(false);
    // Un objet qu'on ne lui a pas donné, un grain déplacé, une caisse retirée.
    expect(resout(BON, ecrire(BON, 0, 0, '/'))).toBe(false);
    expect(resout(BON, ecrire(ecrire(BON, 0, 4, '.'), 1, 4, 'b'))).toBe(false);
    expect(resout(BON, ecrire(BON, 4, 2, '.'))).toBe(false);
  });

  it('accepte une autre solution que celle de l’inventeur', () => {
    const deux = ['>....\\', '......', 'j..../', ...VIDE.slice(3)];
    const autre = ['>\\....', '......', 'j/....', ...VIDE.slice(3)];
    expect(defaut(deux)).toBeNull();
    expect(resout(deux, autre)).toBe(true);
  });
});
