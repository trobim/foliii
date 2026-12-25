import { CIEL as NIVEAU, SOL } from '../regles';
import { remplir, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

const { boue, souffles = [], vol, longueur } = NIVEAU;
/** Rien au-dessus du vide, ni derrière une bouche d'air ou l'avion. */
const TROUS = [
  ...boue,
  ...souffles.map((x) => ({ x: x - 10, l: 20 })),
  { x: vol!.de - 40, l: 130 },
];

/** Des ballons, des nacelles et des tours, à toutes les hauteurs. */
const MILIEU: Objet[] = [
  ...semer(
    ['tour-acier', 'plate-forme', 'nacelle', 'tour-acier', 'roue-helice', 'plate-forme'],
    176,
    SOL - 8,
    longueur * 0.55,
    40,
  ),
  ...semer(
    ['montgolfiere', 'grand-nuage', 'maison-ballon', 'nuage', 'ballon-sonde', 'avions-papier'],
    148,
    SOL - 72,
    longueur * 0.55,
    90,
  ),
  ...semer(
    ['nuage', 'maison-ballon', 'avions-papier', 'grand-nuage', 'montgolfiere'],
    230,
    SOL - 128,
    longueur * 0.55,
    180,
  ),
];

const PROCHE: Objet[] = [
  // Le quai des dirigeables.
  ...remplir(
    TROUS,
    80,
    1500,
    86,
    'lampe-pont',
    'caisses-filet',
    'manche-air',
    'chaine-tas',
    'tour-controle',
    'vanne-air',
    'helice-mat',
  ),
  ...remplir(TROUS, 1530, 2040, 90, 'amplis-cors', 'lampe-pont', 'radar', 'amplis-cors'),
  // Entre les ballons.
  ...remplir(
    TROUS,
    2060,
    3140,
    74,
    'helice-mat',
    'lampe-pont',
    'manche-air',
    'caisses-filet',
    'vanne-air',
  ),
  ...remplir(TROUS, 3170, 3530, 88, 'tour-controle', 'amplis-cors', 'lampe-pont', 'radar'),
  // Le couloir du vent : que des manches à air.
  ...remplir(
    TROUS,
    3560,
    4900,
    76,
    'manche-air',
    'helice-mat',
    'lampe-pont',
    'radar',
    'manche-air',
    'chaine-tas',
  ),
  ...remplir(TROUS, 4940, 5860, 88, 'amplis-cors', 'lampe-pont', 'tour-controle', 'amplis-cors'),
  // Le pont du Baron.
  ...remplir(
    TROUS,
    8650,
    9890,
    84,
    'tour-controle',
    'lampe-pont',
    'amplis-cors',
    'vanne-air',
    'radar',
    'caisses-filet',
    'helice-mat',
  ),
  ...remplir(
    TROUS,
    9900,
    longueur,
    90,
    'amplis-cors',
    'lampe-pont',
    'radar',
    'amplis-cors',
    'manche-air',
  ),
];

export const CIEL: Theme = {
  lointains: [
    { nom: 'flotte-air', vitesse: 0.2, y: SOL - 4 - taille('flotte-air').h, decalage: 60 },
  ],
  fond: 'nuages',
  sol: { nom: 'sol-ciel', dessus: 5 },
  passerelle: { nom: 'tole-pendue', dessus: 116, coupe: 108, suspendue: true },
  barricade: 'barricade-ciel',
  flaque: ['#4a5690', '#97a0cc', '#f2eefa'],
  wagon: 'drone',
  pendu: 'bombe-artichaut',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    // Le quai, au lever du soleil.
    { x: 0, c: [170, 90, 60, 0.16] },
    { x: 1900, c: [170, 90, 60, 0.16] },
    // Entre les ballons, en plein ciel.
    { x: 2300, c: [60, 130, 200, 0.2] },
    { x: 3300, c: [60, 130, 200, 0.2] },
    // Le couloir du vent, gris d'orage.
    { x: 3700, c: [30, 40, 70, 0.42] },
    { x: 4800, c: [30, 40, 70, 0.42] },
    { x: 5500, c: [120, 60, 90, 0.24] },
    // L'avion, au-dessus des nuages roses.
    { x: 6200, c: [220, 110, 110, 0.18] },
    { x: 7600, c: [120, 90, 200, 0.22] },
    { x: 8500, c: [120, 90, 200, 0.22] },
    // Le pont du Baron, le soir.
    { x: 9000, c: [90, 30, 60, 0.34] },
    { x: 9900, c: [40, 60, 40, 0.34] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(['avant-crochets', 'avant-helice', 'avant-poutres'], 800, 0, longueur * 1.6, 300),
};
