import { describe, expect, it } from 'vitest';
import { solutions } from './chercher';
import {
  cause,
  eclairer,
  gagne,
  jouer,
  libre,
  lire,
  NIVEAUX,
  reste,
  suivre,
  type Piece,
} from './index';

const piece = (outil: Piece['outil'], x: number, y: number, sens: Piece['sens'] = '/'): Piece => ({
  outil,
  x,
  y,
  sens,
});
const tiroir = ['miroir', 'prisme', 'loupe', 'rouge', 'bleu'] as const;

describe('la lumière', () => {
  it('tourne sur un miroir et fait sauter un grain jaune', () => {
    const p = lire({ carte: ['..j', '...', '>..'], tiroir });
    expect(gagne(p, [], p.depart)).toBe(false);
    expect(gagne(p, [piece('miroir', 2, 2)], p.depart)).toBe(true);
    expect(gagne(p, [piece('miroir', 2, 2, '\\')], p.depart)).toBe(false);
  });
  it('se sépare en trois dans le prisme : rouge à gauche, jaune tout droit, bleu à droite', () => {
    const p = lire({ carte: ['.r.', '>.j', '.b.'], tiroir });
    expect(gagne(p, [piece('prisme', 1, 1)], p.depart)).toBe(true);
  });
  it('prend la couleur du verre, et un autre verre l’arrête', () => {
    const p = lire({ carte: ['>..r'], tiroir });
    expect(gagne(p, [piece('rouge', 1, 0)], p.depart)).toBe(true);
    expect(gagne(p, [piece('rouge', 1, 0), piece('bleu', 2, 0)], p.depart)).toBe(false);
    expect(cause(p, [], p.depart)).toBe('couleur');
  });
  it('entre dans un trou et sort de son jumeau', () => {
    const p = lire({ carte: ['>1.', '...', '1.j'], tiroir });
    expect(gagne(p, [], p.depart)).toBe(true);
  });
  it('ne tourne pas sans fin entre des miroirs', () => {
    const p = lire({ carte: ['...', '>..', '...'], tiroir });
    const carre = [
      piece('prisme', 1, 1),
      piece('miroir', 1, 0, '/'),
      piece('miroir', 2, 0, '\\'),
      piece('miroir', 2, 1, '/'),
    ];
    expect(eclairer(p, carre).rayons.length).toBeLessThan(20);
  });
});

describe('la glace et les chutes', () => {
  const p = lire({ carte: ['..o.', '>.g.', '....', '..M.'], tiroir });
  it('ne fond que sous la loupe', () => {
    expect(suivre(p, [], { ...p.depart, mobiles: [] })).toBeNull();
    expect(suivre(p, [piece('loupe', 1, 1)], p.depart)?.quoi).toBe('fond');
  });
  it('un grain glisse sur un miroir jusqu’à la marmite', () => {
    const q = lire({ carte: ['.o.', '.g<', '...', '..M'], tiroir });
    const pieces = [piece('miroir', 1, 2, '\\')];
    expect(gagne(q, pieces, jouer(q, pieces))).toBe(false);
    const libreDeTomber = { ...q.depart, glaces: [] };
    expect(suivre(q, pieces, libreDeTomber)).toMatchObject({
      quoi: 'tombe',
      chemin: [
        { x: 1, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
        { x: 2, y: 3 },
      ],
    });
  });
});

describe('les niveaux', () => {
  it.each(NIVEAUX.map((n, i) => [i + 1, n] as const))(
    'le niveau %i a une seule solution',
    (_, n) => {
      const p = lire(n);
      expect(n.carte).toHaveLength(8);
      expect(n.carte.every((l) => l.length === 6)).toBe(true);
      // Rien ne bouge et rien n'est gagné avant de poser un objet.
      expect(suivre(p, [], p.depart)).toBeNull();
      const toutes = solutions(p);
      expect(toutes).toHaveLength(1);
      expect(toutes[0]!.every((q) => libre(p, q.x, q.y))).toBe(true);
      expect(reste(p, []).length).toBeGreaterThanOrEqual(toutes[0]!.length);
    },
  );

  it('les trous jumeaux servent là où ils sont', () => {
    for (const n of NIVEAUX.filter((q) => q.carte.join('').includes('1')))
      for (const autre of ['.', '#']) {
        const carte = n.carte.map((l) => l.replace(/1/g, autre));
        expect(solutions(lire({ ...n, carte }), 1)).toHaveLength(0);
      }
  });
});
