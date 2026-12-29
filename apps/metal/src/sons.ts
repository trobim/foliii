import { Volume } from '@foliii/navigateur';
import { ENNEMIS, type Evenement, type Fusil } from './regles';

/**
 * Tous les sons sont fabriqués par le navigateur (aucun fichier) : musique et riffs composés pour
 * Popcorn Metal. Les notes sont en demi-tons à partir du mi grave de la guitare (82,4 Hz).
 */
const MI = 82.41;
const hz = (n: number): number => MI * 2 ** (n / 12);
const VOLUME_BRUITS = 0.7;
const VOLUME_MUSIQUE = 0.24;

type Riff = { double: number; notes: (number | null)[]; caisse: number[]; grosse: number[] };
/** Un double croche par case. `null` : on laisse sonner. */
const JARDIN: Riff = {
  double: 60 / 148 / 4,
  notes: [
    ...[0, null, 0, 0, 3, null, 0, 0, 5, null, 0, 0, 6, 5, 3, null],
    ...[0, null, 0, 0, 3, null, 0, 0, 8, null, 7, null, 3, null, 2, null],
    ...[0, null, 0, 0, 3, null, 0, 0, 5, null, 0, 0, 6, 5, 3, null],
    ...[-2, null, -2, -2, 1, null, -2, -2, 3, null, 2, null, 1, null, -1, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11],
};
/** La serre : plus lourd et plus lent, avec un ricanement en haut du manche. */
const SERRE: Riff = {
  double: 60 / 132 / 4,
  notes: [
    ...[0, null, null, 0, 1, null, 0, null, 6, null, 5, null, 1, null, 0, null],
    ...[0, null, null, 0, 1, null, 0, null, 8, 7, 6, 5, 4, null, 3, null],
    ...[0, null, null, 0, 1, null, 0, null, 6, null, 5, null, 1, null, 0, null],
    ...[3, null, null, 3, 4, null, 3, null, -2, -1, 0, 1, 12, null, 11, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 7, 8, 10],
};
/** La grotte : un galop de mineur, avec l'écho qui répond dans le grave. */
const GROTTE: Riff = {
  double: 60 / 140 / 4,
  notes: [
    ...[0, null, 0, 0, 0, null, 0, 0, 3, null, 3, 3, 2, null, 2, 2],
    ...[0, null, 0, 0, 0, null, 0, 0, 7, null, 6, null, 3, null, 1, null],
    ...[0, null, 0, 0, 0, null, 0, 0, 3, null, 3, 3, 2, null, 2, 2],
    ...[-4, null, -4, -4, -2, null, -2, -2, 0, 3, 5, 6, 7, null, null, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 3, 8, 10, 11],
};
/** Le supermarché : une marche glacée, et une petite musique de rayon qui a mal tourné. */
const FRIGO: Riff = {
  double: 60 / 156 / 4,
  notes: [
    ...[0, null, 0, null, 7, null, 6, null, 0, 0, 3, null, 5, null, 3, null],
    ...[0, null, 0, null, 7, null, 8, null, 0, 0, 10, null, 8, null, 7, null],
    ...[-4, null, -4, null, 3, null, 2, null, -4, -4, 0, null, 2, null, 0, null],
    ...[-2, null, -2, null, 5, null, 3, null, 12, 10, 8, 7, 6, 5, 3, 1],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 6, 8, 10, 14],
};
/** Le volcan : le plus rapide, une cavalcade qui grimpe jusqu'au cratère. */
const VOLCAN: Riff = {
  double: 60 / 164 / 4,
  notes: [
    ...[0, 0, 12, 0, 0, 10, 0, 0, 8, 0, 0, 7, 0, 0, 5, 7],
    ...[0, 0, 12, 0, 0, 10, 0, 0, 8, 0, 0, 7, 8, 7, 5, 3],
    ...[-4, -4, 8, -4, -4, 7, -4, -4, 5, -4, -4, 3, -4, -4, 2, 3],
    ...[-2, -2, 10, -2, -2, 8, -2, -2, 7, null, 8, null, 10, null, 11, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 3, 6, 8, 10, 11, 14],
};
/** Le train : un galop de roues sur les rails, et le sifflet qui répond. */
const TRAIN: Riff = {
  double: 60 / 152 / 4,
  notes: [
    ...[0, null, 0, 0, 0, null, 0, 0, 3, null, 5, null, 0, null, 0, 0],
    ...[0, null, 0, 0, 0, null, 0, 0, 7, null, 5, null, 3, null, 5, null],
    ...[5, null, 5, 5, 5, null, 5, 5, 8, null, 10, null, 5, null, 5, 5],
    ...[0, null, 0, 0, 3, null, 3, 3, 12, null, 10, 12, null, 10, 7, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 4, 7, 8, 11, 12, 15],
};
/** Les pirates : une chanson de marins à trois temps cassés, qui tangue. */
const PIRATES: Riff = {
  double: 60 / 144 / 4,
  notes: [
    ...[0, null, 0, 3, null, 3, 5, null, 5, 7, null, 7, 8, null, 7, null],
    ...[5, null, 5, 7, null, 5, 3, null, 3, 5, null, 3, 2, null, -2, null],
    ...[0, null, 0, 3, null, 3, 5, null, 5, 7, null, 7, 10, null, 12, null],
    ...[8, null, 8, 7, null, 5, 3, null, 2, 3, null, 2, 0, null, null, null],
  ],
  caisse: [3, 9, 12],
  grosse: [0, 6, 8, 14],
};
/** Le marais : lent et lourd, trois notes qui rôdent, et de grands silences. */
const MARAIS: Riff = {
  double: 60 / 132 / 4,
  notes: [
    ...[0, null, null, 0, null, null, 6, null, 5, null, null, 5, null, null, 1, null],
    ...[0, null, null, 0, null, null, 8, null, 7, null, 6, null, null, null, null, null],
    ...[0, null, null, 0, null, null, 6, null, 5, null, null, 5, null, 8, 6, null],
    ...[-4, null, -4, null, -3, null, -3, null, 1, null, 1, null, 0, 0, 0, 0],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 8, 11],
};
/** L'usine : une machine qui martèle, avec des à-coups qui ne tombent jamais où on les attend. */
const USINE: Riff = {
  double: 60 / 148 / 4,
  notes: [
    ...[0, 0, null, 0, null, 0, 0, null, 0, null, 6, null, 5, null, 3, null],
    ...[0, 0, null, 0, null, 0, 0, null, 0, null, 8, null, 6, null, 5, null],
    ...[3, 3, null, 3, null, 3, 3, null, 5, 5, null, 5, null, 5, 5, null],
    ...[0, 0, null, 0, null, 0, 1, null, 3, null, 1, null, 0, null, -2, null],
  ],
  caisse: [4, 7, 12],
  grosse: [0, 1, 3, 5, 8, 10, 14],
};
/** Le ciel : la plus aérienne, de grands sauts d'octave sur une charge de cavalerie. */
const CIEL: Riff = {
  double: 60 / 158 / 4,
  notes: [
    ...[0, null, 0, 0, 12, null, 0, 0, 10, null, 0, 0, 7, null, 0, 0],
    ...[8, null, 8, 8, 12, null, 8, 8, 15, null, 14, null, 12, null, 10, null],
    ...[-2, null, -2, -2, 10, null, -2, -2, 14, null, -2, -2, 10, null, -2, -2],
    ...[3, null, 3, 3, 7, null, 10, null, 12, null, 14, null, 15, null, 14, 12],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 3, 6, 8, 10, 11, 14],
};
/** L'espace : lent et large comme un orgue, avec des arpèges qui clignotent au-dessus. */
const ESPACE: Riff = {
  double: 60 / 136 / 4,
  notes: [
    ...[0, 12, 15, 19, 0, 12, 15, 19, 0, 12, 15, 22, 0, 12, 19, 15],
    ...[-4, 8, 12, 15, -4, 8, 12, 15, -4, 8, 12, 20, -4, 8, 15, 12],
    ...[-7, 5, 8, 12, -7, 5, 8, 12, -7, 5, 8, 17, -7, 5, 12, 8],
    ...[-5, 7, 11, 14, -5, 7, 11, 14, -5, null, -5, null, -1, null, 2, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 10, 14],
};
/** Le récif : du surf sous l'eau, des vagues qui montent et retombent. */
const RECIF: Riff = {
  double: 60 / 160 / 4,
  notes: [
    ...[0, null, 0, 3, 0, null, 7, null, 5, null, 5, 7, 5, null, 3, null],
    ...[0, null, 0, 3, 0, null, 10, null, 8, null, 7, null, 5, null, 3, null],
    ...[5, null, 5, 8, 5, null, 12, null, 10, null, 10, 12, 10, null, 8, null],
    ...[7, null, 7, 8, 7, null, 5, null, 3, 5, 3, 2, 0, null, null, null],
  ],
  caisse: [4, 6, 12],
  grosse: [0, 3, 8, 10],
};
/** Les algues et les courants : des arpèges qui tournent comme l'eau. */
const COURANTS: Riff = {
  double: 60 / 150 / 4,
  notes: [
    ...[0, 7, 12, 7, 0, 7, 10, 7, 0, 7, 12, 7, 0, 7, 15, 14],
    ...[-4, 3, 8, 3, -4, 3, 12, 3, -4, 3, 8, 3, -4, 3, 10, 8],
    ...[-2, 5, 10, 5, -2, 5, 14, 5, -2, 5, 10, 5, -2, 5, 12, 10],
    ...[0, null, 0, 0, 3, null, 3, 3, 5, null, 5, 5, 7, null, 10, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11, 14],
};
/** L'épave et les abysses : lourd, lent, avec un sonar tout en haut. */
const ABYSSES: Riff = {
  double: 60 / 124 / 4,
  notes: [
    ...[0, null, null, null, 24, null, 0, null, 1, null, null, null, 24, null, 0, null],
    ...[0, null, null, null, 24, null, 0, null, -2, null, null, null, 25, null, -4, null],
    ...[0, null, null, null, 24, null, 0, null, 6, null, null, 5, null, null, 1, null],
    ...[-4, -4, null, -4, -2, -2, null, -2, 0, 0, null, 0, 1, null, null, null],
  ],
  caisse: [4, 12],
  grosse: [0, 6, 8, 14],
};
/** Le port et le palais : une marche militaire qui a bu la tasse. */
const PORT: Riff = {
  double: 60 / 154 / 4,
  notes: [
    ...[0, null, 0, 0, 0, null, 3, null, 2, null, 2, 2, 2, null, 5, null],
    ...[3, null, 3, 3, 7, null, 6, null, 3, null, 2, null, 0, null, -1, null],
    ...[0, null, 0, 0, 0, null, 3, null, 2, null, 2, 2, 2, null, 8, null],
    ...[7, null, 6, null, 5, null, 3, null, 2, 2, 2, 2, -1, null, 0, null],
  ],
  caisse: [4, 7, 12, 14, 15],
  grosse: [0, 2, 8, 10],
};
/** La jungle : un gros riff de tambours, qui marche comme un dinosaure. */
const JUNGLE: Riff = {
  double: 60 / 138 / 4,
  notes: [
    ...[0, null, null, 0, null, 0, 3, null, 0, null, null, 0, null, 5, 3, null],
    ...[0, null, null, 0, null, 0, 3, null, 7, null, 5, null, 3, 5, 3, null],
    ...[-2, null, null, -2, null, -2, 1, null, -2, null, null, -2, null, 3, 1, null],
    ...[0, null, 0, 3, 5, null, 6, 5, 3, null, 0, null, 10, null, 7, null],
  ],
  caisse: [4, 10, 12],
  grosse: [0, 2, 3, 6, 8, 11, 14],
};
/** La cavalcade et les falaises : au grand galop. */
const GALOP: Riff = {
  double: 60 / 168 / 4,
  notes: [
    ...[0, null, 0, 0, 7, null, 7, 7, 8, null, 7, null, 5, null, 3, null],
    ...[0, null, 0, 0, 7, null, 7, 7, 10, null, 8, null, 7, null, 5, null],
    ...[-4, null, -4, -4, 3, null, 3, 3, -2, null, -2, -2, 5, null, 5, 5],
    ...[0, null, 0, 0, 12, null, 10, null, 8, null, 7, null, 5, 3, 2, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 3, 6, 7, 8, 10, 11, 14, 15],
};
/** Le goudron et le cratère : très lourd, avec des pas de géant. */
const REX: Riff = {
  double: 60 / 126 / 4,
  notes: [
    ...[0, null, null, null, 0, 0, null, 1, null, null, 0, null, 6, null, 5, null],
    ...[0, null, null, null, 0, 0, null, 1, null, null, 3, null, 1, null, -2, null],
    ...[0, null, null, null, 0, 0, null, 1, null, null, 0, null, 8, null, 7, null],
    ...[-4, null, -4, null, -2, null, -2, null, 0, 1, 3, 4, 6, null, null, null],
  ],
  caisse: [4, 12],
  grosse: [0, 1, 6, 8, 9, 14],
};
/** La ville néon : un riff serré comme une machine, avec un arpège qui clignote en haut. */
const NEON: Riff = {
  double: 60 / 144 / 4,
  notes: [
    ...[0, 0, 12, 0, 0, 10, 0, 0, 0, 0, 12, 0, 0, 15, 14, 12],
    ...[-4, -4, 8, -4, -4, 7, -4, -4, -4, -4, 8, -4, -4, 12, 10, 8],
    ...[-2, -2, 10, -2, -2, 8, -2, -2, -2, -2, 10, -2, -2, 14, 12, 10],
    ...[0, 0, 12, 0, 0, 10, 0, 0, 3, 3, 15, 3, 5, 5, 7, null],
  ],
  caisse: [4, 12],
  grosse: [0, 4, 8, 12],
};
/** L'autoroute et les toits : plein gaz. */
const BITUME: Riff = {
  double: 60 / 176 / 4,
  notes: [
    ...[0, null, 0, 0, 0, null, 3, null, 0, null, 0, 0, 5, null, 3, null],
    ...[0, null, 0, 0, 0, null, 3, null, 7, null, 6, null, 5, null, 3, null],
    ...[-4, null, -4, -4, -4, null, 0, null, -2, null, -2, -2, 2, null, 0, null],
    ...[0, null, 0, 0, 12, 10, 7, 5, 12, 10, 7, 5, 3, 5, 3, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 6, 8, 10, 14],
};
/** La tour et le gratte-ciel : le plus gros concert de la ville. */
const SCENE: Riff = {
  double: 60 / 128 / 4,
  notes: [
    ...[0, null, null, 0, 0, null, 3, null, null, 0, null, 0, 7, null, 6, null],
    ...[0, null, null, 0, 0, null, 3, null, null, 0, null, 5, 3, null, 1, null],
    ...[-4, null, null, -4, -4, null, 0, null, null, -4, null, -4, 3, null, 2, null],
    ...[-2, null, null, -2, -2, null, 1, 3, 5, 6, 7, 8, 10, null, 12, null],
  ],
  caisse: [4, 12],
  grosse: [0, 4, 8, 12, 14],
};
/** Le désert : la gamme qui serpente, lourde comme une caravane de métal. */
const DESERT: Riff = {
  double: 60 / 132 / 4,
  notes: [
    ...[0, null, 0, 1, 4, null, 1, 0, 0, null, 0, 1, 5, 4, 1, null],
    ...[0, null, 0, 1, 4, null, 5, 4, 7, null, 5, 4, 5, 4, 1, null],
    ...[-2, null, -2, 0, 1, null, 0, -2, -2, null, -2, 0, 4, 1, 0, null],
    ...[0, null, 0, 1, 4, 5, 7, 8, 7, 5, 4, 1, 0, null, 0, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11],
};
/** Le tapis volant et le fleuve : la même gamme, au galop. */
const CARAVANE: Riff = {
  double: 60 / 172 / 4,
  notes: [
    ...[0, null, 0, 0, 4, null, 1, 0, 0, null, 0, 0, 5, 4, 1, 0],
    ...[0, null, 0, 0, 7, null, 8, 7, 5, null, 4, 5, 4, 1, 0, null],
    ...[1, null, 1, 1, 5, null, 4, 1, 1, null, 1, 1, 8, 7, 5, 4],
    ...[0, 1, 4, 5, 7, 5, 4, 1, 0, 1, 4, 5, 12, null, 11, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 6, 8, 10, 14],
};
/** Dans la pierre : lent, très lourd, avec des pas qui résonnent. */
const TOMBE: Riff = {
  double: 60 / 104 / 4,
  notes: [
    ...[0, null, null, null, 0, null, 1, null, null, null, 0, null, 4, null, 1, null],
    ...[0, null, null, null, 0, null, 1, null, 7, null, 6, null, 4, null, 1, null],
    ...[-4, null, null, null, -4, null, -3, null, null, null, -4, null, 0, null, -3, null],
    ...[0, null, 0, null, 1, null, 4, null, 5, null, 4, null, 1, null, 0, null],
  ],
  caisse: [8],
  grosse: [0, 4, 6, 12],
};
/** Le château : une fanfare de chevaliers, jouée très fort. */
const CHATEAU: Riff = {
  double: 60 / 140 / 4,
  notes: [
    ...[0, null, 0, 0, 7, null, 7, null, 8, 7, 5, 7, 3, null, 2, null],
    ...[0, null, 0, 0, 7, null, 10, null, 12, null, 10, 8, 7, null, 5, null],
    ...[-4, null, -4, -4, 3, null, 3, null, 5, 3, 2, 3, -2, null, 2, null],
    ...[0, null, 3, null, 5, null, 7, null, 8, 7, 5, 3, 2, null, -1, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 6, 8, 10],
};
/** À dos de dragon : la même fanfare, au grand galop. */
const TOURNOI: Riff = {
  double: 60 / 180 / 4,
  notes: [
    ...[0, 0, null, 0, 0, null, 7, 7, null, 7, 8, 7, 5, null, 3, null],
    ...[0, 0, null, 0, 0, null, 10, 10, null, 12, 10, 8, 7, null, 5, null],
    ...[-4, -4, null, -4, -4, null, 3, 3, null, 3, 5, 3, 2, null, -2, null],
    ...[-2, -2, null, -2, 2, null, 5, 5, null, 7, 8, 7, 11, null, 12, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11, 14],
};
/** Les cachots et la tour : des pas lents dans l'escalier. */
const CACHOT: Riff = {
  double: 60 / 108 / 4,
  notes: [
    ...[0, null, null, 0, null, null, 6, null, 5, null, 3, null, 2, null, null, null],
    ...[0, null, null, 0, null, null, 8, null, 7, null, 6, null, 3, null, 2, null],
    ...[-5, null, null, -5, null, null, 1, null, 0, null, -2, null, -4, null, null, null],
    ...[0, null, 0, null, 2, null, 3, null, 6, null, 5, null, 2, null, -1, null],
  ],
  caisse: [8],
  grosse: [0, 3, 6, 10, 12],
};
/** La fête foraine : une valse d'orgue de Barbarie passée dans un ampli. */
const FETE: Riff = {
  double: 60 / 150 / 4,
  notes: [
    ...[0, null, 7, 7, 4, null, 7, 7, 0, null, 7, 7, 9, 7, 4, null],
    ...[-5, null, 5, 5, 2, null, 5, 5, -5, null, 5, 5, 7, 5, 2, null],
    ...[-3, null, 4, 4, 0, null, 4, 4, -3, null, 4, 4, 5, 4, 0, null],
    ...[-7, null, 0, 0, -5, null, 2, 2, 4, 5, 7, 9, 11, null, 12, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 6, 8, 10],
};
/** Le wagonnet et le chapiteau : la même fanfare, à toute allure. */
const CIRQUE: Riff = {
  double: 60 / 184 / 4,
  notes: [
    ...[0, 0, null, 0, 12, 11, 10, 11, 12, null, 7, null, 4, null, 0, null],
    ...[-5, -5, null, -5, 7, 6, 5, 6, 7, null, 5, null, 2, null, -1, null],
    ...[-3, -3, null, -3, 9, 8, 7, 8, 9, null, 4, null, 0, null, -3, null],
    ...[-7, null, -7, -5, null, -5, -1, 0, 2, 4, 5, 7, 11, null, 12, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11, 14],
};
/** La maison hantée : l'orgue descend l'escalier sans se presser. */
const HANTISE: Riff = {
  double: 60 / 112 / 4,
  notes: [
    ...[0, null, null, 0, 3, null, 6, null, 9, null, 6, null, 3, null, 2, null],
    ...[-1, null, null, -1, 2, null, 5, null, 8, null, 5, null, 2, null, 1, null],
    ...[-2, null, null, -2, 1, null, 4, null, 7, null, 4, null, 1, null, 0, null],
    ...[-4, null, -4, null, 3, null, 2, null, -1, null, 2, null, 5, null, 8, null],
  ],
  caisse: [8],
  grosse: [0, 3, 8, 11],
};
/** La grange : un banjo de bal campagnard, branché sur un ampli. */
const BANJO: Riff = {
  double: 60 / 168 / 4,
  notes: [
    ...[0, 4, 7, 12, 7, 4, 0, 4, 0, 4, 7, 9, 7, 4, 2, 4],
    ...[-7, -3, 0, 5, 0, -3, -7, -3, -5, -1, 2, 7, 2, -1, -5, null],
    ...[0, 4, 7, 12, 7, 4, 0, 4, 9, 7, 4, 7, 4, 2, 0, null],
    ...[-5, null, -5, -3, -1, null, 2, null, 0, null, 0, 4, 7, null, 12, null],
  ],
  caisse: [4, 12],
  grosse: [0, 6, 8, 14],
};
/** Le western : au galop vers le soleil couchant. */
const DUEL_OUEST: Riff = {
  double: 60 / 158 / 4,
  notes: [
    ...[0, null, 0, 0, 0, null, 0, 0, 7, null, 5, 7, 3, null, 0, null],
    ...[-2, null, -2, -2, -2, null, -2, -2, 5, null, 3, 5, 2, null, -2, null],
    ...[-4, null, -4, -4, -4, null, -4, -4, 3, null, 2, 3, 0, null, -4, null],
    ...[-5, null, -5, -5, -5, null, -5, -5, 7, null, 8, null, 7, 5, 3, 2],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 3, 8, 10, 11],
};
/** La piste de ski : tout schuss. */
const GLISSE: Riff = {
  double: 60 / 178 / 4,
  notes: [
    ...[0, null, 0, 7, null, 7, 9, null, 11, null, 9, 7, null, 4, null, 2],
    ...[-3, null, -3, 4, null, 4, 5, null, 7, null, 5, 4, null, 0, null, -1],
    ...[-7, null, -7, 0, null, 0, 2, null, 4, null, 5, 7, null, 9, null, 11],
    ...[-5, null, -5, 2, null, 2, 5, null, 7, 9, 11, 14, null, 12, null, null],
  ],
  caisse: [4, 12],
  grosse: [0, 3, 6, 8, 11],
};
const BOSS: Riff = {
  double: 60 / 172 / 4,
  notes: [
    ...[0, 0, 0, 1, 0, 0, 0, 3, 0, 0, 0, 1, 6, null, 5, null],
    ...[0, 0, 0, 1, 0, 0, 0, 3, 8, null, 7, null, 6, null, 1, null],
  ],
  caisse: [4, 12],
  grosse: [0, 2, 4, 6, 8, 10, 12, 14],
};
const SOLO = [24, 27, 29, 30, 31, 34, 36, 39, 36, 39, 41, 43];

const RIFFS = {
  potager: JARDIN,
  serre: SERRE,
  grotte: GROTTE,
  frigo: FRIGO,
  volcan: VOLCAN,
  train: TRAIN,
  pirates: PIRATES,
  marais: MARAIS,
  usine: USINE,
  ciel: CIEL,
  espace: ESPACE,
  recif: RECIF,
  algues: COURANTS,
  crique: RECIF,
  epave: ABYSSES,
  courants: COURANTS,
  port: PORT,
  abysses: ABYSSES,
  palais: PORT,
  fougeres: JUNGLE,
  nids: JUNGLE,
  cascade: GALOP,
  geysers: JUNGLE,
  cavalcade: GALOP,
  falaise: GALOP,
  goudron: REX,
  cratere: REX,
  ruelle: NEON,
  toits: BITUME,
  marche: NEON,
  metro: NEON,
  autoroute: BITUME,
  atelier: NEON,
  tour: SCENE,
  gratteciel: SCENE,
  dunes: DESERT,
  oasis: DESERT,
  souk: CARAVANE,
  temple: DESERT,
  tombeau: TOMBE,
  fleuve: CARAVANE,
  tresor: TOMBE,
  pyramide: TOMBE,
  pontlevis: CHATEAU,
  foret: CHATEAU,
  cuisines: CHATEAU,
  cachots: CACHOT,
  sortileges: CACHOT,
  remparts: TOURNOI,
  banquet: CHATEAU,
  donjon: CACHOT,
  autos: FETE,
  stands: FETE,
  manoir: HANTISE,
  roue: FETE,
  miroirs: HANTISE,
  montagnes: CIRQUE,
  voyance: HANTISE,
  chapiteau: CIRQUE,
  grange: BANJO,
  cave: CACHOT,
  cuisine: BITUME,
  ski: GLISSE,
  western: DUEL_OUEST,
  boss: BOSS,
};
export type Musique = keyof typeof RIFFS;
/** La musique d'un niveau ; celle du jardin tant qu'il n'a pas la sienne. */
export const musiqueDe = (niveau: string): Musique =>
  niveau in RIFFS ? (niveau as Musique) : 'potager';

export class Sons {
  private ctx: AudioContext | null = null;
  private sortie!: GainNode;
  private musique!: GainNode;
  private guitare!: AudioNode;
  /** La même guitare pour les bruitages : elle suit « Son », pas « Musique ». */
  private guitareBruit!: AudioNode;
  private bruit!: AudioBuffer;
  private riff: Riff | null = null;
  private pas = 0;
  private prochain = 0;
  private dernierTir = 0;
  readonly volumes = {
    son: new Volume(coffre, 'popcorn-metal.muet', 'popcorn-metal.volume-son'),
    musique: new Volume(coffre, 'popcorn-metal.sans-musique', 'popcorn-metal.volume-musique'),
  };

  constructor() {
    // Avant les curseurs, « Son » coupait aussi la musique : qui avait tout coupé garde le silence.
    const { son, musique } = this.volumes;
    if (!son.allume && !coffre.getItem('popcorn-metal.volume-musique') && musique.allume)
      musique.basculer();
    setInterval(() => this.avancerMusique(), 60);
  }

  /** À appeler depuis un geste du joueur : avant, les navigateurs interdisent le son. */
  reveiller(): void {
    if (!this.ctx) {
      if (!window.AudioContext) return;
      const ctx = new AudioContext();
      this.ctx = ctx;
      const limite = ctx.createDynamicsCompressor();
      limite.connect(ctx.destination);
      this.sortie = gain(ctx, 0, limite);
      this.musique = gain(ctx, 0, limite);
      this.suivre();
      this.guitare = ampli(ctx, this.musique);
      this.guitareBruit = ampli(ctx, gain(ctx, 0.34, this.sortie));
      this.bruit = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.bruit.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  dormir(): void {
    void this.ctx?.suspend();
  }

  /** Applique les réglages ; à appeler quand ils changent. */
  suivre(): void {
    if (!this.ctx) return;
    this.sortie.gain.value = VOLUME_BRUITS * this.volumes.son.force;
    this.musique.gain.value = VOLUME_MUSIQUE * this.volumes.musique.force;
  }

  jouerMusique(quoi: Musique | null): void {
    const riff = quoi && RIFFS[quoi];
    if (riff === this.riff) return;
    this.riff = riff;
    this.pas = 0;
    if (this.ctx) this.prochain = this.ctx.currentTime + 0.08;
  }

  // --- Musique ------------------------------------------------------------------------------

  private avancerMusique(): void {
    const { ctx, riff } = this;
    if (!ctx || !riff || ctx.state !== 'running') return;
    // Après une pause de l'onglet, on repart de maintenant au lieu de rattraper le retard.
    if (this.prochain < ctx.currentTime) this.prochain = ctx.currentTime + 0.05;
    while (this.prochain < ctx.currentTime + 0.25) {
      this.case(riff, this.prochain);
      this.prochain += riff.double;
      this.pas++;
    }
  }

  private case(riff: Riff, quand: number): void {
    const n = riff.notes.length;
    const note = riff.notes[this.pas % n];
    const temps = this.pas % 16;
    if (note !== null && note !== undefined) {
      const tenue = riff.notes[(this.pas + 1) % n] === null;
      this.accord(
        note,
        quand,
        riff.double * (tenue ? 1.9 : 0.75),
        tenue ? 0.3 : 0.24,
        this.guitare,
      );
      this.basse(note, quand, riff.double * (tenue ? 1.9 : 0.9));
    }
    if (riff.grosse.includes(temps)) this.grosseCaisse(quand);
    if (riff.caisse.includes(temps)) this.souffle(quand, 0.13, 1900, 0.5, this.musique);
    if (temps % 2 === 0) this.souffle(quand, 0.035, 8500, 0.2, this.musique, 'highpass');
    if (this.pas % n === 0) this.souffle(quand, 0.9, 6000, 0.25, this.musique, 'highpass');
  }

  /** Accord de puissance : la note, la quinte et l'octave, dans l'ampli saturé. */
  private accord(
    note: number,
    quand: number,
    duree: number,
    force: number,
    vers = this.guitareBruit,
  ): void {
    for (const n of [note, note + 7, note + 12])
      this.onde('sawtooth', hz(n), hz(n), quand, duree, force, vers);
  }

  private basse(note: number, quand: number, duree: number): void {
    this.onde('triangle', hz(note - 12), hz(note - 12), quand, duree, 0.9, this.musique);
  }

  private grosseCaisse(quand: number): void {
    this.onde('sine', 150, 42, quand, 0.13, 1.1, this.musique);
  }

  // --- Briques ------------------------------------------------------------------------------

  private onde(
    type: OscillatorType,
    de: number,
    a: number,
    quand: number,
    duree: number,
    force: number,
    vers: AudioNode,
  ): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(de, quand);
    if (a !== de) o.frequency.exponentialRampToValueAtTime(a, quand + duree);
    o.connect(enveloppe(ctx, quand, duree, force, vers));
    o.start(quand);
    o.stop(quand + duree + 0.02);
  }

  private souffle(
    quand: number,
    duree: number,
    frequence: number,
    force: number,
    vers: AudioNode,
    type: BiquadFilterType = 'bandpass',
    fin = frequence,
  ): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.bruit;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(frequence, quand);
    if (fin !== frequence) f.frequency.exponentialRampToValueAtTime(fin, quand + duree);
    s.connect(f).connect(enveloppe(ctx, quand, duree, force, vers));
    s.start(quand, Math.random() * 0.5, duree + 0.02);
  }

  // --- Bruitages ----------------------------------------------------------------------------

  evenement(e: Evenement): void {
    const { ctx, sortie: s } = this;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    switch (e.type) {
      case 'tir':
        if (e.fusil) {
          this.tirFusil(e.fusil, t);
          break;
        }
        if (e.heros === 'popcorn') {
          // « Pop » : jamais deux fois exactement pareil, et pas à chaque grain.
          if (t - this.dernierTir < 0.07) return;
          this.dernierTir = t;
          this.onde('triangle', 520 + Math.random() * 200, 150, t, 0.05, 0.28, s);
          this.souffle(t, 0.04, 2600, 0.22, s);
        } else if (e.heros === 'mimou') {
          // Le souffle continu du chalumeau.
          if (t - this.dernierTir < 0.09) return;
          this.dernierTir = t;
          this.souffle(t, 0.2, 900, 0.3, s, 'bandpass', 360);
        } else if (e.heros === 'poupi') {
          // « Pouf » : une boule bien tassée.
          this.onde('sine', 420, 120, t, 0.12, 0.36, s);
          this.souffle(t, 0.1, 5200, 0.22, s, 'highpass');
        } else {
          this.souffle(t, 0.32, 900, 0.7, s, 'bandpass', 260);
          this.onde('sawtooth', 170, 50, t, 0.2, 0.22, s);
        }
        break;
      case 'elan':
        if (e.heros === 'mimou') this.souffle(t, 0.4, 500, 0.8, s, 'bandpass', 1900);
        else this.souffle(t, 0.5, 6400, 0.4, s, 'highpass', 2400);
        break;
      case 'gele':
        for (let i = 0; i < 3; i++)
          this.onde('sine', 1500 + i * 420, 1420 + i * 420, t + i * 0.035, 0.16, 0.12, s);
        break;
      case 'tirEnnemi':
        if (
          [
            'pois',
            'bulbe',
            'pioche',
            'neige',
            'braise',
            'echalote',
            'gousse',
            'flammeche',
            'soupe',
            'cle',
            'bombe',
            'orbe',
            'meteorite',
            'piquant',
            'encre',
            'perle',
            'grenade',
            'torpille',
            'crachat',
            'vinaigre',
            'pointe',
            'cornichon',
            'coquille',
            'feuille',
            'goudron',
            'etoile',
            'balle',
            'pousse',
            'missile',
            'boulon',
            'vinyle',
            'pneu',
            'petit-roulant',
            'bandelette',
            'caillou',
            'or',
            'venin',
            'larme',
            'cuillere',
            'crouton',
            'potion',
            'petit-chou',
            'couronne',
            'petard',
            'tarte',
            'noyau',
            'jongle',
            'carte',
            'fourche',
            'botte-foin',
            'canette',
            'salade',
          ].includes(e.quoi)
        )
          this.onde('square', 880, 330, t, 0.07, 0.1, s);
        // Toute la piste s'allume d'un coup : chaque colonne chante doucement.
        else if (e.quoi === 'faisceau') this.onde('sawtooth', 660, 220, t, 0.2, 0.035, s);
        else if (e.quoi === 'fleche' || e.quoi === 'carreau' || e.quoi === 'trait') {
          this.souffle(t, 0.12, 3200, 0.3, s, 'bandpass', 900);
          this.onde('triangle', 620, 300, t, 0.08, 0.16, s);
        }
        // La magie : trois notes qui montent.
        else if (['pot', 'sort', 'malefice', 'flamme-bleue', 'double'].includes(e.quoi))
          for (const [i, f] of [523, 659, 988].entries())
            this.onde('sine', f, f, t + i * 0.08, 0.16, 0.2, s);
        else if (e.quoi === 'rune') this.souffle(t, 0.3, 1600, 0.14, s, 'lowpass', 500);
        // Des chaînes qui grincent.
        else if (e.quoi === 'herse' || e.quoi === 'cage')
          for (let i = 0; i < 4; i++)
            this.onde('square', 1500 - i * 130, 900, t + i * 0.07, 0.04, 0.06, s);
        // Un klaxon de fête foraine, puis des ailes qui battent.
        else if (e.quoi === 'auto' || e.quoi === 'nacelle')
          for (const f of [330, 415]) this.onde('square', f, f, t, 0.22, 0.07, s);
        // Le coup du duel claque sec ; tout ce qui est mou ou mouillé fait « plop ».
        else if (e.quoi === 'balle') this.souffle(t, 0.12, 4200, 0.6, s, 'bandpass', 700);
        else if (['spore', 'moisi', 'goutte', 'sauce', 'boule-neige'].includes(e.quoi))
          this.onde('sine', 300, 620, t, 0.09, 0.22, s);
        else if (e.quoi === 'balle-ronde' || e.quoi === 'avalanche')
          this.souffle(t, 0.6, 420, 0.5, s, 'lowpass', 160);
        else if (e.quoi === 'lasso') this.souffle(t, 0.35, 1400, 0.4, s, 'bandpass', 500);
        else if (e.quoi === 'nuee' || e.quoi === 'colombe')
          for (let i = 0; i < 3; i++)
            this.souffle(t + i * 0.06, 0.05, 2200, 0.24, s, 'bandpass', 900);
        else if (['mur', 'flamme-piment', 'maree', 'cerceau'].includes(e.quoi))
          this.souffle(t, 0.5, 900, 0.5, s, 'lowpass', 220);
        else if (e.quoi === 'laser') {
          this.onde('sawtooth', 1200, 180, t, 0.3, 0.2, s);
          this.onde('sine', 600, 90, t, 0.3, 0.2, s);
        } else if (e.quoi === 'harpon') {
          this.souffle(t, 0.16, 2600, 0.4, s, 'bandpass', 700);
          this.onde('triangle', 700, 240, t, 0.1, 0.2, s);
        } else {
          this.onde('sine', 130, 35, t, 0.3, 0.8, s);
          this.souffle(t, 0.2, 700, 0.5, s);
        }
        break;
      case 'explosion':
        this.boum(t, Math.min(1, e.rayon / 50));
        break;
      case 'ecrase':
        // Splotch de purée.
        this.souffle(t, 0.2, 1400, 0.5, s, 'lowpass', 180);
        this.onde('sine', 300, 70, t, 0.13, 0.4, s);
        if (ENNEMIS[e.quoi].boss) for (let i = 0; i < 6; i++) this.boum(t + i * 0.16, 1);
        break;
      case 'bouclier':
        // Le couvercle sonne comme une cloche fêlée.
        this.onde('square', e.casse ? 520 : 1240, e.casse ? 130 : 1180, t, 0.09, 0.09, s);
        if (e.casse) this.souffle(t, 0.25, 3200, 0.5, s);
        break;
      case 'frappe':
        this.boum(t, 0.6);
        break;
      case 'fissure':
      case 'verre':
        for (let i = 0; i < (e.type === 'verre' ? 7 : 2); i++)
          this.onde('triangle', 2200 + i * 370, 1500 + i * 210, t + i * 0.03, 0.07, 0.14, s);
        if (e.type === 'verre') this.souffle(t, 0.22, 6400, 0.35, s, 'highpass');
        break;
      case 'presse':
        // Clang.
        this.onde('square', 210, 60, t, 0.16, 0.16, s);
        this.onde('triangle', 1320, 1180, t, 0.22, 0.12, s);
        this.souffle(t + 0.04, 0.3, 4200, 0.2, s, 'highpass');
        break;
      case 'soupe':
      case 'lave':
        this.souffle(t, 0.35, 3000, 0.4, s, 'highpass', 900);
        this.onde('sine', 160, 420, t, 0.14, 0.3, s);
        break;
      case 'coulee':
        // Le volcan gronde.
        this.souffle(t, 2.4, 160, 1, s, 'lowpass', 420);
        this.boum(t, 1);
        break;
      case 'tampon':
        // Boing : le ressort des tampons.
        this.onde('triangle', 130, 520, t, 0.16, 0.3, s);
        this.onde('square', 900, 700, t, 0.05, 0.08, s);
        break;
      case 'enSelle':
        // Trois coups de sabots, et c'est parti.
        for (let i = 0; i < 6; i++)
          this.onde('sine', i % 3 ? 190 : 260, 70, t + i * 0.09, 0.07, 0.4, s);
        break;
      case 'ressort':
        this.onde('sine', 180, 760, t, 0.22, 0.4, s);
        this.onde('triangle', 360, 1500, t + 0.02, 0.14, 0.12, s);
        break;
      case 'hurle':
        if (e.grave) {
          // Le Cornichon-Rex : un rugissement qui descend tout au fond.
          this.onde('sawtooth', 190, 48, t, 0.9, 0.34, s);
          this.onde('square', 97, 30, t, 0.9, 0.2, s);
          this.souffle(t, 0.9, 700, 0.6, s, 'lowpass', 160);
          break;
        }
        // Hou-ouuu.
        this.onde('sine', 420, 880, t, 0.22, 0.22, s);
        this.onde('sine', 880, 300, t + 0.22, 0.5, 0.22, s);
        break;
      case 'nuage':
        // Pouf.
        this.souffle(t, 0.3, 900, 0.5, s, 'lowpass', 260);
        this.onde('sine', 160, 480, t, 0.18, 0.3, s);
        break;
      case 'champ':
        this.onde('sine', 240, 900, t, 0.24, 0.3, s);
        this.onde('square', 120, 420, t, 0.18, 0.1, s);
        break;
      case 'bulles':
        // Bloub, bloub, bloub.
        for (let i = 0; i < 6; i++)
          this.onde('sine', 200 + i * 60, 420 + i * 110, t + i * 0.055, 0.07, 0.26, s);
        break;
      case 'decolle':
        // Le moteur tousse, puis prend ses tours.
        for (let i = 0; i < 14; i++)
          this.onde('sawtooth', 60 + i * 7, 48 + i * 7, t + i * (0.11 - i * 0.003), 0.07, 0.24, s);
        break;
      case 'plouf':
        this.souffle(t, 0.4, 2400, 0.55, s, 'bandpass', 500);
        this.onde('sine', 220, 90, t, 0.18, 0.4, s);
        break;
      case 'sifflet':
        for (const f of [740, 932, 1108]) {
          this.onde('square', f * 0.94, f, t, 0.16, 0.045, s);
          this.onde('square', f, f, t + 0.2, 0.42, 0.045, s);
        }
        break;
      case 'rafale':
        // Le vent se lève, siffle, retombe.
        this.souffle(t, 2, 500, 0.4, s, 'bandpass', 1500);
        break;
      case 'casse':
        this.souffle(t, 0.16, 1100, 0.6, s);
        break;
      case 'saut':
        this.onde('square', e.double ? 330 : 220, e.double ? 700 : 460, t, 0.1, 0.07, s);
        break;
      case 'aie':
        this.onde('sawtooth', 620, 240, t, 0.2, 0.2, s);
        break;
      case 'ko':
        [12, 8, 5, 0].forEach((n, i) => this.accord(n, t + i * 0.17, 0.2, 0.5));
        break;
      case 'bonus':
        if (e.quoi === 'ecrou') {
          this.onde('triangle', hz(48), hz(55), t, 0.07, 0.16, s);
          break;
        }
        [36, 40, 43, 48].forEach((n, i) =>
          this.onde('square', hz(n), hz(n), t + i * 0.055, 0.09, 0.09, s),
        );
        break;
      case 'armePlus':
      case 'ragePleine':
      case 'avance':
      case 'reprise':
        this.accord(12, t, 0.12, 0.5);
        this.accord(19, t + 0.13, 0.35, 0.5);
        break;
      case 'meche':
        this.souffle(t, 0.5, 5200, 0.16, s, 'highpass');
        break;
      case 'solo':
        SOLO.forEach((n, i) =>
          this.onde('sawtooth', hz(n - 0.6), hz(n), t + i * 0.07, 0.1, 0.8, this.guitareBruit),
        );
        this.accord(0, t, 1.2, 0.7);
        this.boum(t, 1);
        break;
      case 'victoire':
        [0, 3, 5, 12].forEach((n, i) =>
          this.accord(n, t + 1 + i * 0.25, i === 3 ? 1.6 : 0.24, 0.6),
        );
        break;
    }
  }

  private tirFusil(fusil: Fusil, t: number): void {
    const s = this.sortie;
    if (fusil === 'pois') this.onde('square', 980, 420, t, 0.06, 0.1, s);
    else if (fusil === 'flammes') this.souffle(t, 0.14, 1300, 0.28, s, 'bandpass', 420);
    else if (fusil === 'guitare')
      this.accord([12, 15, 17, 19][Math.floor(Math.random() * 4)]!, t, 0.12, 0.55);
    else if (fusil === 'harpon') this.souffle(t, 0.14, 3000, 0.3, s, 'bandpass', 800);
    else if (fusil === 'laser') this.onde('sawtooth', 1500, 320, t, 0.12, 0.13, s);
    else if (fusil === 'fusees') this.souffle(t, 0.26, 1400, 0.4, s, 'bandpass', 420);
    else if (fusil === 'conserve') this.onde('triangle', 900, 260, t, 0.12, 0.26, s);
    else if (fusil === 'givre') this.onde('sine', 2400, 1300, t, 0.12, 0.14, s);
    else if (fusil === 'pioche') this.onde('triangle', 1700, 520, t, 0.1, 0.2, s);
    else if (fusil === 'bulbes') this.onde('sine', 340, 90, t, 0.16, 0.5, s);
    else this.onde('square', 1500, 700, t, 0.12, 0.07, s);
  }

  /** Pour entendre la force choisie dans le menu. */
  essai(): void {
    if (this.ctx?.state === 'running') this.boum(this.ctx.currentTime, 0.4);
  }

  private boum(quand: number, force: number): void {
    this.souffle(quand, 0.45 * force + 0.1, 1100, 0.8 * force, this.sortie, 'lowpass', 70);
    this.onde('sine', 110, 32, quand, 0.3, 0.7 * force, this.sortie);
  }
}

function gain(ctx: AudioContext, valeur: number, vers: AudioNode): GainNode {
  const g = ctx.createGain();
  g.gain.value = valeur;
  g.connect(vers);
  return g;
}

function enveloppe(
  ctx: AudioContext,
  quand: number,
  duree: number,
  force: number,
  vers: AudioNode,
): GainNode {
  const g = gain(ctx, 0, vers);
  g.gain.setValueAtTime(0, quand);
  g.gain.linearRampToValueAtTime(force, quand + 0.004);
  g.gain.setValueAtTime(force, quand + duree * 0.35);
  g.gain.exponentialRampToValueAtTime(0.001, quand + duree);
  return g;
}

/** Un ampli à fond : saturation, puis un haut-parleur qui étouffe les aigus. */
function ampli(ctx: AudioContext, vers: AudioNode): AudioNode {
  const forme = ctx.createWaveShaper();
  const courbe = new Float32Array(1024);
  for (let i = 0; i < courbe.length; i++) courbe[i] = Math.tanh(((i / 1023) * 2 - 1) * 7);
  forme.curve = courbe;
  forme.oversample = '2x';
  const hp = ctx.createBiquadFilter();
  hp.type = 'lowpass';
  hp.frequency.value = 3000;
  forme.connect(hp).connect(gain(ctx, 0.42, vers));
  return forme;
}

/** Le stockage peut être interdit (navigation privée) : le jeu marche sans. */
const coffre = {
  getItem(cle: string): string | null {
    try {
      return localStorage.getItem(cle);
    } catch {
      return null;
    }
  },
  setItem(cle: string, valeur: string): void {
    try {
      localStorage.setItem(cle, valeur);
    } catch {
      // Tant pis : le réglage vaudra pour cette fois.
    }
  },
};
