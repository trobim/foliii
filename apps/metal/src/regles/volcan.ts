import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Niveau 5, le dernier : le volcan. Lave, pierres en feu, concert, coulée et Roi Citrouille. */
export const VOLCAN: Niveau = {
  id: 'volcan',
  medaille: 48,
  longueur: 9540,
  lave: true,
  plateformes: [
    { x: 1000, y: BAS, l: 158 },
    // Le fleuve de lave : dalles solides, dalles qui s'effondrent.
    { x: 2050, y: BAS, l: 158 },
    { x: 2230, y: HAUT, l: 158, verre: true },
    { x: 2410, y: BAS, l: 158, verre: true },
    { x: 2590, y: HAUT, l: 158 },
    { x: 2960, y: BAS, l: 158 },
    // Sous la pluie de pierres.
    { x: 3820, y: BAS, l: 158 },
    { x: 4000, y: HAUT, l: 158 },
    { x: 4380, y: BAS, l: 158 },
    // Devant la coulée.
    { x: 5560, y: BAS, l: 158, verre: true },
    { x: 5960, y: BAS, l: 158 },
    { x: 6140, y: HAUT, l: 158, verre: true },
    { x: 6620, y: BAS, l: 158, verre: true },
    // Les portes du château.
    { x: 7560, y: BAS, l: 158 },
    { x: 7740, y: HAUT, l: 158 },
    { x: 7920, y: BAS, l: 158 },
    { x: 9010, y: BAS, l: 158 },
  ],
  wagons: [
    { de: 2780, a: 2880, periode: 260 },
    { de: 5760, a: 5870, periode: 250 },
    { de: 6340, a: 6500, periode: 280 },
  ],
  flammes: [
    { x: 1330, decalage: 0 },
    { x: 1430, decalage: 105 },
    { x: 4700, decalage: 40 },
    { x: 4800, decalage: 145 },
    { x: 7360, decalage: 0 },
    { x: 7460, decalage: 70 },
    { x: 8180, decalage: 140 },
  ],
  meteores: [
    { x: 3640, l: 960 },
    { x: 7480, l: 760 },
  ],
  coulee: { de: 5500, a: 6940, vitesse: 1.45 },
  boue: [
    { x: 760, l: 90 },
    { x: 2070, l: 680 },
    { x: 2770, l: 200 },
    { x: 4110, l: 90 },
    { x: 5580, l: 120 },
    { x: 5750, l: 200 },
    { x: 6330, l: 250 },
    { x: 6640, l: 120 },
    { x: 7600, l: 100 },
    { x: 7940, l: 120 },
  ],
  obstacles: [
    { type: 'sacs', x: 640 },
    { type: 'caisse', x: 960, contenu: 'carotte' },
    { type: 'caisse', x: 1880, contenu: 'mais' },
    { type: 'sacs', x: 1960 },
    { type: 'caisse', x: 3080, contenu: 'carotte' },
    { type: 'sacs', x: 3740 },
    { type: 'caisse', x: 4240, contenu: 'mais' },
    { type: 'caisse', x: 4620, contenu: 'carotte' },
    { type: 'sacs', x: 4900 },
    { type: 'caisse', x: 6080, contenu: 'mais' },
    { type: 'caisse', x: 7130, contenu: 'carotte' },
    { type: 'sacs', x: 7520 },
    { type: 'caisse', x: 7840, contenu: 'mais' },
    { type: 'caisse', x: 8300, contenu: 'carotte' },
    { type: 'caisse', x: 8380, contenu: 'mais' },
  ],
  apparitions: [
    // Le pied du volcan : l'épi d'abord, tout seul.
    { type: 'epi', x: 660 },
    { type: 'patate', x: 860 },
    { type: 'echalote', x: 960 },
    { type: 'pois', x: 1080, y: BAS },
    { type: 'epi', x: 1240 },
    { type: 'echalote', x: 1400 },
    // Le fleuve de lave.
    { type: 'epi', x: 2110, y: BAS },
    { type: 'piment', x: 2260, y: 90 },
    { type: 'oignon', x: 2660, y: HAUT },
    { type: 'ail', x: 2800, y: 110 },
    { type: 'pois', x: 3040, y: BAS },
    // Sous la pluie de pierres.
    { type: 'navet', x: 3700 },
    { type: 'echalote', x: 3860 },
    { type: 'pois', x: 4080, y: HAUT },
    { type: 'epi', x: 4200 },
    { type: 'epi', x: 4440, y: BAS },
    { type: 'chourave', x: 4560 },
    // Le concert.
    { type: 'navet', x: 4760 },
    { type: 'echalote', x: 4860 },
    // Devant la coulée : ils gênent, la lave les rattrape.
    { type: 'patate', x: 5700 },
    { type: 'epi', x: 6020, y: BAS },
    { type: 'piment', x: 6240, y: 100 },
    { type: 'patate', x: 6320 },
    { type: 'pois', x: 6700, y: BAS },
    { type: 'patate', x: 6820 },
    // Les portes du château.
    { type: 'navet', x: 7420 },
    { type: 'poireau', x: 7640, y: BAS },
    { type: 'echalote', x: 7720 },
    { type: 'oignon', x: 7820, y: HAUT },
    { type: 'aubergine', x: 7900 },
    { type: 'epi', x: 8000, y: BAS },
    { type: 'navet', x: 8120 },
    { type: 'echalote', x: 8240 },
  ],
  arenes: [
    {
      x: 1540,
      vagues: [
        [
          { type: 'epi', cote: 'droite', apres: 10 },
          { type: 'echalote', cote: 'gauche', apres: 60 },
          { type: 'epi', cote: 'droite', apres: 120 },
        ],
        [
          { type: 'navet', cote: 'droite', apres: 10 },
          { type: 'echalote', cote: 'ciel', apres: 110, place: 0.3 },
        ],
      ],
    },
    {
      x: 3180,
      vagues: [
        [
          { type: 'navet', cote: 'droite', apres: 10 },
          { type: 'piment', cote: 'ciel', apres: 90, place: 0.4 },
          { type: 'epi', cote: 'gauche', apres: 150 },
        ],
        [
          { type: 'echalote', cote: 'gauche', apres: 10 },
          { type: 'echalote', cote: 'droite', apres: 50 },
          { type: 'aubergine', cote: 'droite', apres: 130 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'navet', cote: 'droite', apres: 10 },
          { type: 'navet', cote: 'gauche', apres: 120 },
        ],
        [
          { type: 'epi', cote: 'droite', apres: 10 },
          { type: 'echalote', cote: 'ciel', apres: 70, place: 0.6 },
          { type: 'chourave', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 6990,
      vagues: [
        [
          { type: 'epi', cote: 'droite', apres: 10 },
          { type: 'epi', cote: 'gauche', apres: 60 },
          { type: 'navet', cote: 'droite', apres: 140 },
        ],
      ],
    },
    { x: 8660, vagues: [[{ type: 'roi', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1620, 3250, 5460, 7060, 8520],
};
