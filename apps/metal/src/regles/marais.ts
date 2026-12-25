import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';

/** Monde 2, niveau 3 : le marais hanté. On y voit mal, et le sol n'est pas vide. */
export const MARAIS: Niveau = {
  id: 'marais',
  medaille: 46,
  longueur: 9600,
  plateformes: [
    { x: 780, y: BAS, l: 150 },
    { x: 1190, y: BAS, l: 150 },
    { x: 1360, y: HAUT, l: 150 },
    // Le bois des champignons : tout en haut, à pieds joints.
    { x: 2150, y: HAUT, l: 150 },
    { x: 2390, y: CIME, l: 150 },
    { x: 2620, y: HAUT, l: 150 },
    { x: 2880, y: CIME, l: 150 },
    // Le chemin dans le noir.
    { x: 3820, y: BAS, l: 150 },
    { x: 4300, y: BAS, l: 150 },
    // Le cimetière des potirons.
    { x: 5640, y: BAS, l: 150 },
    { x: 5880, y: HAUT, l: 150 },
    { x: 6220, y: CIME, l: 150 },
    { x: 6560, y: BAS, l: 150 },
    // La vase profonde.
    { x: 7380, y: HAUT, l: 150 },
    { x: 7700, y: CIME, l: 150 },
    { x: 8020, y: BAS, l: 150 },
  ],
  ressorts: [1090, 2090, 2330, 2560, 2820, 4660, 6110, 6420, 7300, 7600, 7900],
  wagons: [
    { de: 7430, a: 7560, periode: 300 },
    { de: 7740, a: 7860, periode: 280 },
  ],
  boue: [
    { x: 640, l: 130 },
    { x: 1040, l: 170 },
    { x: 2040, l: 420 },
    { x: 2500, l: 390 },
    { x: 3480, l: 90 },
    { x: 4060, l: 120 },
    { x: 4560, l: 200 },
    { x: 6040, l: 150 },
    { x: 6340, l: 170 },
    { x: 7230, l: 780 },
    { x: 8220, l: 100 },
  ],
  obstacles: [
    { type: 'caisse', x: 560, contenu: 'carotte' },
    { type: 'sacs', x: 980 },
    { type: 'caisse', x: 1320, contenu: 'mais' },
    { type: 'caisse', x: 1920, contenu: 'carotte' },
    { type: 'caisse', x: 3060, contenu: 'mais' },
    { type: 'caisse', x: 3660, contenu: 'carotte' },
    { type: 'sacs', x: 4220 },
    { type: 'caisse', x: 4480, contenu: 'mais' },
    { type: 'caisse', x: 4860, contenu: 'carotte' },
    { type: 'caisse', x: 5450, contenu: 'mais' },
    { type: 'sacs', x: 5820 },
    { type: 'caisse', x: 6860, contenu: 'carotte' },
    { type: 'caisse', x: 8130, contenu: 'mais' },
    { type: 'caisse', x: 8420, contenu: 'carotte' },
    { type: 'caisse', x: 8490, contenu: 'mais' },
  ],
  apparitions: [
    // La lisière : une citrouille d'abord, toute seule.
    { type: 'zombie', x: 520 },
    { type: 'pois', x: 850, y: BAS },
    { type: 'zombie', x: 920 },
    { type: 'vampire', x: 1240, y: 100 },
    { type: 'oignon', x: 1430, y: HAUT },
    // Le bois des champignons.
    { type: 'pois', x: 2230, y: HAUT },
    { type: 'vampire', x: 2300, y: 90 },
    { type: 'oignon', x: 2460, y: CIME },
    { type: 'follet', x: 2660 },
    { type: 'epi', x: 2700, y: HAUT },
    { type: 'pois', x: 2950, y: CIME },
    { type: 'zombie', x: 3100 },
    // Le chemin dans le noir.
    { type: 'zombie', x: 3720 },
    { type: 'follet', x: 3860 },
    { type: 'zombie', x: 3960 },
    { type: 'vampire', x: 4150, y: 100 },
    { type: 'zombie', x: 4270 },
    { type: 'follet', x: 4420 },
    { type: 'zombie', x: 4540 },
    // Le cimetière des potirons.
    { type: 'zombie', x: 5560 },
    { type: 'pois', x: 5710, y: BAS },
    { type: 'zombie', x: 5790 },
    { type: 'oignon', x: 5950, y: HAUT },
    { type: 'zombie', x: 6000 },
    { type: 'poireau', x: 6290, y: CIME },
    { type: 'vampire', x: 6400, y: 90 },
    { type: 'zombie', x: 6680 },
    { type: 'zombie', x: 6760 },
    // La vase profonde.
    { type: 'follet', x: 7340 },
    { type: 'pois', x: 7450, y: HAUT },
    { type: 'vampire', x: 7560, y: 90 },
    { type: 'epi', x: 7770, y: CIME },
    { type: 'follet', x: 7880 },
    { type: 'zombie', x: 8080 },
    { type: 'vampire', x: 8180, y: 100 },
    { type: 'zombie', x: 8360 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'zombie', cote: 'terre', apres: 10, place: 0.75 },
          { type: 'zombie', cote: 'terre', apres: 70, place: 0.2 },
          { type: 'vampire', cote: 'ciel', apres: 130, place: 0.6 },
        ],
        [
          { type: 'follet', cote: 'droite', apres: 10 },
          { type: 'zombie', cote: 'terre', apres: 100, place: 0.5 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'vampire', cote: 'ciel', apres: 10, place: 0.3 },
          { type: 'vampire', cote: 'ciel', apres: 80, place: 0.8 },
        ],
        [
          { type: 'zombie', cote: 'terre', apres: 10, place: 0.15 },
          { type: 'zombie', cote: 'terre', apres: 50, place: 0.85 },
          { type: 'follet', cote: 'droite', apres: 120 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'navet', cote: 'droite', apres: 10 },
          { type: 'zombie', cote: 'terre', apres: 90, place: 0.3 },
        ],
        [
          { type: 'follet', cote: 'gauche', apres: 10 },
          { type: 'chourave', cote: 'droite', apres: 90 },
          { type: 'vampire', cote: 'ciel', apres: 170, place: 0.5 },
        ],
      ],
    },
    {
      x: 6960,
      vagues: [
        [
          { type: 'zombie', cote: 'terre', apres: 10, place: 0.7 },
          { type: 'zombie', cote: 'terre', apres: 50, place: 0.25 },
          { type: 'zombie', cote: 'terre', apres: 100, place: 0.5 },
          { type: 'follet', cote: 'droite', apres: 170 },
        ],
      ],
    },
    { x: 8720, vagues: [[{ type: 'fantome', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5340, 7040, 8590],
};
