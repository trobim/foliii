import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

/** Le désert au bord de la voie : il file, et revient en boucle. */
const BOUCLE = 2400;
const MILIEU: Objet[] = [
  ...semer(
    [
      'telegraphe',
      'saguaro',
      'roche-rouge',
      'telegraphe',
      'gare',
      'signal',
      'telegraphe',
      'grue-eau',
    ],
    150,
    SOL - 14,
    BOUCLE - 60,
    40,
  ),
  ...semer(
    ['cactus-rond', 'roue-cassee', 'roche-rouge', 'traverses', 'boule-paille', 'saguaro'],
    124,
    SOL - 4,
    BOUCLE - 60,
    100,
  ),
];

/** Ce qui est arrimé sur les toits, wagon par wagon. */
const PROCHE: Objet[] = [
  ...rangee(
    SOL + 1,
    // Les wagons de marchandises.
    ['cabine', 90],
    ['lanterne', 170],
    ['ballots', 260],
    ['ventilateur-toit', 340],
    ['citerne', 440],
    ['trappe', 540],
    ['baches', 750],
    ['ballots', -850],
    ['lanterne', 920],
    ['grue', 1020],
    ['mur-amplis', 1220],
    ['ventilateur-toit', 1320],
    ['baches', 1400],
    // Première bataille.
    ['citerne', 1540],
    ['trappe', 1640],
    ['ballots', 1730],
    ['cabine', -1830],
    ['lanterne', 1920],
    ['mur-amplis', 1990],
    // Les wagons plats.
    ['grue', 2270],
    ['tas-charbon', 2460],
    ['lanterne', 2630],
    ['ballots', 2960],
    ['baches', 3040],
    // Deuxième bataille.
    ['cabine', 3180],
    ['ventilateur-toit', 3270],
    ['mur-amplis', 3370],
    ['lanterne', 3450],
    // Le tunnel.
    ['trappe', 3600],
    ['ballots', 3700],
    ['lanterne', 3790],
    ['ventilateur-toit', 3870],
    ['baches', 3960],
    ['lanterne', 4060],
    ['trappe', 4150],
    ['ballots', -4250],
    ['lanterne', 4350],
    ['baches', 4430],
    ['ventilateur-toit', 4520],
    ['lanterne', 4610],
    // Le concert sur rails : troisième bataille.
    ['mur-amplis', 4800],
    ['trappe', 4890],
    ['mur-amplis', 4980],
    ['mur-amplis', -5070],
    ['lanterne', 5150],
    ['mur-amplis', 5230],
    ['ventilateur-toit', 5320],
    ['cabine', 5400],
    ['lanterne', 5500],
    // Le bout du train se décroche.
    ['ballots', 5700],
    ['citerne', 5820],
    ['baches', 6020],
    ['grue', 6130],
    ['lanterne', 6370],
    ['ballots', -6670],
    ['ventilateur-toit', 6760],
    ['cabine', 6940],
    // Le tender à charbon.
    ['tas-charbon', 7060],
    ['citerne', 7170],
    ['tas-charbon', 7260],
    ['lanterne', 7350],
    ['grue', 7440],
    ['tas-charbon', 7610],
    ['ventilateur-toit', 7690],
    ['tas-charbon', 7840],
    ['citerne', -7940],
    ['lanterne', 8080],
    ['tas-charbon', 8170],
    ['trappe', 8290],
    ['tas-charbon', 8370],
    ['cabine', -8460],
    ['lanterne', 8560],
    // Derrière la locomotive.
    ['mur-amplis', 8650],
    ['tas-charbon', 8750],
    ['citerne', 8850],
    ['lanterne', 8930],
    ['mur-amplis', 9020],
    ['tas-charbon', 9120],
    ['mur-amplis', -9210],
    ['citerne', 9310],
    ['tas-charbon', 9400],
    ['mur-amplis', 9500],
  ),
];

export const TRAIN: Theme = {
  lointains: [
    {
      nom: 'canyon',
      vitesse: 0.2,
      y: SOL + 16 - taille('canyon').h,
      decalage: 60,
      file: 0.7,
    },
  ],
  file: { milieu: 3.2, avant: 9, boucle: BOUCLE },
  tunnels: [{ x: 3560, l: 1080 }],
  sol: { nom: 'sol-train', dessus: 4 },
  passerelle: { nom: 'caisse-pendue', dessus: 117, coupe: 107, pieds: true },
  barricade: 'barricade-train',
  // Pas de flaques ici : des trous entre les wagons.
  flaque: ['#1a1016', '#4a3a3a', '#c6b8a8'],
  wagon: 'plateau',
  pendu: 'roue',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    // Le couchant, orange.
    { x: 0, c: [120, 52, 30, 0.2] },
    { x: 1900, c: [120, 52, 30, 0.2] },
    // Le canyon, rose.
    { x: 2300, c: [150, 40, 70, 0.24] },
    { x: 3450, c: [150, 40, 70, 0.24] },
    // Après le tunnel, le crépuscule violet.
    { x: 4750, c: [70, 26, 110, 0.36] },
    { x: 5350, c: [70, 26, 110, 0.36] },
    // Le train se casse, rouge orangé.
    { x: 5700, c: [160, 56, 16, 0.32] },
    { x: 6900, c: [160, 56, 16, 0.32] },
    // Le tender, la nuit bleue.
    { x: 7350, c: [12, 26, 74, 0.64] },
    { x: 8400, c: [12, 26, 74, 0.64] },
    // La locomotive.
    { x: 8800, c: [40, 20, 60, 0.46] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(['avant-cactus', 'avant-poteau-fil', 'avant-mesas'], 780, 0, BOUCLE, 100),
};
