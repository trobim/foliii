import { describe, expect, it } from 'vitest';
import { solutions } from './chercher';
import { STOCK } from './infinis';
import { decoder, encoder } from './stock';
import {
  cause,
  eclairer,
  gagne,
  jouer,
  lire,
  niveauDe,
  NIVEAUX,
  posable,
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

describe('les cordes', () => {
  const p = lire({
    carte: ['....', '....', '.o..', '....', '...M'],
    tiroir: ['ciseaux', 'ciseaux'],
    cordes: [
      { clou: [0, 0], vers: [1, 2] },
      { clou: [3, 0], vers: [1, 2] },
    ],
  });
  const gauche = piece('ciseaux', 0, 0);
  const droite = piece('ciseaux', 3, 0);
  it('coupée, l’une laisse le grain se balancer sous l’autre clou', () => {
    expect(suivre(p, [], p.depart)).toBeNull();
    const coupe = suivre(p, [gauche, droite], p.depart)!;
    expect(coupe.quoi).toBe('coupe');
    expect(suivre(p, [gauche, droite], coupe.etat)).toMatchObject({
      quoi: 'balance',
      fin: { x: 3, y: 3 },
    });
  });
  it('l’ordre des coups de ciseaux change tout', () => {
    expect(gagne(p, [gauche, droite], jouer(p, [gauche, droite]))).toBe(true);
    expect(gagne(p, [droite, gauche], jouer(p, [droite, gauche]))).toBe(false);
  });
  it('les ciseaux ne vont que sur une corde, et rien d’autre n’y va', () => {
    expect(posable(p, 'ciseaux', 0, 0)).toBe(true);
    expect(posable(p, 'ciseaux', 2, 3)).toBe(false);
    expect(posable(p, 'miroir', 0, 0)).toBe(false);
  });
});

describe('les poulies', () => {
  const niveau = {
    tiroir: ['poids1', 'poids2', 'poids3'] as const,
    poulies: [{ porte: [2, 3], charge: [0, 1], poids: 2 }] as const,
  };
  const p = lire({ carte: ['....', '....', '....', '.>.j'], ...niveau });
  it('la porte ne monte que si l’autre côté est plus lourd', () => {
    for (const [outil, monte] of [
      ['poids1', false],
      ['poids2', false],
      ['poids3', true],
    ] as const) {
      const pieces = [piece(outil, 0, 1)];
      expect(jouer(p, pieces).levees).toEqual([monte]);
      expect(gagne(p, pieces, jouer(p, pieces))).toBe(monte);
    }
  });
  it('une caisse tombée sur la nacelle la fait descendre avec elle', () => {
    const q = lire({
      carte: ['.....', '.X...', '.....', '.....', '>...j'],
      tiroir: ['ciseaux'],
      cordes: [{ clou: [1, 0], vers: [1, 1] }],
      poulies: [{ porte: [3, 4], charge: [1, 2], poids: 2 }],
    });
    // Tant qu'une corde la tient, elle ne pèse pas.
    expect(jouer(q, []).levees).toEqual([false]);
    expect(jouer(q, [piece('ciseaux', 1, 0)])).toMatchObject({
      levees: [true],
      mobiles: [{ x: 1, y: 3 }],
    });
  });
  it('la glace sous une caisse attachée retient la poulie', () => {
    const q = lire({
      carte: ['....', 'X...', 'g..<', '....', '>..j'],
      tiroir: ['loupe'],
      poulies: [{ porte: [2, 4], charge: [0, 1], poids: 0 }],
    });
    expect(suivre(q, [], q.depart)).toBeNull();
    expect(jouer(q, [piece('loupe', 1, 2)]).levees).toEqual([true]);
  });
});

describe('les niveaux', () => {
  it.each(NIVEAUX.map((n, i) => [i + 1, n] as const))(
    'le niveau %i a une seule solution',
    (_, n) => {
      const p = lire(n);
      expect(p.hauteur).toBeGreaterThanOrEqual(8);
      expect(n.carte.every((l) => l.length === p.largeur)).toBe(true);
      // Rien ne bouge et rien n'est gagné avant de poser un objet.
      expect(suivre(p, [], p.depart)).toBeNull();
      const toutes = solutions(p);
      expect(toutes).toHaveLength(1);
      expect(toutes[0]!.every((q) => posable(p, q.outil, q.x, q.y))).toBe(true);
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

  it('une corde tendue ne traverse aucun obstacle', () => {
    for (const n of NIVEAUX) {
      const p = lire(n);
      const pieces = solutions(p, 1)[0]!;
      for (let e = suivre(p, pieces, p.depart); e; e = suivre(p, pieces, e.etat)) {
        if (e.quoi !== 'balance' || e.fin.x !== e.corde.clou.x) continue;
        const { clou } = e.corde;
        const { y } = e.fin;
        expect(p.murs.some((m) => m.x === clou.x && m.y > clou.y && m.y < y)).toBe(false);
      }
    }
  });
  it('dès qu’il y a une corde ou une poulie, la solution s’en sert', () => {
    for (const n of NIVEAUX) {
      const p = lire(n);
      const fin = jouer(p, solutions(p, 1)[0]!);
      expect(fin.levees.every(Boolean)).toBe(true);
      expect(fin.coupes).toBe(p.cordes.length);
    }
  });
});

describe('les niveaux sans fin', () => {
  const premier = NIVEAUX.length + 1;
  it('le stock se lit et se réécrit pareil, sans doublon', () => {
    expect(STOCK.length).toBeGreaterThanOrEqual(480);
    expect(new Set(STOCK).size).toBe(STOCK.length);
    for (const ligne of STOCK) expect(encoder(decoder(ligne))).toBe(ligne);
  });
  it('après le stock viennent ses reflets, puis il recommence', () => {
    expect(encoder(niveauDe(premier))).toBe(STOCK[0]);
    expect(encoder(niveauDe(premier + STOCK.length))).not.toBe(STOCK[0]);
    expect(encoder(niveauDe(premier + STOCK.length * 2))).toBe(STOCK[0]);
  });
  // Tout le stock est vérifié par `tools/machine/generer.ts` ; ici, un échantillon et son reflet.
  it.each(Array.from({ length: 12 }, (_, i) => i * 41))(
    'le niveau %i du stock a une seule solution, dans les deux sens',
    (i) => {
      for (const n of [premier + i, premier + i + STOCK.length]) {
        const p = lire(niveauDe(n));
        expect(suivre(p, [], p.depart)).toBeNull();
        expect(solutions(p, 3)).toHaveLength(1);
      }
    },
    20_000,
  );
});
