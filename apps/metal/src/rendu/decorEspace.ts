import { ESPACE as NIVEAU, SOL } from '../regles';
import { remplir, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

const { boue, barrieres = [], longueur } = NIVEAU;
/** Rien au-dessus du vide, ni derrière une barrière d'énergie. */
const TROUS = [...boue, ...barrieres.map(({ x }) => ({ x: x - 8, l: 16 }))];

/** Dômes, fusées et antennes sur le sol de la lune, et ce qui flotte au-dessus. */
const MILIEU: Objet[] = [
  ...semer(
    [
      'grande-fusee',
      'dome',
      'antenne',
      'radiotelescope',
      'cristaux-lune',
      'dome',
      'grande-fusee',
      'antenne',
      'cristaux-lune',
    ],
    134,
    SOL - 22,
    longueur * 0.55,
    40,
  ),
  ...semer(
    ['cratere', 'panneau-solaire', 'buggy', 'roche-lune', 'cratere', 'cristaux-lune'],
    118,
    SOL - 6,
    longueur * 0.55,
    100,
  ),
  ...semer(['satellite', 'caisse-flottante', 'satellite'], 390, SOL - 150, longueur * 0.55, 210),
];

const PROCHE: Objet[] = [
  // La piste d'alunissage.
  ...remplir(
    TROUS,
    80,
    1500,
    86,
    'gyrophare',
    'fusee-jouet',
    'parabole',
    'tuyaux-acier',
    'console',
    'borne',
    'fusee-jouet',
  ),
  ...remplir(TROUS, 1530, 2040, 90, 'amplis-violets', 'gyrophare', 'console', 'amplis-violets'),
  // Le champ de cratères.
  ...remplir(
    TROUS,
    2060,
    3140,
    82,
    'parabole',
    'borne',
    'roche-lune',
    'tuyaux-acier',
    'cristaux-lune',
    'gyrophare',
  ),
  ...remplir(TROUS, 3170, 3470, 88, 'console', 'amplis-violets', 'borne', 'parabole'),
  // Le couloir d'énergie.
  ...remplir(
    TROUS,
    3500,
    4900,
    74,
    'console',
    'tube-orange',
    'borne',
    '-console',
    'tuyaux-acier',
    'gyrophare',
    'tube-orange',
  ),
  ...remplir(TROUS, 4940, 5480, 88, 'amplis-violets', 'tube-orange', 'borne', 'amplis-violets'),
  // La grande sortie, dans la panne de courant : ce sont les bornes qui éclairent.
  ...remplir(
    TROUS,
    5490,
    6940,
    70,
    'borne',
    'parabole',
    'gyrophare',
    'borne',
    'cristaux-lune',
    'tube-orange',
  ),
  ...remplir(TROUS, 6980, 7440, 88, 'amplis-violets', 'gyrophare', 'console', 'amplis-violets'),
  // Les serres de carottes.
  ...remplir(
    TROUS,
    7450,
    8880,
    70,
    'carotte-dome',
    'tube-orange',
    'carotte-dome',
    'borne',
    'carotte-dome',
    'console',
  ),
  // La salle du trône.
  ...remplir(
    TROUS,
    8900,
    longueur,
    86,
    'amplis-violets',
    'borne',
    'cristaux-lune',
    'amplis-violets',
    'tube-orange',
    'borne',
  ),
];

/** Les arches de la station montent jusque-là. */
const TOIT = SOL - 26 - taille('base').h;

export const ESPACE: Theme = {
  lointains: [{ nom: 'base', vitesse: 0.2, y: TOIT - 2, decalage: 60 }],
  toit: TOIT,
  sol: { nom: 'sol-espace', dessus: 2 },
  passerelle: { nom: 'dalle-pendue', dessus: 95, coupe: 88, suspendue: true },
  barricade: 'barricade-espace',
  flaque: ['#0d0820', '#38e6f7', '#f4ffff'],
  wagon: 'plateau-ion',
  pendu: 'meteorite',
  neige: false,
  chauvesSouris: false,
  nuits: [{ x: 5600, l: 1300 }],
  ambiances: [
    // La piste, au clair de Terre.
    { x: 0, c: [40, 50, 130, 0.2] },
    { x: 1900, c: [40, 50, 130, 0.2] },
    // Les cratères, sous une pluie rose.
    { x: 2200, c: [140, 30, 110, 0.24] },
    { x: 3300, c: [140, 30, 110, 0.24] },
    // Le couloir d'énergie, cyan.
    { x: 3700, c: [0, 110, 130, 0.3] },
    { x: 4900, c: [0, 110, 130, 0.3] },
    { x: 5600, c: [20, 10, 60, 0.36] },
    { x: 6900, c: [20, 10, 60, 0.36] },
    // Les serres, orange carotte.
    { x: 7300, c: [170, 80, 20, 0.22] },
    { x: 8700, c: [170, 80, 20, 0.22] },
    // La salle du trône.
    { x: 9000, c: [90, 10, 90, 0.34] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(
    ['avant-roches-lune', 'avant-antennes', 'avant-ronces-lune'],
    800,
    0,
    longueur * 1.6,
    300,
  ),
};
