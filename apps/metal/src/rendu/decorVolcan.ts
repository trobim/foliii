import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

/** Plan du milieu : une scène de concert plantée dans la roche. */
const MILIEU: Objet[] = [
  ...semer(
    [
      'colonnes',
      'amplis-volcan',
      'petit-volcan',
      'arbre-braise',
      'orgue',
      'cascade',
      'projo-volcan',
    ],
    136,
    SOL - 22,
    5800,
    40,
  ),
  ...semer(
    ['rocher-lave', 'ronces', 'brasero', 'cristaux-lave', 'chaines', 'mare'],
    110,
    SOL - 12,
    5800,
    90,
  ),
];

/** Juste derrière les héros, partie par partie. */
const PROCHE: Objet[] = [
  ...rangee(
    SOL + 1,
    // Le pied du volcan.
    ['brasero', 80],
    ['colonnes', 190],
    ['petit-volcan', 270],
    ['ronces', -380],
    ['arbre-braise', 460],
    ['rocher-lave', 550],
    ['chaines', 660],
    ['colonnes', -740],
    ['cristaux-lave', 850],
    ['petit-volcan', 940],
    ['ronces', 1020],
    ['arbre-braise', -1130],
    ['enclume-fer', 1210],
    ['colonnes', 1320],
    ['brasero', 1410],
    // Première bataille : la forge.
    ['enclume-fer', 1550],
    ['chaines', 1640],
    ['brasero', 1710],
    ['colonnes', -1810],
    ['enclume-fer', 1880],
    // Le fleuve de lave.
    ['cascade', 2050],
    ['colonnes', 2160],
    ['rocher-lave', 2250],
    ['cascade', 2360],
    ['arbre-braise', 2440],
    ['mare', 2530],
    ['cascade', 2640],
    ['colonnes', -2730],
    ['cristaux-lave', 2840],
    ['cascade', 2930],
    ['rocher-lave', 3010],
    // Sous la pluie de pierres : deuxième bataille.
    ['statue', 3190],
    ['ronces', 3310],
    ['petit-volcan', 3400],
    ['popcorn-tas', -3520],
    ['colonnes', 3610],
    ['rocher-lave', 3700],
    ['arbre-braise', 3820],
    ['petit-volcan', -3920],
    ['cristaux-lave', 4030],
    ['ronces', 4130],
    ['colonnes', 4220],
    ['popcorn-tas', -4340],
    ['petit-volcan', 4430],
    ['arbre-braise', 4550],
    // Le concert : troisième bataille.
    ['projo-volcan', 4690],
    ['amplis-volcan', 4800],
    ['micros', 4880],
    ['guitare-flamme', -4990],
    ['batterie-fer', 5080],
    ['amplis-volcan', 5160],
    ['projo-volcan', 5270],
    ['orgue', -5360],
    // Devant la coulée.
    ['ronces', 5530],
    ['colonnes', 5640],
    ['cascade', 5740],
    ['rocher-lave', -5850],
    ['arbre-braise', 5940],
    ['chaines', 6040],
    ['cascade', 6150],
    ['petit-volcan', -6240],
    ['ronces', 6360],
    ['colonnes', 6450],
    ['rocher-lave', 6550],
    ['cascade', 6660],
    ['arbre-braise', 6750],
    ['cristaux-lave', 6870],
    // Les portes du château.
    ['grille-fer', 7040],
    ['brasero', 7160],
    ['statue', 7250],
    ['chaines', -7360],
    ['grille-fer', 7460],
    ['enclume-fer', 7550],
    ['brasero', 7670],
    ['statue', 7760],
    ['colonnes', 7880],
    ['grille-fer', 7970],
    ['ronces', 8060],
    ['projo-volcan', -8180],
    ['statue', 8270],
    ['brasero', 8390],
    // Chez le Roi Citrouille.
    ['orgue', 8590],
    ['brasero', 8700],
    ['amplis-volcan', 8780],
    ['statue', 8890],
    ['guitare-flamme', 8980],
    ['batterie-fer', 9060],
    ['statue', 9170],
    ['amplis-volcan', -9250],
    ['brasero', 9360],
    ['orgue', 9450],
  ),
];

export const VOLCAN: Theme = {
  lointains: [{ nom: 'scene', vitesse: 0.3, y: SOL - 14 - taille('scene').h, decalage: 60 }],
  sol: { nom: 'sol-volcan', dessus: 36 },
  passerelle: { nom: 'dalle', dessus: 125, coupe: 118, suspendue: true },
  barricade: 'barricade-amplis',
  // De la lave.
  flaque: ['#8a2410', '#ff7a1c', '#fff0a8'],
  wagon: 'radeau',
  pendu: 'meteore',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    // Le pied du volcan, bordeaux.
    { x: 0, c: [74, 14, 40, 0.32] },
    { x: 1900, c: [74, 14, 40, 0.32] },
    // Le fleuve de lave, orange.
    { x: 2250, c: [140, 50, 8, 0.32] },
    { x: 3000, c: [140, 50, 8, 0.32] },
    // La pluie de pierres, violet d'orage.
    { x: 3500, c: [52, 22, 92, 0.4] },
    { x: 4550, c: [52, 22, 92, 0.4] },
    // Le concert, rose.
    { x: 4900, c: [128, 20, 92, 0.32] },
    { x: 5350, c: [128, 20, 92, 0.32] },
    // La coulée, orange vif.
    { x: 5700, c: [168, 58, 6, 0.36] },
    { x: 6900, c: [168, 58, 6, 0.36] },
    // Les portes du château, bleu cendre.
    { x: 7350, c: [34, 36, 70, 0.4] },
    { x: 8350, c: [34, 36, 70, 0.4] },
    // Chez le Roi.
    { x: 8750, c: [96, 14, 22, 0.36] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(
    ['avant-epines', 'avant-roches', 'avant-chaines', 'avant-amplis'],
    330,
    0,
    15600,
    70,
  ),
};
