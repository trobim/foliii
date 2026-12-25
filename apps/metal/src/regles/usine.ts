import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Un chariot qui va et vient au-dessus de la soupe. */
const chariot = (de: number, a: number, periode: number) => ({ de, a, periode, h: 28, l: 76 });

/** Monde 2, niveau 4 : l'usine à soupe. Le sol roule, le plafond tape, et la soupe bout. */
export const USINE: Niveau = {
  id: 'usine',
  medaille: 46,
  longueur: 9600,
  lave: 'soupe',
  plateformes: [
    { x: 760, y: BAS, l: 150 },
    { x: 1180, y: BAS, l: 150 },
    { x: 1360, y: HAUT, l: 150 },
    // La chaîne : des grilles au-dessus des tapis, hors de portée des presses.
    { x: 2120, y: BAS, l: 150 },
    { x: 2520, y: HAUT, l: 150 },
    { x: 2690, y: BAS, l: 150 },
    // La salle des marmites.
    { x: 3780, y: BAS, l: 150 },
    { x: 3960, y: HAUT, l: 150 },
    { x: 4330, y: BAS, l: 150 },
    { x: 4500, y: HAUT, l: 150 },
    // Les fourneaux.
    { x: 5620, y: BAS, l: 150 },
    { x: 6120, y: BAS, l: 150 },
    { x: 6300, y: HAUT, l: 150 },
    { x: 6620, y: BAS, l: 150 },
    // Le grand mélange.
    { x: 7480, y: BAS, l: 150 },
    { x: 7660, y: HAUT, l: 150 },
    { x: 8020, y: BAS, l: 150 },
  ],
  tapis: [
    { x: 880, l: 250, v: 0.9 },
    { x: 2060, l: 460, v: 1.1 },
    { x: 2560, l: 520, v: -0.9 },
    { x: 4180, l: 130, v: 1.1 },
    { x: 5860, l: 240, v: -0.9 },
    { x: 6460, l: 400, v: 1.1 },
    { x: 7160, l: 230, v: 1.1 },
    { x: 7960, l: 230, v: -0.9 },
  ],
  presses: [
    { x: 1030, decalage: 0 },
    { x: 2330, decalage: 0 },
    { x: 2460, decalage: 110 },
    { x: 2920, decalage: 50 },
    { x: 3050, decalage: 170 },
    { x: 5980, decalage: 60 },
    { x: 6520, decalage: 0 },
    { x: 6670, decalage: 120 },
    { x: 6820, decalage: 30 },
    { x: 7260, decalage: 80 },
    { x: 8110, decalage: 0 },
  ],
  flammes: [
    { x: 5560, decalage: 0 },
    { x: 5720, decalage: 70 },
    { x: 5800, decalage: 140 },
    { x: 6190, decalage: 30 },
    { x: 6340, decalage: 105 },
    { x: 8340, decalage: 0 },
  ],
  wagons: [chariot(4020, 4090, 260), chariot(4530, 4650, 280), chariot(7560, 7750, 300)],
  boue: [
    { x: 640, l: 90 },
    { x: 1270, l: 90 },
    { x: 3480, l: 84 },
    { x: 3790, l: 100 },
    { x: 4000, l: 170 },
    { x: 4330, l: 90 },
    { x: 4510, l: 220 },
    { x: 7450, l: 90 },
    { x: 7550, l: 280 },
    { x: 8210, l: 90 },
  ],
  obstacles: [
    { type: 'caisse', x: 560, contenu: 'carotte' },
    { type: 'sacs', x: 1170 },
    { type: 'caisse', x: 1430, contenu: 'mais' },
    { type: 'caisse', x: 1920, contenu: 'carotte' },
    { type: 'caisse', x: 3130, contenu: 'mais' },
    { type: 'caisse', x: 3660, contenu: 'carotte' },
    { type: 'caisse', x: 4460, contenu: 'mais' },
    { type: 'caisse', x: 4840, contenu: 'carotte' },
    { type: 'caisse', x: 5440, contenu: 'mais' },
    { type: 'sacs', x: 6260 },
    { type: 'caisse', x: 6920, contenu: 'carotte' },
    { type: 'caisse', x: 7880, contenu: 'mais' },
    { type: 'caisse', x: 8410, contenu: 'carotte' },
    { type: 'caisse', x: 8490, contenu: 'mais' },
  ],
  apparitions: [
    // Le quai : la conserve d'abord, toute seule.
    { type: 'soldat', x: 520 },
    { type: 'pois', x: 830, y: BAS },
    { type: 'chef', x: 980 },
    { type: 'soldat', x: 1120 },
    { type: 'oignon', x: 1430, y: HAUT },
    // La chaîne.
    { type: 'pois', x: 2190, y: BAS },
    { type: 'soldat', x: 2260 },
    { type: 'batteur', x: 2400 },
    { type: 'chef', x: 2600, y: HAUT },
    { type: 'soldat', x: 2740 },
    { type: 'epi', x: 2770, y: BAS },
    { type: 'soldat', x: 2980 },
    { type: 'chef', x: 3110 },
    // La salle des marmites.
    { type: 'batteur', x: 3700 },
    { type: 'pois', x: 3860, y: BAS },
    { type: 'chef', x: 3930 },
    { type: 'oignon', x: 4030, y: HAUT },
    { type: 'soldat', x: 4250 },
    { type: 'pois', x: 4400, y: BAS },
    { type: 'batteur', x: 4480 },
    { type: 'chef', x: 4570, y: HAUT },
    { type: 'soldat', x: 4800 },
    // Les fourneaux.
    { type: 'epi', x: 5690, y: BAS },
    { type: 'soldat', x: 5760 },
    { type: 'chef', x: 5900 },
    { type: 'batteur', x: 6040 },
    { type: 'pois', x: 6200, y: BAS },
    { type: 'chef', x: 6380, y: HAUT },
    { type: 'soldat', x: 6440 },
    { type: 'soldat', x: 6580 },
    { type: 'oignon', x: 6700, y: BAS },
    { type: 'batteur', x: 6860 },
    // Le grand mélange.
    { type: 'soldat', x: 7300 },
    { type: 'chef', x: 7400 },
    { type: 'pois', x: 7550, y: BAS },
    { type: 'batteur', x: 7640 },
    { type: 'epi', x: 7740, y: HAUT },
    { type: 'soldat', x: 7930 },
    { type: 'chef', x: 8090, y: BAS },
    { type: 'batteur', x: 8180 },
    { type: 'chef', x: 8380 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'soldat', cote: 'droite', apres: 10 },
          { type: 'soldat', cote: 'gauche', apres: 80 },
          { type: 'batteur', cote: 'droite', apres: 140 },
        ],
        [
          { type: 'chef', cote: 'droite', apres: 10 },
          { type: 'chef', cote: 'gauche', apres: 110 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'batteur', cote: 'gauche', apres: 10 },
          { type: 'batteur', cote: 'droite', apres: 80 },
        ],
        [
          { type: 'aubergine', cote: 'droite', apres: 10 },
          { type: 'chef', cote: 'droite', apres: 90 },
          { type: 'soldat', cote: 'gauche', apres: 150 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'navet', cote: 'droite', apres: 10 },
          { type: 'soldat', cote: 'ciel', apres: 100, place: 0.25 },
        ],
        [
          { type: 'chef', cote: 'droite', apres: 10 },
          { type: 'batteur', cote: 'gauche', apres: 70 },
          { type: 'aubergine', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 6980,
      vagues: [
        [
          { type: 'soldat', cote: 'ciel', apres: 10, place: 0.75 },
          { type: 'soldat', cote: 'ciel', apres: 60, place: 0.3 },
          { type: 'batteur', cote: 'droite', apres: 120 },
          { type: 'chef', cote: 'droite', apres: 190 },
        ],
      ],
    },
    { x: 8720, vagues: [[{ type: 'mixeur', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5330, 7060, 8590],
};
