import { PIRATES as NIVEAU, SOL } from '../regles';
import { remplir, semer, type Objet, type Theme } from './decor';
import { taille } from './sprites';

const { boue, longueur } = NIVEAU;

/** Le port, les îles et les autres navires, dans la brume du large. */
const MILIEU: Objet[] = [
  ...semer(
    ['proue', 'palmiers', 'vigie', 'phare', 'mat-casse', 'proue', 'palmiers', 'vigie'],
    168,
    SOL - 20,
    longueur * 0.55,
    40,
  ),
  ...semer(
    ['epaves', 'recif', 'barque', 'bouee', 'ancre', 'recif', 'bouee', 'barque'],
    118,
    SOL - 6,
    longueur * 0.55,
    110,
  ),
];

const PROCHE: Objet[] = [
  // Le port : la cabine, le butin, la première mâture.
  ...remplir(
    boue,
    90,
    1500,
    88,
    'cabine-pont',
    'coffre',
    'pile-tonneaux',
    'lanterne-pont',
    'mat',
    'cordages',
    '-canon-pont',
    'pile-boulets',
  ),
  ...remplir(boue, 1530, 2100, 92, 'amplis-pont', 'mat', 'coffre', 'lanterne-pont', '-cabine-pont'),
  // La mâture, au-dessus de l'eau.
  ...remplir(boue, 2150, 3140, 84, 'mat', 'lanterne-pont', 'cordages', 'mat', 'pile-tonneaux'),
  ...remplir(boue, 3170, 3460, 88, 'cabine-pont', 'barre', 'lanterne-pont'),
  // La bordée : tous les canons sont de sortie.
  ...remplir(
    boue,
    3580,
    4900,
    86,
    '-canon-pont',
    'pile-boulets',
    'lanterne-pont',
    '-canon-pont',
    'mat',
    'pile-boulets',
    'cordages',
  ),
  // Le concert du troisième navire.
  ...remplir(
    boue,
    4950,
    5470,
    88,
    'amplis-pont',
    'barre',
    'amplis-pont',
    'lanterne-pont',
    'coffre',
  ),
  // La cale aux tonneaux.
  ...remplir(
    boue,
    5490,
    6950,
    84,
    'pile-tonneaux',
    'lanterne-pont',
    '-pile-tonneaux',
    'cordages',
    'cabine-pont',
    'pile-tonneaux',
    'coffre',
  ),
  // La tempête.
  ...remplir(
    boue,
    6980,
    8640,
    88,
    'mat',
    'lanterne-pont',
    'barre',
    'cordages',
    '-mat',
    'canon-pont',
    'pile-tonneaux',
  ),
  // Le navire du capitaine.
  ...remplir(
    boue,
    8690,
    longueur,
    90,
    'coffre',
    'amplis-pont',
    'lanterne-pont',
    'coffre',
    'mat',
    'amplis-pont',
    'barre',
  ),
];

export const PIRATES: Theme = {
  lointains: [{ nom: 'flotte', vitesse: 0.2, y: SOL + 6 - taille('flotte').h, decalage: 60 }],
  fond: 'mer',
  sol: { nom: 'sol-pont', dessus: 5 },
  passerelle: { nom: 'planche-pendue', dessus: 80, coupe: 74, suspendue: true },
  barricade: 'barricade-pirate',
  flaque: ['#0e3a4a', '#1c7a88', '#7fd6cc'],
  wagon: 'radeau-pirate',
  pendu: 'bombe-oignon',
  neige: false,
  chauvesSouris: false,
  ambiances: [
    // Le port au couchant.
    { x: 0, c: [120, 70, 20, 0.16] },
    { x: 1900, c: [120, 70, 20, 0.16] },
    // La mâture, turquoise.
    { x: 2300, c: [10, 90, 100, 0.26] },
    { x: 3400, c: [10, 90, 100, 0.26] },
    // La bordée, rouge de poudre.
    { x: 3700, c: [150, 50, 24, 0.28] },
    { x: 4800, c: [150, 50, 24, 0.28] },
    // La cale, sombre et dorée.
    { x: 5400, c: [70, 34, 10, 0.5] },
    { x: 6850, c: [70, 34, 10, 0.5] },
    // La tempête, bleu nuit.
    { x: 7200, c: [8, 22, 60, 0.6] },
    { x: 8400, c: [8, 22, 60, 0.6] },
    // Le navire du capitaine.
    { x: 8800, c: [60, 24, 70, 0.36] },
  ],
  milieu: MILIEU,
  proche: PROCHE,
  avant: semer(['avant-barre', 'avant-echelles', 'avant-tonneaux'], 760, 0, longueur * 1.6, 300),
};
