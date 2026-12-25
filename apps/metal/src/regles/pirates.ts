import type { Niveau } from './niveau';
import { BAS, HAUT } from './niveau';

const radeau = (de: number, a: number, periode: number) => ({ de, a, periode, h: 8, l: 88 });

/** Monde 2, niveau 2 : la flotte des pirates, de pont en pont jusqu'au Capitaine Poireau. */
export const PIRATES: Niveau = {
  id: 'pirates',
  medaille: 46,
  longueur: 9600,
  trou: 'mer',
  pluie: 'boulet-fer',
  plateformes: [
    { x: 800, y: BAS, l: 150 },
    { x: 1200, y: BAS, l: 150 },
    { x: 1370, y: HAUT, l: 150 },
    // Dans la mâture, au-dessus de l'eau.
    { x: 2110, y: BAS, l: 150 },
    { x: 2290, y: HAUT, l: 150 },
    { x: 2480, y: BAS, l: 150 },
    { x: 2960, y: BAS, l: 150 },
    // Sous la bordée.
    { x: 3800, y: BAS, l: 150 },
    { x: 4300, y: BAS, l: 150 },
    // La cale aux tonneaux.
    { x: 5700, y: BAS, l: 150 },
    { x: 6120, y: BAS, l: 150 },
    { x: 6290, y: HAUT, l: 150 },
    { x: 6640, y: BAS, l: 150 },
    // La tempête.
    { x: 7480, y: BAS, l: 150 },
    { x: 7660, y: HAUT, l: 150 },
    { x: 7960, y: BAS, l: 150 },
  ],
  wagons: [
    radeau(2660, 2800, 280),
    radeau(4610, 4720, 260),
    radeau(7360, 7480, 260),
    radeau(7860, 7990, 270),
  ],
  meteores: [{ x: 3560, l: 1020 }],
  tonneaux: [{ x: 5480, l: 1360 }],
  rafales: [{ x: 7140, l: 1240, force: -0.8 }],
  boue: [
    { x: 660, l: 90 },
    { x: 1080, l: 90 },
    { x: 2110, l: 130 },
    { x: 2330, l: 120 },
    { x: 2510, l: 90 },
    { x: 2660, l: 230 },
    { x: 3470, l: 84 },
    { x: 4030, l: 90 },
    { x: 4600, l: 210 },
    { x: 7350, l: 220 },
    { x: 7850, l: 230 },
    { x: 8250, l: 90 },
  ],
  obstacles: [
    { type: 'caisse', x: 580, contenu: 'carotte' },
    { type: 'sacs', x: 1000 },
    { type: 'caisse', x: 1330, contenu: 'mais' },
    { type: 'caisse', x: 1920, contenu: 'carotte' },
    { type: 'sacs', x: 2040 },
    { type: 'caisse', x: 3080, contenu: 'mais' },
    { type: 'caisse', x: 3680, contenu: 'carotte' },
    { type: 'sacs', x: 4240 },
    { type: 'caisse', x: 4480, contenu: 'mais' },
    { type: 'caisse', x: 4860, contenu: 'carotte' },
    { type: 'caisse', x: 5440, contenu: 'mais' },
    { type: 'caisse', x: 6900, contenu: 'carotte' },
    { type: 'sacs', x: 7240 },
    { type: 'caisse', x: 7780, contenu: 'mais' },
    { type: 'caisse', x: 8400, contenu: 'carotte' },
    { type: 'caisse', x: 8480, contenu: 'mais' },
  ],
  apparitions: [
    // Le port : le flibustier d'abord, tout seul.
    { type: 'flibustier', x: 540 },
    { type: 'pois', x: 870, y: BAS },
    { type: 'flibustier', x: 980 },
    { type: 'matelot', x: 1240 },
    { type: 'oignon', x: 1440, y: HAUT },
    // La mâture.
    { type: 'pois', x: 2180, y: BAS },
    { type: 'matelot', x: 2320 },
    { type: 'oignon', x: 2560, y: BAS },
    { type: 'piment', x: 2780, y: 100 },
    { type: 'poireau', x: 3040, y: BAS },
    { type: 'flibustier', x: 3120 },
    // La bordée d'en face.
    { type: 'canonnier', x: 3720 },
    { type: 'flibustier', x: 3900 },
    { type: 'pois', x: 4000 },
    { type: 'canonnier', x: 4200 },
    { type: 'matelot', x: 4340 },
    { type: 'flibustier', x: 4540 },
    // La cale aux tonneaux.
    { type: 'pois', x: 5780, y: BAS },
    { type: 'flibustier', x: 5900 },
    { type: 'oignon', x: 6190, y: BAS },
    { type: 'matelot', x: 6260 },
    { type: 'epi', x: 6360, y: HAUT },
    { type: 'canonnier', x: 6560 },
    { type: 'poireau', x: 6710, y: BAS },
    { type: 'flibustier', x: 6860 },
    // La tempête.
    { type: 'flibustier', x: 7320 },
    { type: 'pois', x: 7550, y: BAS },
    { type: 'matelot', x: 7700 },
    { type: 'canonnier', x: 7820 },
    { type: 'oignon', x: 8030, y: BAS },
    { type: 'matelot', x: 8180 },
    { type: 'canonnier', x: 8380 },
  ],
  arenes: [
    {
      x: 1520,
      vagues: [
        [
          { type: 'flibustier', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'gauche', apres: 60 },
          { type: 'matelot', cote: 'ciel', apres: 120, place: 0.6 },
        ],
        [
          { type: 'canonnier', cote: 'droite', apres: 10 },
          { type: 'flibustier', cote: 'gauche', apres: 110 },
        ],
      ],
    },
    {
      x: 3160,
      vagues: [
        [
          { type: 'matelot', cote: 'ciel', apres: 10, place: 0.3 },
          { type: 'matelot', cote: 'ciel', apres: 90, place: 0.7 },
        ],
        [
          { type: 'canonnier', cote: 'gauche', apres: 10 },
          { type: 'flibustier', cote: 'droite', apres: 80 },
          { type: 'flibustier', cote: 'droite', apres: 160 },
        ],
      ],
    },
    {
      x: 4920,
      vagues: [
        [
          { type: 'canonnier', cote: 'droite', apres: 10 },
          { type: 'chourave', cote: 'gauche', apres: 100 },
        ],
        [
          { type: 'matelot', cote: 'ciel', apres: 10, place: 0.5 },
          { type: 'navet', cote: 'droite', apres: 70 },
          { type: 'flibustier', cote: 'gauche', apres: 170 },
        ],
      ],
    },
    {
      x: 6980,
      vagues: [
        [
          { type: 'flibustier', cote: 'droite', apres: 10 },
          { type: 'matelot', cote: 'ciel', apres: 80, place: 0.4 },
          { type: 'canonnier', cote: 'droite', apres: 170 },
        ],
      ],
    },
    { x: 8720, vagues: [[{ type: 'capitaine', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1600, 3240, 5330, 7060, 8590],
};
