import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';

/** Un drone qui porte le héros d'un pont à l'autre. */
const drone = (de: number, a: number, periode: number, h = 10) => ({ de, a, periode, h, l: 78 });

/**
 * Monde 2, niveau 5 : la forteresse du ciel. Le vent pousse les sauts, les bouches d'air soulèvent,
 * et au milieu du voyage on monte dans un petit avion rouge.
 */
export const CIEL: Niveau = {
  id: 'ciel',
  medaille: 46,
  longueur: 10800,
  trou: 'ciel',
  ventEnLair: true,
  vol: { de: 5900, a: 8700 },
  plateformes: [
    { x: 780, y: BAS, l: 150 },
    { x: 1190, y: HAUT, l: 150 },
    // Entre les ballons : tout en haut, portés par l'air.
    { x: 2200, y: HAUT, l: 150 },
    { x: 2420, y: CIME, l: 150 },
    { x: 2640, y: HAUT, l: 150 },
    { x: 2920, y: CIME, l: 150 },
    // Le couloir du vent.
    { x: 3760, y: BAS, l: 150 },
    { x: 4060, y: HAUT, l: 150 },
    { x: 4400, y: BAS, l: 150 },
    // Des tôles pendues où l'on tire sur l'avion.
    { x: 6620, y: HAUT, l: 150 },
    { x: 7240, y: BAS, l: 150 },
    { x: 7760, y: CIME, l: 150 },
    { x: 8230, y: BAS, l: 150 },
  ],
  souffles: [1140, 2150, 2590, 2860, 4010],
  rafales: [
    { x: 2040, l: 500, force: 0.9 },
    { x: 2560, l: 560, force: -0.9 },
    { x: 3480, l: 640, force: -1.2 },
    { x: 4140, l: 700, force: 1.2 },
  ],
  wagons: [
    drone(2270, 2400, 270),
    drone(2700, 2800, 260),
    drone(3850, 3930, 250),
    drone(4560, 4660, 260),
  ],
  boue: [
    { x: 640, l: 100 },
    { x: 1030, l: 84 },
    { x: 1330, l: 90 },
    { x: 2230, l: 270 },
    { x: 2670, l: 150 },
    { x: 2990, l: 90 },
    { x: 3540, l: 110 },
    { x: 3820, l: 160 },
    { x: 4210, l: 130 },
    { x: 4530, l: 200 },
    // Plus rien sous l'avion.
    { x: 5960, l: 2660 },
  ],
  obstacles: [
    { type: 'caisse', x: 560, contenu: 'carotte' },
    { type: 'sacs', x: 980 },
    { type: 'caisse', x: 1450, contenu: 'mais' },
    { type: 'caisse', x: 1920, contenu: 'carotte' },
    { type: 'caisse', x: 3120, contenu: 'mais' },
    { type: 'caisse', x: 3680, contenu: 'carotte' },
    { type: 'sacs', x: 4170 },
    { type: 'caisse', x: 4480, contenu: 'mais' },
    { type: 'caisse', x: 4840, contenu: 'carotte' },
    { type: 'caisse', x: 5640, contenu: 'mais' },
    { type: 'caisse', x: 5700, contenu: 'carotte' },
    { type: 'caisse', x: 8860, contenu: 'mais' },
    { type: 'caisse', x: 9680, contenu: 'carotte' },
    { type: 'caisse', x: 9745, contenu: 'mais' },
  ],
  apparitions: [
    // Le quai des dirigeables : le parachutiste d'abord, tout seul.
    { type: 'para', x: 480 },
    { type: 'pois', x: 850, y: BAS },
    { type: 'para', x: 920 },
    { type: 'mecano', x: 1180 },
    { type: 'oignon', x: 1260, y: HAUT },
    // Entre les ballons.
    { type: 'pois', x: 2270, y: HAUT },
    { type: 'haricot', x: 2380 },
    { type: 'mecano', x: 2490, y: CIME },
    { type: 'para', x: 2560 },
    { type: 'oignon', x: 2710, y: HAUT },
    { type: 'haricot', x: 2840 },
    { type: 'pois', x: 2990, y: CIME },
    { type: 'mecano', x: 3110 },
    // Le couloir du vent.
    { type: 'para', x: 3700 },
    { type: 'pois', x: 3830, y: BAS },
    { type: 'haricot', x: 3960 },
    { type: 'mecano', x: 4080 },
    { type: 'oignon', x: 4130, y: HAUT },
    { type: 'para', x: 4350 },
    { type: 'pois', x: 4470, y: BAS },
    { type: 'para', x: 4500 },
    { type: 'mecano', x: 4790 },
    // En avion.
    { type: 'para', x: 6450 },
    { type: 'para', x: 6560 },
    { type: 'pois', x: 6690, y: HAUT },
    { type: 'haricot', x: 6840 },
    { type: 'para', x: 7000 },
    { type: 'para', x: 7110 },
    { type: 'pois', x: 7310, y: BAS },
    { type: 'haricot', x: 7420 },
    { type: 'para', x: 7560 },
    { type: 'haricot', x: 7700 },
    { type: 'pois', x: 7830, y: CIME },
    { type: 'para', x: 7960 },
    { type: 'para', x: 8060 },
    { type: 'pois', x: 8300, y: BAS },
    { type: 'haricot', x: 8340 },
    { type: 'para', x: 8480 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'para', cote: 'ciel', apres: 10, place: 0.7 },
          { type: 'para', cote: 'ciel', apres: 60, place: 0.25 },
          { type: 'mecano', cote: 'droite', apres: 130 },
        ],
        [
          { type: 'haricot', cote: 'droite', apres: 10 },
          { type: 'para', cote: 'ciel', apres: 120, place: 0.5 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'mecano', cote: 'droite', apres: 10 },
          { type: 'mecano', cote: 'gauche', apres: 90 },
        ],
        [
          { type: 'para', cote: 'ciel', apres: 10, place: 0.2 },
          { type: 'para', cote: 'ciel', apres: 40, place: 0.8 },
          { type: 'haricot', cote: 'gauche', apres: 130 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'haricot', cote: 'droite', apres: 10 },
          { type: 'mecano', cote: 'droite', apres: 110 },
        ],
        [
          { type: 'aubergine', cote: 'droite', apres: 10 },
          { type: 'para', cote: 'ciel', apres: 60, place: 0.3 },
          { type: 'para', cote: 'ciel', apres: 110, place: 0.6 },
          { type: 'mecano', cote: 'gauche', apres: 190 },
        ],
      ],
    },
    {
      x: 8880,
      vagues: [
        [
          { type: 'para', cote: 'ciel', apres: 10, place: 0.75 },
          { type: 'para', cote: 'ciel', apres: 50, place: 0.3 },
          { type: 'mecano', cote: 'droite', apres: 110 },
        ],
        [
          { type: 'haricot', cote: 'droite', apres: 10 },
          { type: 'aubergine', cote: 'gauche', apres: 90 },
          { type: 'para', cote: 'ciel', apres: 170, place: 0.6 },
        ],
      ],
    },
    { x: 9920, vagues: [[{ type: 'artichaut', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5760, 8760, 9800],
};
