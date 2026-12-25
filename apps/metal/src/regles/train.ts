import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

/** Monde 2, niveau 1 : le train fou. On court sur les toits, jusqu'à la Locomotive-Patate. */
export const TRAIN: Niveau = {
  id: 'train',
  medaille: 46,
  longueur: 9600,
  vide: true,
  plateformes: [
    { x: 760, y: BAS, l: 150 },
    { x: 1180, y: BAS, l: 150 },
    { x: 1350, y: HAUT, l: 150 },
    // Les wagons plats : on passe de caisse en caisse au-dessus du vide.
    { x: 2090, y: BAS, l: 150 },
    { x: 2280, y: HAUT, l: 150 },
    { x: 2460, y: BAS, l: 150 },
    { x: 2980, y: BAS, l: 150 },
    // Le concert sur rails.
    { x: 4700, y: BAS, l: 150 },
    // Le bout du train se décroche.
    { x: 5640, y: BAS, l: 150 },
    { x: 6060, y: BAS, l: 150 },
    { x: 6240, y: HAUT, l: 150 },
    { x: 6700, y: BAS, l: 150 },
    // Le tender à charbon.
    { x: 7560, y: BAS, l: 150 },
    { x: 7740, y: HAUT, l: 150 },
    { x: 7920, y: BAS, l: 150 },
  ],
  wagons: [
    { de: 2680, a: 2830, periode: 260 },
    { de: 6420, a: 6540, periode: 250 },
  ],
  // Des soupapes qui crachent leur vapeur brûlante.
  flammes: [
    { x: 1440, decalage: 0 },
    { x: 7300, decalage: 0 },
    { x: 7400, decalage: 90 },
    { x: 8120, decalage: 40 },
    { x: 8220, decalage: 145 },
  ],
  poutres: [
    { x: 3560, l: 1020 },
    { x: 8020, l: 420 },
  ],
  coulee: { de: 5500, a: 6960, vitesse: 1.5 },
  boue: [
    { x: 620, l: 84 },
    { x: 1080, l: 84 },
    { x: 2100, l: 130 },
    { x: 2320, l: 110 },
    { x: 2500, l: 90 },
    { x: 2670, l: 250 },
    { x: 3480, l: 80 },
    { x: 4660, l: 80 },
    { x: 5560, l: 84 },
    { x: 5880, l: 90 },
    { x: 6220, l: 100 },
    { x: 6410, l: 210 },
    { x: 6800, l: 84 },
    { x: 7480, l: 80 },
    { x: 7700, l: 100 },
    { x: 7980, l: 80 },
  ],
  obstacles: [
    { type: 'caisse', x: 560, contenu: 'carotte' },
    { type: 'sacs', x: 960 },
    { type: 'caisse', x: 1300, contenu: 'mais' },
    { type: 'caisse', x: 1900, contenu: 'carotte' },
    { type: 'sacs', x: 2020 },
    { type: 'caisse', x: 3080, contenu: 'mais' },
    { type: 'caisse', x: 3620, contenu: 'carotte' },
    { type: 'caisse', x: 4120, contenu: 'mais' },
    { type: 'sacs', x: 4840 },
    { type: 'caisse', x: 5440, contenu: 'carotte' },
    { type: 'caisse', x: 6160, contenu: 'mais' },
    { type: 'caisse', x: 7180, contenu: 'carotte' },
    { type: 'sacs', x: 7640 },
    { type: 'caisse', x: 7860, contenu: 'mais' },
    { type: 'caisse', x: 8400, contenu: 'carotte' },
    { type: 'caisse', x: 8480, contenu: 'mais' },
  ],
  apparitions: [
    // Les wagons de marchandises : le bandit d'abord, tout seul.
    { type: 'bandit', x: 520 },
    { type: 'pois', x: 840, y: BAS },
    { type: 'patate', x: 940 },
    { type: 'bandit', x: 1220 },
    { type: 'oignon', x: 1420, y: HAUT },
    // Les wagons plats.
    { type: 'pois', x: 2160, y: BAS },
    { type: 'piment', x: 2300, y: 90 },
    { type: 'oignon', x: 2540, y: BAS },
    { type: 'ail', x: 2760, y: 110 },
    { type: 'poireau', x: 3050, y: BAS },
    { type: 'bandit', x: 3140 },
    // Le tunnel : les poutres sifflent.
    { type: 'draisine', x: 3700 },
    { type: 'chauffeur', x: 3900 },
    { type: 'bandit', x: 4060 },
    { type: 'radis', x: 4220 },
    { type: 'draisine', x: 4380 },
    { type: 'chauffeur', x: 4520 },
    // Le concert.
    { type: 'epi', x: 4780, y: BAS },
    { type: 'echalote', x: 4880 },
    // Le train se décroche : ils gênent, puis tombent avec les wagons.
    { type: 'patate', x: 5740 },
    { type: 'bandit', x: 5840 },
    { type: 'pois', x: 6130, y: BAS },
    { type: 'piment', x: 6300, y: 100 },
    { type: 'patate', x: 6640 },
    { type: 'epi', x: 6780, y: BAS },
    { type: 'patate', x: 6900 },
    // Le tender à charbon.
    { type: 'chauffeur', x: 7360 },
    { type: 'poireau', x: 7620, y: BAS },
    { type: 'bandit', x: 7660 },
    { type: 'oignon', x: 7800, y: HAUT },
    { type: 'aubergine', x: 7900 },
    { type: 'chauffeur', x: 8080 },
    { type: 'draisine', x: 8280 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'bandit', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'gauche', apres: 60 },
          { type: 'bandit', cote: 'droite', apres: 130 },
        ],
        [
          { type: 'draisine', cote: 'droite', apres: 10 },
          { type: 'piment', cote: 'ciel', apres: 120, place: 0.4 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'chauffeur', cote: 'droite', apres: 10 },
          { type: 'bandit', cote: 'gauche', apres: 100 },
        ],
        [
          { type: 'draisine', cote: 'gauche', apres: 10 },
          { type: 'echalote', cote: 'droite', apres: 90 },
          { type: 'bandit', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'chauffeur', cote: 'droite', apres: 10 },
          { type: 'navet', cote: 'gauche', apres: 90 },
        ],
        [
          { type: 'draisine', cote: 'droite', apres: 10 },
          { type: 'bandit', cote: 'ciel', apres: 100, place: 0.3 },
          { type: 'chourave', cote: 'droite', apres: 170 },
        ],
      ],
    },
    {
      x: 7000,
      vagues: [
        [
          { type: 'bandit', cote: 'droite', apres: 10 },
          { type: 'bandit', cote: 'gauche', apres: 70 },
          { type: 'chauffeur', cote: 'droite', apres: 140 },
        ],
      ],
    },
    { x: 8720, vagues: [[{ type: 'loco', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5380, 7080, 8590],
};
