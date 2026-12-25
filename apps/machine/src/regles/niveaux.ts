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
  // Trois miroirs.
  {
    carte: ['...#..', '#..##.', 'j#...#', '......', '...##.', '......', '...#.#', '..#..<'],
    tiroir: ['miroir', 'miroir', 'miroir'],
  },
  // Le bon verre.
  {
    carte: ['..#..#', '>..#..', '.r...#', '..#...', '.....#', '....#.', '......', '.#...#'],
    tiroir: ['miroir', 'miroir', 'rouge', 'bleu'],
  },
  // Le prisme sépare les couleurs.
  {
    carte: ['##....', '......', '>.#...', 'b..r..', '#.j..#', '#.....', '#.....', '......'],
    tiroir: ['prisme', 'miroir', 'miroir'],
  },
  // La loupe fait fondre la glace, le miroir sert aussi de toboggan.
  {
    carte: ['##o...', '#.g.##', '.#...#', '......', '#....#', '.....#', '.....<', '#.#M..'],
    tiroir: ['miroir', 'loupe'],
  },
  // Prisme et trois miroirs.
  {
    carte: ['j....#', '..##..', '.....b', '.....<', '..#.#.', '##...r', '...#..', '.#....'],
    tiroir: ['prisme', 'miroir', 'miroir', 'miroir'],
  },
  // Une caisse tombe aussi.
  {
    carte: ['.#...#', '#o..#.', '#g....', '....#X', '.....g', '...#.<', '#...#.', '#.M.##'],
    tiroir: ['miroir', 'miroir', 'miroir', 'loupe'],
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
