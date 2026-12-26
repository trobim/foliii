import type { Monde } from '../regles';

type Couleur = readonly [number, number, number];
interface Habit {
  /** L'herbe (ou la neige, le sable…) posée sur la roche : claire, moyenne, foncée. */
  dessus: readonly [Couleur, Couleur, Couleur];
  epais: number;
  grands: readonly string[];
  petits: readonly string[];
}
/** L'habit de chaque monde. */
export const HABITS: Record<Monde, Habit> = {
  prairie: {
    dessus: [
      [168, 214, 72],
      [112, 176, 52],
      [70, 124, 44],
    ],
    epais: 5,
    grands: ['arbre', 'cerisier'],
    petits: ['buisson', 'fleurs', 'fleurs'],
  },
  desert: {
    dessus: [
      [255, 214, 130],
      [246, 178, 88],
      [216, 134, 56],
    ],
    epais: 6,
    grands: ['cactus'],
    petits: ['cactus-rond', 'roches', 'cactus-rond'],
  },
  jungle: {
    dessus: [
      [126, 200, 84],
      [66, 150, 66],
      [34, 98, 54],
    ],
    epais: 6,
    grands: ['feuilles', 'souche'],
    petits: ['oiseau', 'fougere', 'fougere'],
  },
  mer: {
    dessus: [
      [255, 240, 190],
      [250, 218, 146],
      [226, 178, 102],
    ],
    epais: 7,
    grands: ['palmier', 'petit-palmier'],
    petits: ['herbes', 'corail', 'herbes'],
  },
  neige: {
    dessus: [
      [255, 255, 255],
      [226, 242, 255],
      [168, 206, 240],
    ],
    epais: 7,
    grands: ['sapin', 'petit-sapin'],
    petits: ['glacons', 'buisson-neige'],
  },
  grotte: {
    dessus: [
      [120, 134, 190],
      [88, 98, 156],
      [60, 66, 116],
    ],
    epais: 4,
    grands: ['champignon-bleu', 'cristaux'],
    petits: ['petits-cristaux', 'champignons'],
  },
  volcan: {
    dessus: [
      [132, 96, 104],
      [96, 68, 80],
      [64, 44, 58],
    ],
    epais: 4,
    grands: ['arbre-brule', 'tentacule'],
    petits: ['braises', 'fleur-feu'],
  },
  lune: {
    dessus: [
      [238, 228, 255],
      [214, 200, 242],
      [174, 156, 214],
    ],
    epais: 4,
    grands: ['plante-lune', 'fougere-lune'],
    petits: ['pierre-lune', 'cristal'],
  },
};
export const ENCRE: Couleur = [52, 32, 30];
