import type { Niveau } from './types';

/** Trouvés par recherche (`chercher.ts`) puis choisis ; chacun a une seule solution. */
export const NIVEAUX: readonly Niveau[] = [
  // Un miroir.
  {
    carte: ['#.....', '...j..', '#.....', '....#.', '>.....', '......', '.#...#', '......'],
    tiroir: ['miroir'],
  },
  // Deux miroirs.
  {
    carte: ['......', '>.#...', '...#..', '..#...', '......', '....#.', '..#.#.', '..j.#.'],
    tiroir: ['miroir', 'miroir'],
  },
  // La loupe fait fondre la glace, le miroir sert aussi de toboggan.
  {
    carte: ['##o...', '#.g.##', '.#...#', '......', '#....#', '.....#', '.....<', '#.#M..'],
    tiroir: ['miroir', 'loupe'],
  },
  // Le bon verre.
  {
    carte: ['..#..#', '>..#..', '.r...#', '..#...', '.....#', '....#.', '......', '.#...#'],
    tiroir: ['miroir', 'miroir', 'rouge', 'bleu'],
  },
  // Le miroir sert aussi de toboggan, deux fois.
  {
    carte: ['...##.', '...#..', '..#...', '#.....', '..#o..', '.##g..', '>...#.', '#M..##'],
    tiroir: ['miroir', 'miroir', 'loupe'],
  },
  // Le prisme sépare les couleurs.
  {
    carte: ['##....', '......', '>.#...', 'b..r..', '#.j..#', '#.....', '#.....', '......'],
    tiroir: ['prisme', 'miroir', 'miroir'],
  },
  // Une caisse tombe aussi.
  {
    carte: ['.#...#', '#o..#.', '#g....', '....#X', '.....g', '...#.<', '#...#.', '#.M.##'],
    tiroir: ['miroir', 'miroir', 'miroir', 'loupe'],
  },
  // Prisme et trois miroirs.
  {
    carte: ['j....#', '..##..', '.....b', '.....<', '..#.#.', '##...r', '...#..', '.#....'],
    tiroir: ['prisme', 'miroir', 'miroir', 'miroir'],
  },
  // Les trous jumeaux.
  {
    carte: ['....#.', '......', '..1j.#', '#...#.', '>.r..b', '..#..#', '.##...', '...1.#'],
    tiroir: ['prisme', 'miroir', 'miroir', 'miroir'],
  },
  // Tout à la fois, vu de face.
  {
    carte: ['......', 'X#..#.', 'g#.#o.', '##.#g.', '.#...<', '.#...#', '..#...', '...M.#'],
    tiroir: ['miroir', 'miroir', 'miroir', 'loupe'],
  },
  // La première corde : laquelle couper d’abord ?
  {
    carte: ['..#..#', '.....#', '......', '.o....', '.#...#', '......', '..#...', '###.M.'],
    tiroir: ['ciseaux', 'ciseaux'],
    cordes: [
      { clou: [0, 0], vers: [1, 3] },
      { clou: [4, 0], vers: [1, 3] },
    ],
  },
  // Une corde et un toboggan.
  {
    carte: ['.#...#', '#.#..#', '#.o...', '......', '#.....', '...#..', '......', '.#.M#.'],
    tiroir: ['ciseaux', 'ciseaux', 'miroir'],
    cordes: [
      { clou: [0, 0], vers: [2, 2] },
      { clou: [4, 1], vers: [2, 2] },
    ],
  },
  // Deux toboggans après la corde.
  {
    carte: ['#......', '.....#.', '.##....', '.#...o.', '.......', '.....#.', '...#...', '.M#...#'],
    tiroir: ['ciseaux', 'ciseaux', 'miroir', 'miroir'],
    cordes: [
      { clou: [3, 1], vers: [5, 3] },
      { clou: [6, 1], vers: [5, 3] },
    ],
  },
  // La poulie : quel poids soulève la porte ?
  {
    carte: ['....##.', '#.#....', '..#....', '#...#..', '.......', '......#', '...j...', '>....#.'],
    tiroir: ['miroir', 'poids1', 'poids2', 'poids3'],
    poulies: [{ porte: [1, 7], charge: [3, 3], poids: 2 }],
  },
  // Deux portes, deux poids.
  {
    carte: [
      '.......',
      '.....#.',
      '.......',
      '...j...',
      '...#.#.',
      '...#...',
      '..#..##',
      '......<',
      '.......',
    ],
    tiroir: ['miroir', 'miroir', 'poids1', 'poids2', 'poids3'],
    poulies: [
      { porte: [2, 4], charge: [0, 3], poids: 1 },
      { porte: [4, 7], charge: [6, 2], poids: 2 },
    ],
  },
  // Une caisse attachée à la poulie, bloquée par la glace.
  {
    carte: [
      '.......',
      '..#..#.',
      '......#',
      '>X.....',
      '.g.....',
      '......#',
      '....j.#',
      '>.#..##',
      '.......',
    ],
    tiroir: ['miroir', 'miroir', 'loupe'],
    poulies: [{ porte: [3, 7], charge: [1, 3], poids: 0 }],
  },
  // Les cordes et la glace.
  {
    carte: [
      '...#..#.',
      '......##',
      '..o....#',
      '....#..#',
      '..g....<',
      '.#.#....',
      '........',
      '#....###',
      '.....M.#',
    ],
    tiroir: ['ciseaux', 'ciseaux', 'miroir', 'loupe'],
    cordes: [
      { clou: [0, 0], vers: [2, 2] },
      { clou: [5, 1], vers: [2, 2] },
    ],
  },
  // Les cordes et la poulie.
  {
    carte: [
      '........',
      '.#......',
      '........',
      '......o.',
      '........',
      '........',
      '.#.##..#',
      '......#.',
      '.#M..##.',
    ],
    tiroir: ['ciseaux', 'ciseaux', 'miroir', 'poids1', 'poids2', 'poids3'],
    cordes: [
      { clou: [3, 0], vers: [6, 3] },
      { clou: [7, 1], vers: [6, 3] },
    ],
    poulies: [{ porte: [2, 6], charge: [0, 4], poids: 2 }],
  },
  // La caisse tombe sur la nacelle et soulève la porte.
  {
    carte: [
      '........',
      '....#...',
      '........',
      '#...X...',
      '>.......',
      '..#.....',
      '#..#....',
      '.#......',
      '.......j',
      '...#...#',
    ],
    tiroir: ['ciseaux', 'ciseaux', 'miroir', 'miroir'],
    cordes: [
      { clou: [3, 1], vers: [4, 3] },
      { clou: [5, 1], vers: [4, 3] },
    ],
    poulies: [{ porte: [1, 5], charge: [6, 6], poids: 2 }],
  },
  // Tout à la fois : corde, poulie, glace et lumière.
  {
    carte: [
      '........',
      '........',
      '.......#',
      '.......#',
      '..o.....',
      '......X#',
      '......g.',
      '..#.#..#',
      '.#......',
      'M.#....<',
    ],
    tiroir: ['ciseaux', 'ciseaux', 'miroir', 'miroir', 'loupe'],
    cordes: [
      { clou: [1, 1], vers: [2, 4] },
      { clou: [3, 1], vers: [2, 4] },
    ],
    poulies: [{ porte: [0, 8], charge: [6, 5], poids: 0 }],
  },
];
