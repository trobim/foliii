import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Niveau 2 : la grande serre en feu. Engrais vert, vitres qui cassent, jets de gaz. */
export const SERRE: Niveau = {
  id: 'serre',
  medaille: 38,
  longueur: 7500,
  plateformes: [
    // La jungle : au-dessus de l'engrais.
    { x: 1880, y: BAS, l: 150 },
    { x: 2050, y: HAUT, l: 110, verre: true },
    { x: 2190, y: HAUT, l: 110, verre: true },
    { x: 2330, y: BAS, l: 150 },
    { x: 2960, y: BAS, l: 150 },
    // La chaufferie : des passerelles au-dessus des jets de gaz.
    { x: 3540, y: BAS, l: 150 },
    { x: 3710, y: HAUT, l: 150 },
    { x: 3880, y: HAUT, l: 110, verre: true },
    { x: 4010, y: BAS, l: 150 },
    // Le jardin suspendu.
    { x: 4860, y: BAS, l: 150 },
    { x: 5030, y: HAUT, l: 110, verre: true },
    { x: 5160, y: HAUT, l: 150 },
    { x: 5330, y: HAUT, l: 110, verre: true },
    { x: 5470, y: BAS, l: 150 },
    { x: 6900, y: BAS, l: 150 },
  ],
  boue: [
    { x: 1900, l: 560 },
    { x: 2620, l: 120 },
    { x: 4880, l: 700 },
  ],
  flammes: [
    { x: 1240, decalage: 0 },
    { x: 3470, decalage: 0 },
    { x: 3640, decalage: 70 },
    { x: 3810, decalage: 140 },
    { x: 4230, decalage: 30 },
    { x: 5960, decalage: 0 },
    { x: 6060, decalage: 105 },
  ],
  obstacles: [
    { type: 'sacs', x: 620 },
    { type: 'caisse', x: 980, contenu: 'carotte' },
    { type: 'sacs', x: 1360 },
    { type: 'caisse', x: 1760, contenu: 'mais' },
    { type: 'sacs', x: 2540 },
    { type: 'caisse', x: 2860, contenu: 'carotte' },
    { type: 'caisse', x: 3380, contenu: 'mais' },
    { type: 'sacs', x: 4340 },
    { type: 'caisse', x: 4480, contenu: 'carotte' },
    { type: 'caisse', x: 4780, contenu: 'mais' },
    { type: 'sacs', x: 5720 },
    { type: 'caisse', x: 5840, contenu: 'carotte' },
    { type: 'caisse', x: 6330, contenu: 'carotte' },
    { type: 'caisse', x: 6390, contenu: 'mais' },
  ],
  apparitions: [
    // L'entrée : on découvre le piment, puis l'oignon.
    { type: 'piment', x: 640 },
    { type: 'patate', x: 760 },
    { type: 'piment', x: 1010 },
    { type: 'patate', x: 1100 },
    { type: 'oignon', x: 1400 },
    // La jungle.
    { type: 'aubergine', x: 1800 },
    { type: 'piment', x: 2080 },
    { type: 'piment', x: 2290 },
    { type: 'oignon', x: 2580 },
    { type: 'tomate', x: 2780 },
    { type: 'pois', x: 3030, y: BAS },
    // La chaufferie.
    { type: 'tomate', x: 3500 },
    { type: 'pois', x: 3780, y: HAUT },
    { type: 'aubergine', x: 3950 },
    { type: 'oignon', x: 4120 },
    { type: 'piment', x: 4260 },
    { type: 'piment', x: 4300 },
    // Le jardin suspendu.
    { type: 'pois', x: 5230, y: HAUT },
    { type: 'piment', x: 5340 },
    { type: 'oignon', x: 5640 },
    { type: 'aubergine', x: 5780 },
    { type: 'tomate', x: 5900 },
    // L'allée de la grande verrière.
    { type: 'piment', x: 6100 },
    { type: 'oignon', x: 6240 },
    { type: 'aubergine', x: 6300 },
  ],
  arenes: [
    {
      x: 1420,
      vagues: [
        [
          { type: 'patate', cote: 'gauche', apres: 10 },
          { type: 'piment', cote: 'droite', apres: 40 },
          { type: 'patate', cote: 'droite', apres: 90 },
        ],
        [
          { type: 'aubergine', cote: 'droite', apres: 10 },
          { type: 'piment', cote: 'ciel', apres: 120, place: 0.2 },
        ],
      ],
    },
    {
      x: 3080,
      vagues: [
        [
          { type: 'tomate', cote: 'droite', apres: 10 },
          { type: 'tomate', cote: 'gauche', apres: 60 },
          { type: 'oignon', cote: 'ciel', apres: 90, place: 0.88 },
        ],
        [
          { type: 'piment', cote: 'gauche', apres: 10 },
          { type: 'piment', cote: 'droite', apres: 30 },
          { type: 'aubergine', cote: 'droite', apres: 90 },
        ],
      ],
    },
    {
      x: 4400,
      vagues: [
        [
          { type: 'patate', cote: 'ciel', apres: 10, place: 0.25 },
          { type: 'patate', cote: 'ciel', apres: 30, place: 0.55 },
          { type: 'patate', cote: 'ciel', apres: 50, place: 0.85 },
        ],
        [
          { type: 'aubergine', cote: 'gauche', apres: 10 },
          { type: 'aubergine', cote: 'droite', apres: 80 },
          { type: 'tomate', cote: 'droite', apres: 220 },
        ],
      ],
    },
    { x: 6620, vagues: [[{ type: 'brocolosse', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1500, 3140, 4440, 5790, 6440],
};
