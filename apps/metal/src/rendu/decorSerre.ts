import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

/** Plan du milieu : la jungle qui a poussé toute seule, et les machines qui la chauffent. */
const MILIEU: Objet[] = [
  ...semer(
    ['monstera', 'palmier-feu', 'carnivore', 'chaudiere', 'cactus', 'nepenthes', 'etagere'],
    150,
    SOL - 22,
    4700,
    30,
  ),
  ...semer(
    ['pots-fougeres', 'bac-salades', 'boule-epines', 'souche', 'verre-casse', 'etabli', 'bidons'],
    112,
    SOL - 12,
    4700,
    100,
  ),
];

/** Juste derrière les héros : l'entrée, la jungle, la chaufferie, les serres suspendues, le dôme. */
const PROCHE: Objet[] = rangee(
  SOL + 1,
  // L'entrée : l'atelier du jardinier.
  ['lampadaire-lierre', 150],
  ['etabli', 235],
  ['etagere', 330],
  ['pots-fougeres', 410],
  ['arrosoir', 490],
  ['monstera', 570],
  ['bac-salades', 700],
  ['cactus', 780],
  ['ventilateur', 860],
  ['pots-fougeres', -920],
  ['etagere', 1060],
  ['bidons', 1140],
  ['verre-casse', 1310],
  ['lampadaire-lierre', -1440],
  // La fontaine : première bataille.
  ['palmier-feu', 1530],
  ['fontaine', 1640],
  ['palmier-feu', -1720],
  ['boule-epines', 1830],
  // La jungle carnivore, au-dessus de l'engrais.
  ['carnivore', 1920],
  ['nepenthes', 2010],
  ['souche', 2090],
  ['monstera', 2170],
  ['carnivore', -2270],
  ['nepenthes', -2360],
  ['fruits', 2440],
  ['boule-epines', 2500],
  ['lampadaire-lierre', 2590],
  ['souche', -2690],
  ['carnivore', 2790],
  ['monstera', -2920],
  ['fruits', 3010],
  ['nepenthes', 3080],
  // La chaufferie : deuxième bataille, puis les jets de gaz.
  ['chaudiere', 3190],
  ['bidons', 3290],
  ['ventilateur', 3345],
  ['etagere', 3430],
  ['chaudiere', 3560],
  ['bidons', -3700],
  ['chaudiere', -3790],
  ['verre-casse', 3900],
  ['ventilateur', -3960],
  ['chaudiere', 4080],
  ['etabli', 4170],
  ['bidons', 4290],
  // Le concert abandonné : troisième bataille.
  ['amplis-lierre', 4420],
  ['fontaine', 4560],
  ['amplis-lierre', 4660],
  ['lampadaire-lierre', 4730],
  // Le jardin suspendu.
  ['cactus', 4840],
  ['palmier-feu', 4930],
  ['carnivore', 5020],
  ['souche', 5110],
  ['nepenthes', 5200],
  ['monstera', 5290],
  ['carnivore', -5390],
  ['fruits', 5480],
  ['nepenthes', -5560],
  ['cactus', 5650],
  ['bac-salades', 5780],
  // L'allée en feu.
  ['palmier-feu', 5890],
  ['verre-casse', 6010],
  ['palmier-feu', -6130],
  ['bac-salades', -6210],
  ['etagere', 6280],
  ['lampadaire-lierre', 6450],
  ['pots-fougeres', 6530],
  // Le grand dôme : Brocolosse.
  ['amplis-lierre', 6640],
  ['palmier-feu', 6730],
  ['bac-salades', 6820],
  ['fontaine', 6975],
  ['verre-casse', 7070],
  ['amplis-lierre', 7150],
  ['carnivore', -7230],
  ['palmier-feu', -7320],
  ['chaudiere', 7420],
);

export const SERRE: Theme = {
  lointains: [{ nom: 'arches', vitesse: 0.34, y: SOL - 26 - taille('arches').h, decalage: 40 }],
  sol: { nom: 'sol-serre', dessus: 38 },
  passerelle: { nom: 'passerelle', dessus: 25, coupe: 52 },
  barricade: 'pots',
  flaque: ['#1d5a16', '#4fc423', '#c8ff6a'],
  wagon: 'wagonnet',
  pendu: 'stalactite',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    { x: 0, c: [24, 34, 58, 0.34] },
    { x: 1750, c: [24, 34, 58, 0.34] },
    // La jungle, verte et moite.
    { x: 2100, c: [16, 70, 40, 0.4] },
    { x: 2900, c: [16, 70, 40, 0.4] },
    // La chaufferie, rouge comme un four.
    { x: 3300, c: [120, 34, 8, 0.36] },
    { x: 4250, c: [120, 34, 8, 0.36] },
    // Le concert et le jardin suspendu, dans la nuit violette.
    { x: 4650, c: [58, 22, 96, 0.4] },
    { x: 5600, c: [58, 22, 96, 0.4] },
    // Le dôme en feu.
    { x: 6200, c: [104, 40, 14, 0.32] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(
    ['avant-fougere', 'avant-grille', 'avant-carnivore', 'avant-fougere'],
    310,
    0,
    12400,
    70,
  ),
};
