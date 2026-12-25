import { SOL } from '../regles';
import { rangee, semer, type Objet, type Theme } from './decor';
import { taille, type NomSprite } from './sprites';

/**
 * Plan du milieu (glisse à mi-vitesse) : une rangée d'arbres, les grands bâtiments, puis ce qui
 * pousse devant. Un x ici correspond à peu près au double dans le jardin.
 */
const MILIEU: Objet[] = [
  ...semer(['arbre-1', 'arbre-2', 'arbre-2', 'arbre-1', 'arbre-2'], 190, SOL - 27, 4200, 20),
  ...rangee(
    SOL - 24,
    ['cabane', 330],
    ['moulin', 760],
    ['serre', 1190],
    ['cabane', -1640],
    ['moulin', -2030],
    ['portail', 2420],
    ['serre', -2800],
    ['cabane', 3180],
    ['moulin', 3520],
    ['serre', 3860],
  ),
  ...semer(
    ['mais-seche', 'epouvantail', 'bac-choux', 'rames', 'epouvantail-feu', 'foin', 'bac-feu'],
    118,
    SOL - 15,
    4200,
    110,
  ),
];

/**
 * Dans le jardin, juste derrière les héros. Chaque partie du niveau a son ambiance : l'entrée,
 * les citrouilles, le marais, la serre, les tombes du potager, la scène de concert.
 */
const PROCHE: Objet[] = rangee(
  SOL + 1,
  // L'entrée du jardin.
  ['panneau', 190],
  ['tournesol', 262],
  ['cloture', 345],
  ['lampadaire', 430],
  ['brouette', 500],
  ['mais-seche', 640],
  ['mais-seche', -720],
  ['tonneaux', 800],
  ['puits', 890],
  ['tournesol', -945],
  ['cloture', 1180],
  ['foin', 1385],
  // Le champ de citrouilles : première bataille.
  ['citrouilles', 1470],
  ['lampadaire', 1545],
  ['caisses', 1620],
  ['cloture', 1720],
  ['carotte-geante', 1800],
  ['citrouilles', -1880],
  ['rames', 1950],
  ['compost', 2040],
  // Le marais violet.
  ['champignons', 2130],
  ['arche', 2230],
  ['champignons', -2350],
  ['chou-geant', 2430],
  ['champignons', 2560],
  ['compost', 2650],
  ['bulbes', 2745],
  ['muret', 2850],
  // La vieille ferme : deuxième bataille.
  ['lampadaire', 2990],
  ['tonneaux', 3065],
  ['foin', 3310],
  ['cloture', 3400],
  ['carotte-geante', -3480],
  ['bulbes', 3560],
  ['tournesol', 3660],
  ['mais-seche', 3740],
  ['puits', 3850],
  ['muret', -3920],
  // Le cimetière des légumes.
  ['portail', 4075],
  ['tombe', 4190],
  ['champignons', 4270],
  ['tombe', -4380],
  ['arche', 4470],
  ['tombe', 4580],
  ['lampadaire', -4650],
  ['citrouilles', 4740],
  ['tombe', 4810],
  // Vers la scène de concert.
  ['banniere', 4930],
  ['amplis', 5070],
  ['guitare-plantee', 5180],
  ['cloture', 5290],
  ['banniere', 5400],
  ['tonneaux', 5500],
  ['projecteur', -5570],
  ['amplis', 5750],
  // La scène : le tank-patate.
  ['projecteur', -5925],
  ['amplis', 6000],
  ['guitare-plantee', 6150],
  ['banniere', 6260],
  ['amplis', 6340],
  ['citrouilles', 6430],
  ['projecteur', 6510],
  ['banniere', 6600],
  ['amplis', 6690],
);

/** Tout devant, presque noir. */
const PLANTES: NomSprite[] = [
  'avant-feuille',
  'avant-ronces',
  'avant-poteau',
  'avant-chou',
  'avant-ronces',
  'avant-fourche',
];
const AVANT: Objet[] = semer(PLANTES, 330, 0, 11200, 60);

export const JARDIN: Theme = {
  lointains: [
    { nom: 'collines', vitesse: 0.18, y: SOL - 158, decalage: 0 },
    { nom: 'horizon', vitesse: 0.32, y: SOL - 22 - taille('horizon').h, decalage: 60 },
  ],
  sol: { nom: 'sol', dessus: 9 },
  passerelle: { nom: 'planche', dessus: 7, coupe: taille('planche').h - 14 },
  barricade: 'sacs',
  flaque: ['#3c1259', '#7b22b4', '#c264f0'],
  wagon: 'wagonnet',
  pendu: 'stalactite',
  neige: false,
  chauvesSouris: true,
  ambiances: [],
  milieu: MILIEU,
  proche: PROCHE,
  avant: AVANT,
};
