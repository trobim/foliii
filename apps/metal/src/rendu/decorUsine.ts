import { SOL, USINE as NIVEAU } from '../regles';
import { remplir, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

const { boue, presses = [], flammes = [], longueur } = NIVEAU;
/** On ne pose rien au-dessus de la soupe, ni derrière ce qui tape ou qui brûle. */
const TROUS = [
  ...boue,
  ...presses.map(({ x }) => ({ x: x - 20, l: 40 })),
  ...flammes.map(({ x }) => ({ x: x - 6, l: 12 })),
];

/** Les cuves, les passerelles et les tuyaux du fond de l'usine. */
const MILIEU: Objet[] = [
  ...semer(
    [
      'reservoir',
      'passerelle-usine',
      'tuyau-cuivre',
      'moulin-poivre',
      'reservoir',
      'rape',
      'passerelle-usine',
    ],
    138,
    SOL - 20,
    longueur * 0.55,
    40,
  ),
  ...semer(
    ['cuisiniere', 'tonneau-robinet', 'engrenages', 'chariot-usine', 'bidon-acier', 'engrenages'],
    112,
    SOL - 6,
    longueur * 0.55,
    100,
  ),
];

const PROCHE: Objet[] = [
  // Le quai de livraison.
  ...remplir(
    TROUS,
    80,
    1500,
    88,
    'globe',
    'epluchures',
    'cuve-cuivre',
    'tas-conserves',
    'pupitre',
    'louche',
    'globe',
    'vanne',
  ),
  ...remplir(TROUS, 1530, 2040, 90, 'amplis-usine', 'globe', 'marmite', 'pupitre', 'amplis-usine'),
  // La chaîne : des pupitres et des manomètres partout.
  ...remplir(
    TROUS,
    2060,
    3140,
    76,
    'pupitre',
    'manometre',
    'tas-conserves',
    'globe',
    'vanne',
    '-pupitre',
    'epluchures',
  ),
  ...remplir(TROUS, 3170, 3460, 88, 'cuve-cuivre', 'globe', 'amplis-usine', 'marmite'),
  // La salle des marmites géantes.
  ...remplir(
    TROUS,
    3570,
    4900,
    84,
    'marmite',
    'globe',
    'cuve-cuivre',
    'louche',
    'marmite',
    'manometre',
    'cuve-cuivre',
  ),
  ...remplir(TROUS, 4950, 5470, 88, 'amplis-usine', 'marmite', 'globe', 'amplis-usine', 'louche'),
  // Les fourneaux.
  ...remplir(
    TROUS,
    5480,
    6950,
    80,
    'marmite',
    'vanne',
    'globe',
    'cuve-cuivre',
    'louche',
    'manometre',
    '-marmite',
    'epluchures',
  ),
  // Le grand mélange.
  ...remplir(
    TROUS,
    6980,
    8650,
    82,
    'cuve-cuivre',
    'globe',
    'pupitre',
    'tas-conserves',
    'marmite',
    'vanne',
    'manometre',
  ),
  // La scène du Méga-Mixeur.
  ...remplir(
    TROUS,
    8690,
    longueur,
    90,
    'pupitre',
    'amplis-usine',
    'globe',
    'marmite',
    'amplis-usine',
    'cuve-cuivre',
  ),
];

export const USINE: Theme = {
  lointains: [{ nom: 'machines', vitesse: 0.2, y: SOL - 8 - taille('machines').h, decalage: 60 }],
  sol: { nom: 'sol-usine', dessus: 5 },
  passerelle: { nom: 'grille-pendue', dessus: 86, coupe: 80, suspendue: true },
  barricade: 'barricade-usine',
  flaque: ['#2f4a10', '#8ed21c', '#e4ff7a'],
  wagon: 'chariot-plat',
  pendu: 'fouet',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    // Le quai, cuivre et lampes chaudes.
    { x: 0, c: [110, 60, 20, 0.16] },
    { x: 1900, c: [110, 60, 20, 0.16] },
    // La chaîne, bleu acier.
    { x: 2200, c: [10, 70, 110, 0.3] },
    { x: 3300, c: [10, 70, 110, 0.3] },
    // Les marmites, vertes de vapeur.
    { x: 3700, c: [50, 110, 20, 0.28] },
    { x: 4800, c: [50, 110, 20, 0.28] },
    // Les fourneaux, orange.
    { x: 5400, c: [170, 70, 14, 0.32] },
    { x: 6850, c: [170, 70, 14, 0.32] },
    // Le grand mélange, violet électrique.
    { x: 7200, c: [80, 30, 120, 0.34] },
    { x: 8400, c: [80, 30, 120, 0.34] },
    // La scène du mixeur.
    { x: 8800, c: [40, 90, 30, 0.3] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(
    ['avant-engrenages', 'avant-fourchettes', 'avant-tuyaux'],
    760,
    0,
    longueur * 1.6,
    300,
  ),
};
