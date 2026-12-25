import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

/** Plan du milieu : la vieille mine, avalée par les racines et les champignons. */
const MILIEU: Objet[] = [
  ...semer(
    ['geants', 'stalagmite', 'echafaudage', 'cristaux', 'arche-racine', 'treuil', 'fougere-lampe'],
    142,
    SOL - 22,
    5000,
    40,
  ),
  ...semer(
    [
      'petits-champis',
      'tonneaux-mine',
      'tas-cristaux',
      'fossile',
      'patates-germees',
      'wagon-casse',
      'outils',
    ],
    108,
    SOL - 12,
    5000,
    90,
  ),
];

/** Juste derrière les héros, partie par partie. */
const PROCHE: Objet[] = [
  ...rangee(
    SOL + 1,
    // L'entrée de la mine.
    ['portique', 110],
    ['outils', 220],
    ['tonneaux-mine', 300],
    ['poteau-lampes', 390],
    ['wagon-cristaux', 480],
    ['echafaudage', 570],
    ['enclume', 660],
    ['stalagmite', 760],
    ['tonneaux-mine', -840],
    ['treuil', 930],
    ['patates-germees', 1080],
    ['outils', -1170],
    ['poteau-lampes', 1270],
    ['wagon-casse', 1360],
    // Le carrefour : première bataille.
    ['portique', 1480],
    ['tonneaux-mine', 1590],
    ['treuil', -1680],
    ['petits-champis', 1790],
    // La forêt de champignons.
    ['geants', 1890],
    ['fougere-lampe', 1980],
    ['petits-champis', 2050],
    ['geants', -2150],
    ['arche-racine', 2280],
    ['fougere-lampe', -2370],
    ['geants', 2460],
    ['petits-champis', 2550],
    ['stalagmite', 2620],
    ['geants', 2720],
    ['patates-germees', 2820],
    ['fougere-lampe', 2900],
    ['arche-racine', -3020],
    // La salle des cristaux : deuxième bataille.
    ['cristaux', 3150],
    ['tas-cristaux', 3240],
    ['wagon-cristaux', 3330],
    ['cristaux', -3430],
    ['stalagmite', 3510],
    ['tas-cristaux', -3590],
    ['cristaux', 3690],
    ['treuil', 3800],
    ['tas-cristaux', 3900],
    ['cristaux', -3990],
    ['wagon-casse', 4080],
    ['stalagmite', -4170],
    ['cristaux', 4280],
    ['wagon-cristaux', 4380],
    // Le concert des mineurs : troisième bataille.
    ['amplis-racines', 4550],
    ['enclume', 4640],
    ['poteau-lampes', 4730],
    ['amplis-racines', 4820],
    ['tonneaux-mine', 4920],
    // Le grand lac de jus.
    ['geants', 5040],
    ['arche-racine', 5170],
    ['fougere-lampe', 5270],
    ['petits-champis', 5350],
    ['stalagmite', 5430],
    ['geants', -5530],
    ['treuil', 5650],
    ['fougere-lampe', -5760],
    ['arche-racine', 5870],
    ['petits-champis', 5970],
    ['geants', 6070],
    ['echafaudage', 6180],
    // Les profondeurs : fossiles et légumes d'avant les légumes.
    ['fossile', 6320],
    ['stalagmite', 6400],
    ['carotte-mine', 6480],
    ['patates-germees', 6580],
    ['fossile', -6670],
    ['arche-racine', 6780],
    ['carotte-mine', -6890],
    ['stalagmite', -6980],
    ['fossile', 7060],
    ['poteau-lampes', 7150],
    // Le salon du Baron.
    ['portique', 7270],
    ['amplis-racines', 7370],
    ['cristaux', 7460],
    ['wagon-cristaux', 7550],
    ['treuil', 7650],
    ['tas-cristaux', 7750],
    ['cristaux', -7840],
    ['amplis-racines', 7930],
    ['portique', 8040],
  ),
];

export const GROTTE: Theme = {
  lointains: [{ nom: 'racines', vitesse: 0.3, y: SOL - 14 - taille('racines').h, decalage: 60 }],
  sol: { nom: 'sol-grotte', dessus: 24 },
  passerelle: { nom: 'echafaud', dessus: 3, coupe: 22 },
  barricade: 'eboulis',
  // Du jus de betterave bien rose.
  flaque: ['#541a58', '#c23aa8', '#ff9ae6'],
  wagon: 'wagonnet',
  pendu: 'stalactite',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    { x: 0, c: [20, 34, 70, 0.3] },
    { x: 1700, c: [20, 34, 70, 0.3] },
    // Les champignons, turquoise.
    { x: 2050, c: [8, 84, 84, 0.36] },
    { x: 2950, c: [8, 84, 84, 0.36] },
    // Les cristaux, ambre.
    { x: 3300, c: [126, 62, 10, 0.32] },
    { x: 4350, c: [126, 62, 10, 0.32] },
    // Le concert et le lac, violets.
    { x: 4750, c: [76, 20, 96, 0.36] },
    { x: 6100, c: [76, 20, 96, 0.36] },
    // Les profondeurs, vert de fossile.
    { x: 6450, c: [44, 62, 26, 0.36] },
    { x: 7050, c: [44, 62, 26, 0.36] },
    // Le salon du Baron.
    { x: 7450, c: [110, 26, 52, 0.3] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(['avant-champis', 'avant-roche', 'avant-cloture'], 330, 0, 13400, 70),
};
