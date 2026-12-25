import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

/** Plan du milieu : des rayons à perte de vue, sous la neige. */
const MILIEU: Objet[] = [
  ...semer(
    ['rayon', 'armoire-froide', 'conserves', 'rayon', 'neon-poisson', 'cristaux-glace', 'cornet'],
    138,
    SOL - 22,
    5300,
    40,
  ),
  ...semer(
    ['bac-glaces', 'cageots', 'caisse-magasin', 'blocs-glace', 'balance', 'chariot-renverse'],
    112,
    SOL - 12,
    5300,
    90,
  ),
];

/** Juste derrière les héros, partie par partie. */
const PROCHE: Objet[] = [
  ...rangee(
    SOL + 1,
    // Les caisses.
    ['neon-carotte', 90],
    ['caisse-magasin', 190],
    ['chariot-renverse', 290],
    ['caisse-magasin', 390],
    ['conserves', 510],
    ['bidon-feu', 600],
    ['rayon', 700],
    ['balance', 800],
    ['caisse-magasin', -900],
    ['neon-poisson', 1000],
    ['cageots', 1080],
    ['rayon', -1190],
    ['bonhomme', 1300],
    ['bac-glaces', 1400],
    // Première bataille : devant les promotions.
    ['neon-carotte', 1530],
    ['conserves', 1640],
    ['cageots', 1740],
    ['conserves', -1840],
    // Le rayon des conserves.
    ['rayon', 1960],
    ['conserves', 2080],
    ['rayon', -2210],
    ['balance', 2310],
    ['rayon', 2420],
    ['conserves', 2550],
    ['cageots', 2650],
    ['rayon', -2760],
    ['chariot-renverse', 2880],
    ['neon-poisson', 2980],
    ['bidon-feu', 3060],
    // Les surgelés : deuxième bataille.
    ['armoire-froide', 3170],
    ['armoire-froide', 3270],
    ['bac-glaces', 3380],
    ['cornet', 3490],
    ['cristaux-glace', 3590],
    ['armoire-froide', -3700],
    ['blocs-glace', 3790],
    ['cristaux-glace', -3890],
    ['bac-glaces', 4000],
    ['cornet', 4100],
    ['armoire-froide', 4200],
    ['armoire-froide', 4300],
    ['blocs-glace', -4400],
    ['cristaux-glace', 4500],
    ['bidon-feu', 4600],
    // Le concert du bonhomme de neige : troisième bataille.
    ['amplis-neige', 4720],
    ['batterie', 4830],
    ['bonhomme', 4930],
    ['guitare-neige', 5030],
    ['amplis-neige', -5130],
    // L'allée du blizzard.
    ['ventilo', 5260],
    ['rayon', 5370],
    ['guitare-neige', 5480],
    ['ventilo', 5590],
    ['cristaux-glace', 5700],
    ['bonhomme', -5800],
    ['ventilo', 5910],
    ['rayon', -6020],
    ['boules', 6130],
    ['ventilo', 6230],
    ['cristaux-glace', 6340],
    ['ventilo', 6460],
    // La réserve.
    ['bidon-feu', 6570],
    ['cageots', 6650],
    ['conserves', 6750],
    ['cageots', -6850],
    ['rayon', 6960],
    ['boules', 7070],
    ['cageots', 7160],
    ['bonhomme', 7260],
    ['rayon', -7370],
    ['balance', 7480],
    ['bidon-feu', 7570],
    ['neon-poisson', 7660],
    // Chez le Grand Frigo.
    ['armoire-froide', 7760],
    ['cristaux-glace', 7860],
    ['amplis-neige', 7980],
    ['guitare-neige', 8090],
    ['cristaux-glace', -8190],
    ['armoire-froide', 8300],
    ['amplis-neige', -8410],
    ['cristaux-glace', 8520],
  ),
];

export const SURGELES: Theme = {
  lointains: [{ nom: 'rayons', vitesse: 0.3, y: SOL - 14 - taille('rayons').h, decalage: 60 }],
  sol: { nom: 'sol-frigo', dessus: 36 },
  passerelle: { nom: 'etagere-glace', dessus: 3, coupe: 16 },
  barricade: 'congeres',
  // Du granité bleu.
  flaque: ['#123a78', '#2f86e0', '#a8e4ff'],
  wagon: 'chariot',
  pendu: 'glacon-pendu',
  neige: true,
  chauvesSouris: false,
  ambiances: [
    // Les caisses, bleu nuit.
    { x: 0, c: [16, 30, 78, 0.34] },
    { x: 1500, c: [16, 30, 78, 0.34] },
    // Les conserves, violet de néon.
    { x: 1950, c: [70, 24, 104, 0.36] },
    { x: 2900, c: [70, 24, 104, 0.36] },
    // Les surgelés, cyan.
    { x: 3300, c: [4, 96, 116, 0.34] },
    { x: 4450, c: [4, 96, 116, 0.34] },
    // Le concert, rose.
    { x: 4800, c: [120, 24, 84, 0.32] },
    { x: 5050, c: [120, 24, 84, 0.32] },
    // Le blizzard, blanc.
    { x: 5350, c: [120, 150, 178, 0.4] },
    { x: 6350, c: [120, 150, 178, 0.4] },
    // La réserve, orange de bidon en feu.
    { x: 6700, c: [112, 54, 14, 0.32] },
    { x: 7500, c: [112, 54, 14, 0.32] },
    // Chez le Grand Frigo.
    { x: 7850, c: [10, 40, 100, 0.4] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(
    ['avant-cartons', 'avant-glace', 'avant-chariot', 'avant-etagere'],
    330,
    0,
    14100,
    70,
  ),
};
