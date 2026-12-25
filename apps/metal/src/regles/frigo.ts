import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Niveau 4 : le supermarché gelé. Glace qui glisse, blizzard, chariots et grand frigo. */
export const SURGELES: Niveau = {
  id: 'frigo',
  medaille: 46,
  longueur: 8580,
  plateformes: [
    { x: 1080, y: BAS, l: 158 },
    // Le rayon des conserves, au-dessus du granité.
    { x: 1990, y: BAS, l: 158 },
    { x: 2170, y: HAUT, l: 158 },
    { x: 2350, y: HAUT, l: 158 },
    { x: 2530, y: BAS, l: 158 },
    // Les surgelés.
    { x: 3700, y: BAS, l: 158 },
    { x: 3880, y: HAUT, l: 158 },
    { x: 4330, y: BAS, l: 158 },
    // L'allée du blizzard : chariots en bas, étagères en haut.
    { x: 5420, y: HAUT, l: 158 },
    { x: 5790, y: BAS, l: 158 },
    { x: 5970, y: HAUT, l: 158 },
    { x: 6420, y: BAS, l: 158 },
    // La réserve.
    { x: 6900, y: BAS, l: 158 },
    { x: 7080, y: HAUT, l: 158 },
    { x: 8060, y: BAS, l: 158 },
  ],
  wagons: [
    { de: 2720, a: 2920, periode: 290 },
    { de: 5200, a: 5440, periode: 320 },
    { de: 5500, a: 5700, periode: 280 },
    { de: 6160, a: 6340, periode: 260 },
  ],
  stalactites: [
    930, 1400, 2800, 3380, 3560, 3640, 4080, 4170, 4260, 4520, 5300, 5640, 6260, 6720, 6860, 7260,
    7340,
  ],
  glace: [
    { x: 520, l: 360 },
    { x: 1240, l: 330 },
    { x: 3050, l: 1080 },
    { x: 4460, l: 260 },
    { x: 6640, l: 420 },
    { x: 7280, l: 260 },
  ],
  rafales: [
    { x: 3480, l: 700, force: -1 },
    { x: 5120, l: 1420, force: -1.1 },
  ],
  boue: [
    { x: 2010, l: 640 },
    { x: 2750, l: 200 },
    { x: 5210, l: 1160 },
  ],
  obstacles: [
    { type: 'sacs', x: 760 },
    { type: 'caisse', x: 1300, contenu: 'carotte' },
    { type: 'sacs', x: 1840 },
    { type: 'caisse', x: 1930, contenu: 'mais' },
    { type: 'caisse', x: 3060, contenu: 'carotte' },
    { type: 'sacs', x: 3520 },
    { type: 'caisse', x: 4020, contenu: 'mais' },
    { type: 'caisse', x: 4600, contenu: 'carotte' },
    { type: 'caisse', x: 5060, contenu: 'mais' },
    { type: 'caisse', x: 6620, contenu: 'carotte' },
    { type: 'sacs', x: 7000 },
    { type: 'sacs', x: 7300 },
    { type: 'caisse', x: 7400, contenu: 'carotte' },
    { type: 'caisse', x: 7480, contenu: 'mais' },
  ],
  apparitions: [
    // Les caisses : le pois glacé d'abord, tout seul sur la glace.
    { type: 'glacon', x: 660 },
    { type: 'patate', x: 860 },
    { type: 'poireau', x: 1040 },
    { type: 'pois', x: 1160, y: BAS },
    { type: 'glacon', x: 1260 },
    { type: 'patate', x: 1420 },
    // Le rayon des conserves.
    { type: 'celeri', x: 1960 },
    { type: 'pois', x: 2240, y: HAUT },
    { type: 'piment', x: 2360, y: 90 },
    { type: 'oignon', x: 2600, y: BAS },
    { type: 'ail', x: 2820, y: 110 },
    { type: 'poireau', x: 2990 },
    // Les surgelés.
    { type: 'glacon', x: 3500 },
    { type: 'celeri', x: 3680 },
    { type: 'poireau', x: 3790, y: BAS },
    { type: 'pois', x: 3960, y: HAUT },
    { type: 'glacon', x: 4140 },
    { type: 'glacon', x: 4230 },
    { type: 'oignon', x: 4420, y: BAS },
    { type: 'celeri', x: 4560 },
    // L'allée du blizzard.
    { type: 'ail', x: 5280, y: 110 },
    { type: 'pois', x: 5500, y: HAUT },
    { type: 'piment', x: 5620, y: 100 },
    { type: 'oignon', x: 5880, y: BAS },
    { type: 'pois', x: 6050, y: HAUT },
    { type: 'ail', x: 6200, y: 110 },
    { type: 'poireau', x: 6500, y: BAS },
    // La réserve.
    { type: 'celeri', x: 6840 },
    { type: 'glacon', x: 6940 },
    { type: 'poireau', x: 6990, y: BAS },
    { type: 'oignon', x: 7160, y: HAUT },
    { type: 'aubergine', x: 7230 },
    { type: 'glacon', x: 7360 },
    { type: 'celeri', x: 7450 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'poireau', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'gauche', apres: 50 },
          { type: 'glacon', cote: 'droite', apres: 120 },
        ],
        [
          { type: 'celeri', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'ciel', apres: 110, place: 0.3 },
        ],
      ],
    },
    {
      x: 3140,
      vagues: [
        [
          { type: 'glacon', cote: 'gauche', apres: 10 },
          { type: 'glacon', cote: 'droite', apres: 40 },
          { type: 'piment', cote: 'ciel', apres: 120, place: 0.5 },
        ],
        [
          { type: 'celeri', cote: 'droite', apres: 10 },
          { type: 'poireau', cote: 'gauche', apres: 90 },
        ],
      ],
    },
    {
      x: 4700,
      vagues: [
        [
          { type: 'celeri', cote: 'gauche', apres: 10 },
          { type: 'celeri', cote: 'droite', apres: 70 },
          { type: 'oignon', cote: 'ciel', apres: 150, place: 0.7 },
        ],
        [
          { type: 'aubergine', cote: 'droite', apres: 10 },
          { type: 'glacon', cote: 'ciel', apres: 60, place: 0.3 },
          { type: 'poireau', cote: 'droite', apres: 140 },
        ],
      ],
    },
    { x: 7700, vagues: [[{ type: 'frigo', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3210, 4760, 6560, 7560],
};
