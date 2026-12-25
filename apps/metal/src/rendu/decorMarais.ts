import { MARAIS as NIVEAU, SOL } from '../regles';
import { remplir, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

const { boue, ressorts = [], longueur } = NIVEAU;
/** On ne pose rien dans la vase, ni derrière un champignon ressort : il doit sauter aux yeux. */
const TROUS = [...boue, ...ressorts.map((x) => ({ x: x - 20, l: 40 }))];

/** Les huttes sur pilotis et les arbres tordus, dans la brume. */
const MILIEU: Objet[] = [
  ...semer(
    [
      'pilotis',
      'arbre-penche',
      'arche-lierre',
      'arbre-penche',
      'grille',
      'pilotis',
      'arbre-penche',
    ],
    150,
    SOL - 22,
    longueur * 0.55,
    40,
  ),
  ...semer(
    [
      'roseaux',
      'fougeres',
      'vieille-barque',
      'racines-champi',
      'roseaux',
      'buisson-ronces',
      'bougie',
    ],
    98,
    SOL - 8,
    longueur * 0.55,
    100,
  ),
];

const PROCHE: Objet[] = [
  // La lisière : la dernière maison allumée.
  ...remplir(
    TROUS,
    80,
    1500,
    88,
    'lanterne-verte',
    'hutte',
    'citrouilles-pile',
    'arbre-visage',
    'souche-mousse',
    '-lanterne-verte',
    'pierre-ronces',
    'chaudron',
  ),
  ...remplir(TROUS, 1520, 2030, 90, 'amplis-mousse', 'chaudron', 'arbre-visage', 'amplis-mousse'),
  // Le bois des champignons.
  ...remplir(
    TROUS,
    2050,
    3140,
    72,
    'champi-bleu',
    'champis-violets',
    '-champi-bleu',
    'souche-mousse',
    'champis-violets',
  ),
  ...remplir(TROUS, 3150, 3470, 84, 'champi-bleu', 'amplis-mousse', 'champis-violets', 'hutte'),
  // Le chemin dans le noir : une lampe de loin en loin.
  ...remplir(
    TROUS,
    3500,
    4900,
    94,
    'arbre-visage',
    'souche-mousse',
    'lanterne-verte',
    'pierre-ronces',
    '-arbre-visage',
    'citrouilles-pile',
  ),
  ...remplir(TROUS, 4930, 5440, 88, 'amplis-mousse', 'lanterne-verte', 'chaudron', 'amplis-mousse'),
  // Le cimetière des potirons.
  ...remplir(
    TROUS,
    5470,
    6940,
    80,
    'pierre-ronces',
    'citrouilles-pile',
    'pierre-ronces',
    '-lanterne-verte',
    'arbre-visage',
    'pierre-ronces',
    '-citrouilles-pile',
    'souche-mousse',
  ),
  // La vase profonde.
  ...remplir(TROUS, 6960, 7220, 84, 'hutte', 'lanterne-verte', 'champi-bleu'),
  ...remplir(
    TROUS,
    8010,
    8650,
    84,
    'champi-bleu',
    'lanterne-verte',
    'arbre-visage',
    'champis-violets',
    'chaudron',
  ),
  // La clairière du fantôme.
  ...remplir(
    TROUS,
    8690,
    longueur,
    88,
    'pierre-ronces',
    'amplis-mousse',
    'lanterne-verte',
    'arbre-visage',
    'citrouilles-pile',
    'amplis-mousse',
  ),
];

export const MARAIS: Theme = {
  lointains: [
    { nom: 'foret-morte', vitesse: 0.2, y: SOL + 4 - taille('foret-morte').h, decalage: 80 },
  ],
  sol: { nom: 'sol-marais', dessus: 16 },
  passerelle: { nom: 'tronc-pendu', dessus: 80, coupe: 72, suspendue: true },
  barricade: 'barricade-marais',
  flaque: ['#1c1a10', '#4a4a22', '#9aa84a'],
  wagon: 'radeau-mousse',
  pendu: 'gousse',
  neige: false,
  chauvesSouris: true,
  nuits: [{ x: 3560, l: 1280 }],
  ambiances: [
    // La lisière, encore un peu de lune.
    { x: 0, c: [20, 60, 70, 0.18] },
    { x: 1900, c: [20, 60, 70, 0.18] },
    // Le bois des champignons, tout bleu.
    { x: 2200, c: [14, 60, 150, 0.28] },
    { x: 3300, c: [14, 60, 150, 0.28] },
    // Le noir.
    { x: 3700, c: [4, 10, 24, 0.5] },
    { x: 4800, c: [4, 10, 24, 0.5] },
    // Le cimetière, orange de citrouille.
    { x: 5400, c: [120, 56, 10, 0.3] },
    { x: 6800, c: [120, 56, 10, 0.3] },
    // La vase, verte et malade.
    { x: 7200, c: [60, 90, 10, 0.32] },
    { x: 8400, c: [60, 90, 10, 0.32] },
    // La clairière du fantôme.
    { x: 8800, c: [50, 40, 120, 0.34] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(['avant-roseaux', 'avant-racines', 'avant-barriere'], 700, 0, longueur * 1.6, 260),
};
