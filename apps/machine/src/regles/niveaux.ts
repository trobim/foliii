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
];
