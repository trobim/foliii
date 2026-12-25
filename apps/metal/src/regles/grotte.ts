import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Niveau 3 : la mine sous les racines. Wagonnets, stalactites et jus de betterave. */
export const GROTTE: Niveau = {
  id: 'grotte',
  medaille: 45,
  longueur: 8130,
  plateformes: [
    { x: 1010, y: BAS, l: 158 },
    // La forêt de champignons, au-dessus du jus.
    { x: 1900, y: BAS, l: 158 },
    { x: 2080, y: HAUT, l: 158 },
    { x: 2260, y: BAS, l: 158 },
    // Les cristaux.
    { x: 3560, y: BAS, l: 158 },
    { x: 3740, y: HAUT, l: 158 },
    { x: 4240, y: BAS, l: 158 },
    // Le grand lac : wagonnets en bas, passerelles en haut.
    { x: 5230, y: HAUT, l: 158 },
    { x: 5640, y: BAS, l: 158 },
    { x: 5820, y: HAUT, l: 158 },
    { x: 6480, y: BAS, l: 158 },
    { x: 7640, y: BAS, l: 158 },
  ],
  wagons: [
    { de: 2460, a: 2700, periode: 300 },
    { de: 5010, a: 5290, periode: 340 },
    { de: 5330, a: 5570, periode: 300 },
    { de: 5990, a: 6170, periode: 260 },
  ],
  stalactites: [
    // L'entrée : une toute seule, pour apprendre.
    880, 1330, 2560, 2880, 3480, 3640, 3960, 4060, 4160, 5130, 5460, 6255, 6400, 6660, 6740, 6980,
  ],
  boue: [
    { x: 1920, l: 520 },
    { x: 2500, l: 230 },
    { x: 5030, l: 1180 },
  ],
  obstacles: [
    { type: 'sacs', x: 700 },
    { type: 'caisse', x: 1240, contenu: 'carotte' },
    { type: 'sacs', x: 1700 },
    { type: 'caisse', x: 1790, contenu: 'mais' },
    { type: 'caisse', x: 2960, contenu: 'carotte' },
    { type: 'sacs', x: 3420 },
    { type: 'caisse', x: 3880, contenu: 'mais' },
    { type: 'sacs', x: 4120 },
    { type: 'caisse', x: 4480, contenu: 'carotte' },
    { type: 'caisse', x: 4900, contenu: 'mais' },
    { type: 'caisse', x: 6250, contenu: 'carotte' },
    { type: 'sacs', x: 6560 },
    { type: 'sacs', x: 6840 },
    { type: 'caisse', x: 6930, contenu: 'carotte' },
    { type: 'caisse', x: 7030, contenu: 'mais' },
  ],
  apparitions: [
    // L'entrée de la mine : le mineur, puis l'ail qui dort.
    { type: 'radis', x: 640 },
    { type: 'patate', x: 780 },
    { type: 'ail', x: 960, y: 130 },
    { type: 'radis', x: 1090, y: BAS },
    { type: 'patate', x: 1180 },
    { type: 'ail', x: 1300, y: 120 },
    // Les champignons.
    { type: 'chourave', x: 1840 },
    { type: 'ail', x: 2010, y: 110 },
    { type: 'radis', x: 2160, y: HAUT },
    { type: 'ail', x: 2380, y: 120 },
    { type: 'pois', x: 2480 },
    { type: 'ail', x: 2640, y: 110 },
    { type: 'chourave', x: 2820 },
    { type: 'tomate', x: 3020 },
    // Les cristaux.
    { type: 'radis', x: 3530 },
    { type: 'chourave', x: 3700 },
    { type: 'pois', x: 3820, y: HAUT },
    { type: 'ail', x: 3990, y: 130 },
    { type: 'tomate', x: 4090 },
    { type: 'tomate', x: 4140 },
    { type: 'radis', x: 4320, y: BAS },
    // Le grand lac.
    { type: 'ail', x: 5120, y: 110 },
    { type: 'pois', x: 5310, y: HAUT },
    { type: 'ail', x: 5440, y: 120 },
    { type: 'radis', x: 5720, y: BAS },
    { type: 'ail', x: 5780, y: 110 },
    { type: 'pois', x: 5900, y: HAUT },
    { type: 'ail', x: 6080, y: 120 },
    // Les fossiles.
    { type: 'chourave', x: 6520 },
    { type: 'radis', x: 6540, y: BAS },
    { type: 'tomate', x: 6640 },
    { type: 'chourave', x: 6780 },
    { type: 'ail', x: 6880, y: 120 },
    { type: 'radis', x: 6960 },
  ],
  arenes: [
    {
      x: 1420,
      vagues: [
        [
          { type: 'radis', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'gauche', apres: 50 },
          { type: 'ail', cote: 'ciel', apres: 100, place: 0.6 },
        ],
        [
          { type: 'chourave', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'ciel', apres: 120, place: 0.3 },
        ],
      ],
    },
    {
      x: 3080,
      vagues: [
        [
          { type: 'ail', cote: 'ciel', apres: 10, place: 0.3 },
          { type: 'ail', cote: 'ciel', apres: 40, place: 0.7 },
          { type: 'radis', cote: 'droite', apres: 90 },
        ],
        [
          { type: 'chourave', cote: 'gauche', apres: 10 },
          { type: 'chourave', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 4540,
      vagues: [
        [
          { type: 'radis', cote: 'gauche', apres: 10 },
          { type: 'radis', cote: 'droite', apres: 40 },
          { type: 'tomate', cote: 'droite', apres: 130 },
        ],
        [
          { type: 'chourave', cote: 'droite', apres: 10 },
          { type: 'ail', cote: 'ciel', apres: 60, place: 0.2 },
          { type: 'ail', cote: 'ciel', apres: 100, place: 0.5 },
          { type: 'ail', cote: 'ciel', apres: 140, place: 0.8 },
        ],
      ],
    },
    { x: 7250, vagues: [[{ type: 'baron', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1500, 3140, 4600, 6330, 7090],
};
