import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';

/** Un plateau à ions qui porte le héros au-dessus du vide. */
const plateau = (de: number, a: number, periode: number, h = 10) => ({ de, a, periode, h, l: 110 });

/**
 * Monde 2, niveau 6, le dernier : la station de l'Empereur. On y pèse deux fois moins lourd, les
 * sauts sont immenses, et des barrières d'énergie, des lasers et des météorites barrent la route.
 */
export const ESPACE: Niveau = {
  id: 'espace',
  medaille: 46,
  longueur: 9880,
  gravite: 0.5,
  trou: 'espace',
  pluie: 'meteorite',
  plateformes: [
    { x: 700, y: HAUT, l: 160 },
    { x: 1060, y: CIME, l: 160 },
    // Le champ de cratères.
    { x: 2240, y: HAUT, l: 160 },
    { x: 2560, y: CIME, l: 160 },
    { x: 2860, y: HAUT, l: 160 },
    // Le couloir d'énergie.
    { x: 3830, y: HAUT, l: 160 },
    { x: 4420, y: BAS, l: 160 },
    // La grande sortie, d'une dalle à l'autre.
    { x: 5560, y: BAS, l: 160 },
    { x: 5800, y: CIME, l: 160 },
    { x: 6060, y: HAUT, l: 160 },
    { x: 6420, y: CIME, l: 160 },
    // Les serres de carottes.
    { x: 7640, y: HAUT, l: 160 },
    { x: 7980, y: CIME, l: 160 },
    { x: 8320, y: HAUT, l: 160 },
  ],
  wagons: [
    plateau(3560, 3690, 280),
    plateau(4230, 4290, 250),
    plateau(5540, 5700, 320),
    plateau(5930, 6070, 290),
    plateau(6380, 6480, 280),
    plateau(8110, 8190, 260),
  ],
  barrieres: [
    { x: 3480, decalage: 0 },
    { x: 4100, decalage: 70 },
    { x: 4640, decalage: 140 },
    { x: 4760, decalage: 35 },
    { x: 7560, decalage: 0 },
    { x: 7900, decalage: 105 },
    { x: 8420, decalage: 50 },
    { x: 8540, decalage: 155 },
  ],
  meteores: [
    { x: 2060, l: 1040 },
    { x: 6660, l: 280 },
    { x: 7440, l: 420 },
  ],
  boue: [
    { x: 620, l: 130 },
    { x: 1150, l: 150 },
    { x: 2420, l: 140 },
    { x: 2990, l: 100 },
    { x: 3540, l: 280 },
    { x: 4200, l: 220 },
    { x: 5500, l: 370 },
    { x: 5910, l: 290 },
    { x: 6350, l: 250 },
    { x: 7690, l: 140 },
    { x: 8080, l: 240 },
  ],
  obstacles: [
    { type: 'caisse', x: 540, contenu: 'carotte' },
    { type: 'sacs', x: 930 },
    { type: 'caisse', x: 1450, contenu: 'mais' },
    { type: 'caisse', x: 1930, contenu: 'carotte' },
    { type: 'sacs', x: 2660 },
    { type: 'caisse', x: 2790, contenu: 'carotte' },
    { type: 'caisse', x: 3130, contenu: 'mais' },
    { type: 'caisse', x: 3950, contenu: 'carotte' },
    { type: 'caisse', x: 4870, contenu: 'mais' },
    { type: 'caisse', x: 5440, contenu: 'carotte' },
    { type: 'caisse', x: 6270, contenu: 'mais' },
    { type: 'caisse', x: 6780, contenu: 'carotte' },
    { type: 'sacs', x: 7500 },
    { type: 'caisse', x: 7880, contenu: 'carotte' },
    { type: 'caisse', x: 8660, contenu: 'mais' },
    { type: 'caisse', x: 8790, contenu: 'carotte' },
    { type: 'caisse', x: 8850, contenu: 'mais' },
  ],
  apparitions: [
    // La piste d'alunissage : l'astronaute d'abord, tout seul.
    { type: 'astro', x: 480 },
    { type: 'pois', x: 770, y: HAUT },
    { type: 'astro', x: 900 },
    { type: 'robot', x: 1060 },
    { type: 'oignon', x: 1130, y: CIME },
    { type: 'astro', x: 1400 },
    // Le champ de cratères.
    { type: 'soucoupe', x: 2200 },
    { type: 'pois', x: 2310, y: HAUT },
    { type: 'astro', x: 2400 },
    { type: 'robot', x: 2640, y: CIME },
    { type: 'soucoupe', x: 2760 },
    { type: 'astro', x: 2960 },
    { type: 'robot', x: 3120 },
    // Le couloir d'énergie.
    { type: 'robot', x: 3900, y: HAUT },
    { type: 'astro', x: 3930 },
    { type: 'soucoupe', x: 4060 },
    { type: 'pois', x: 4490, y: BAS },
    { type: 'astro', x: 4520 },
    { type: 'robot', x: 4720 },
    { type: 'astro', x: 4850 },
    // La grande sortie.
    { type: 'soucoupe', x: 5600 },
    { type: 'robot', x: 5880, y: CIME },
    { type: 'pois', x: 6130, y: HAUT },
    { type: 'soucoupe', x: 6180 },
    { type: 'astro', x: 6290 },
    { type: 'oignon', x: 6500, y: CIME },
    { type: 'astro', x: 6700 },
    { type: 'soucoupe', x: 6840 },
    // Les serres de carottes.
    { type: 'astro', x: 7440 },
    { type: 'robot', x: 7710, y: HAUT },
    { type: 'soucoupe', x: 7860 },
    { type: 'pois', x: 8050, y: CIME },
    { type: 'astro', x: 8060 },
    { type: 'robot', x: 8390, y: HAUT },
    { type: 'astro', x: 8480 },
    { type: 'soucoupe', x: 8620 },
    { type: 'robot', x: 8760 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'astro', cote: 'droite', apres: 10 },
          { type: 'astro', cote: 'gauche', apres: 90 },
        ],
        [
          { type: 'robot', cote: 'droite', apres: 10 },
          { type: 'astro', cote: 'ciel', apres: 80, place: 0.4 },
          { type: 'soucoupe', cote: 'droite', apres: 200 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'soucoupe', cote: 'droite', apres: 10 },
          { type: 'robot', cote: 'droite', apres: 90 },
        ],
        [
          { type: 'astro', cote: 'ciel', apres: 10, place: 0.25 },
          { type: 'astro', cote: 'ciel', apres: 60, place: 0.75 },
          { type: 'robot', cote: 'gauche', apres: 160 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'robot', cote: 'droite', apres: 10 },
          { type: 'soucoupe', cote: 'gauche', apres: 100 },
        ],
        [
          { type: 'aubergine', cote: 'droite', apres: 10 },
          { type: 'astro', cote: 'ciel', apres: 60, place: 0.4 },
          { type: 'soucoupe', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 6960,
      vagues: [
        [
          { type: 'astro', cote: 'droite', apres: 10 },
          { type: 'astro', cote: 'gauche', apres: 50 },
          { type: 'soucoupe', cote: 'droite', apres: 140 },
        ],
        [
          { type: 'robot', cote: 'droite', apres: 10 },
          { type: 'aubergine', cote: 'gauche', apres: 90 },
          { type: 'astro', cote: 'ciel', apres: 170, place: 0.6 },
        ],
      ],
    },
    { x: 9000, vagues: [[{ type: 'empereur', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5000, 7040, 8900],
};
