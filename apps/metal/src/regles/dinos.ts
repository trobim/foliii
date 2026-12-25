import { SOL } from './reglages';
import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';

/** Une pierre moussue qui flotte et promène le héros. */
const radeau = (de: number, a: number, periode: number, h = 34) => ({ de, a, periode, h, l: 110 });
/** En plein ciel, pour les ptéros. */
const CIEL_HAUT = SOL - 150;

/** Monde 4, niveau 1 : la jungle des fougères. Les cosses-raptors courent très vite. */
export const FOUGERES: Niveau = {
  id: 'fougeres',
  medaille: 32,
  longueur: 7620,
  plateformes: etages({
    bas: [820, 2160, 2640, 4040, 4820],
    haut: [1010, 2400, 4260, 4600],
    cime: [1180, 4430],
  }),
  ressorts: [1090, 2320, 4180],
  boue: trous([930, 110], [2480, 130], [4330, 220]),
  obstacles: depots({
    sacs: [680, 2060, 2900, 4740],
    carotte: [540, 1920, 3820, 5380, 6570],
    mais: [1330, 2990, 5450, 6640],
  }),
  apparitions: troupe({
    raptor: [620, 830, 1260, 2100, 2720, 2850, 3960, 4700, 5000, 5120],
    patate: [720, 2020, 2060, 4100, 5200],
    pois: [
      [880, BAS],
      [2470, HAUT],
      [4340, HAUT],
      [4890, BAS],
    ],
    oeuf: [1210, 2560, 2960, 4160, 4960],
    ptero: [
      [2280, CIEL_HAUT],
      [4500, CIEL_HAUT],
    ],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['raptor', 'droite', 10], ['raptor', 'gauche', 70], ['raptor', 'droite', 130]),
        vague(['patate', 'ciel', 10, 0.3], ['patate', 'ciel', 40, 0.7], ['raptor', 'droite', 100]),
      ],
    },
    {
      x: 3080,
      vagues: [
        vague(['ptero', 'droite', 10], ['raptor', 'gauche', 80]),
        vague(['oeuf', 'ciel', 10, 0.75], ['raptor', 'droite', 60], ['raptor', 'gauche', 120]),
      ],
    },
    {
      x: 5620,
      vagues: [
        vague(['raptor', 'droite', 10], ['raptor', 'gauche', 50], ['ptero', 'droite', 110]),
        vague(['oeuf', 'ciel', 5, 0.25], ['oeuf', 'ciel', 25, 0.8], ['raptor', 'droite', 90]),
        vague(['ankylo', 'droite', 10], ['raptor', 'gauche', 110], ['patate', 'droite', 150]),
      ],
    },
    antre(6740, 'rhubarbe'),
  ],
  reprises: [60, 1500, 3160, 3720, 5500, 6510],
};

/** Niveau 2 : la vallée des nids. Chaque œuf cache peut-être une carotte de mauvaise humeur. */
export const NIDS: Niveau = {
  id: 'nids',
  medaille: 36,
  longueur: 7920,
  plateformes: etages({
    bas: [760, 2140, 2940, 4120, 5080],
    haut: [960, 2360, 2740, 4340, 4880],
    cime: [1150, 2550, 4610],
  }),
  ressorts: [880, 2480, 4540],
  boue: trous([1020, 130], [2600, 120], [4700, 130]),
  obstacles: depots({
    sacs: [640, 2040, 3180, 5290],
    carotte: [520, 1940, 4000, 5640, 6870],
    mais: [1380, 3260, 5710, 6940],
  }),
  apparitions: troupe({
    oeuf: [
      700,
      [830, BAS],
      1230,
      1300,
      2100,
      [2430, HAUT],
      2820,
      [3010, BAS],
      3240,
      4080,
      [4410, HAUT],
      4800,
      5220,
      5420,
    ],
    ptero: [
      [980, CIEL_HAUT],
      [2300, CIEL_HAUT],
      [2900, CIEL_HAUT],
      [4240, CIEL_HAUT],
      [5000, CIEL_HAUT],
    ],
    raptor: [600, 2220, 3120, 4180, 5160, 5500],
    pois: [
      [1220, CIME],
      [2620, CIME],
      [4680, CIME],
    ],
    cracheur: [1340, 2680, 4960],
  }),
  arenes: [
    {
      x: 1470,
      vagues: [
        vague(['ptero', 'droite', 10], ['ptero', 'gauche', 90]),
        vague(['oeuf', 'ciel', 5, 0.2], ['oeuf', 'ciel', 25, 0.8], ['raptor', 'droite', 80]),
      ],
    },
    {
      x: 3340,
      vagues: [
        vague(['cracheur', 'droite', 10], ['raptor', 'gauche', 70]),
        vague(['oeuf', 'ciel', 5, 0.5], ['ptero', 'droite', 50], ['raptor', 'gauche', 120]),
      ],
    },
    {
      x: 5900,
      vagues: [
        vague(['ptero', 'gauche', 10], ['cracheur', 'droite', 60]),
        vague(['oeuf', 'ciel', 5, 0.2], ['oeuf', 'ciel', 20, 0.55], ['oeuf', 'ciel', 35, 0.85]),
        vague(['ankylo', 'droite', 10], ['ptero', 'gauche', 90], ['raptor', 'droite', 160]),
      ],
    },
    antre(7040, 'maman'),
  ],
  reprises: [60, 1550, 3420, 3900, 5780, 6810],
};

/** Niveau 3 : la grande cascade, et le Tricéra-Chou qui ne veut voir personne sur son herbe. */
export const CASCADE: Niveau = {
  id: 'cascade',
  medaille: 32,
  longueur: 7100,
  trou: 'mer',
  plateformes: etages({
    bas: [780, 2120, 2820, 4180, 5120],
    haut: [980, 2340, 4400, 4920],
    cime: [2520, 4660],
  }),
  wagons: [radeau(2400, 2620, 300), radeau(4460, 4760, 330)],
  souffles: [900, 5060],
  boue: trous([960, 140], [2380, 340], [4430, 430]),
  obstacles: depots({
    sacs: [660, 2040, 2960, 5320],
    carotte: [530, 1950, 4040, 5860],
    mais: [1360, 3080, 5400, 5930],
  }),
  apparitions: troupe({
    raptor: [600, 1180, 2080, 2900, 4120, 5260, 5480],
    ankylo: [1280, 3020, 5180],
    cracheur: [720, 2760, 4980],
    pois: [
      [850, BAS],
      [2410, HAUT],
      [4730, CIME],
    ],
    oignon: [
      [1050, HAUT],
      [4990, HAUT],
    ],
    ptero: [
      [2300, CIEL_HAUT],
      [2560, CIEL_HAUT],
      [4360, CIEL_HAUT],
      [4700, CIEL_HAUT],
    ],
    oeuf: [2200, 4260, 5380],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['ankylo', 'droite', 10], ['raptor', 'gauche', 90]),
        vague(['cracheur', 'droite', 10], ['cracheur', 'gauche', 80], ['ptero', 'droite', 150]),
      ],
    },
    {
      x: 3160,
      vagues: [
        vague(['raptor', 'gauche', 10], ['raptor', 'droite', 50], ['ptero', 'gauche', 110]),
        vague(['aubergine', 'droite', 10], ['ankylo', 'gauche', 80], ['oeuf', 'ciel', 140, 0.7]),
      ],
    },
    antre(6220, 'trice'),
  ],
  reprises: [60, 1540, 3240, 3920, 5520, 6090],
};

/** Niveau 4 : le champ de geysers. L'un nous porte, l'autre nous cuit : ils ne se ressemblent pas. */
export const GEYSERS: Niveau = {
  id: 'geysers',
  medaille: 36,
  longueur: 8120,
  plateformes: etages({
    bas: [760, 2140, 2920, 4140, 5180],
    haut: [1000, 2380, 2700, 4400, 4980],
    cime: [1180, 2540, 4640, 4800],
  }),
  souffles: [930, 2310, 2860, 4330, 5120],
  flammes: [
    { x: 1330, decalage: 0 },
    { x: 2060, decalage: 90 },
    { x: 2480, decalage: 30 },
    { x: 3100, decalage: 0 },
    { x: 3170, decalage: 75 },
    { x: 4080, decalage: 40 },
    { x: 4560, decalage: 0 },
    { x: 4720, decalage: 80 },
    { x: 5420, decalage: 20 },
    { x: 5500, decalage: 95 },
  ],
  boue: trous([1050, 150], [2560, 150], [4440, 90], [4860, 120]),
  obstacles: depots({
    sacs: [650, 1960, 5330],
    carotte: [530, 1890, 4000, 5700, 7070],
    mais: [1410, 3260, 5770, 7140],
  }),
  apparitions: troupe({
    stego: [700, 1240, 2220, 3040, 4220, 5060, 5560],
    raptor: [590, 860, 2020, 2780, 4160, 5240, 5620],
    ankylo: [2660, 4940],
    ptero: [
      [1140, CIEL_HAUT],
      [2500, CIEL_HAUT],
      [4500, CIEL_HAUT],
      [5300, CIEL_HAUT],
    ],
    pois: [
      [1070, HAUT],
      [2610, CIME],
      [4870, CIME],
    ],
    epi: [
      [830, BAS],
      [2770, HAUT],
      [4470, HAUT],
    ],
    oeuf: [1380, 3220, 5380],
  }),
  arenes: [
    {
      x: 1500,
      vagues: [
        vague(['stego', 'droite', 10], ['raptor', 'gauche', 80]),
        vague(['ptero', 'droite', 10], ['stego', 'gauche', 60], ['raptor', 'droite', 140]),
      ],
    },
    {
      x: 3350,
      vagues: [
        vague(['ankylo', 'droite', 10], ['stego', 'gauche', 90]),
        vague(['raptor', 'droite', 10], ['raptor', 'gauche', 50], ['cracheur', 'droite', 110]),
      ],
    },
    {
      x: 6100,
      vagues: [
        vague(['stego', 'gauche', 10], ['stego', 'droite', 70]),
        vague(['oeuf', 'ciel', 5, 0.5], ['ptero', 'droite', 40], ['ptero', 'gauche', 120]),
        vague(['navet', 'droite', 10], ['ankylo', 'gauche', 90], ['raptor', 'droite', 170]),
      ],
    },
    antre(7240, 'diplo'),
  ],
  reprises: [60, 1580, 3430, 3900, 5880, 7010],
};

/** Niveau 5 : la cavalcade. Un petit dinosaure nous prend sur son dos, et tout le monde court. */
export const CAVALCADE: Niveau = {
  id: 'cavalcade',
  medaille: 38,
  longueur: 10120,
  lave: true,
  monture: { de: 2300, a: 7200 },
  plateformes: etages({
    bas: [780, 1820, 3300, 4640, 5900],
    haut: [980, 3480, 4820, 6080],
  }),
  boue: trous(
    [900, 110],
    [2760, 90],
    [3380, 220],
    [4060, 100],
    [4400, 110],
    [4720, 220],
    [5420, 100],
    [5640, 110],
    [6000, 220],
    [6640, 110],
  ),
  obstacles: depots({
    sacs: [660, 1980, 2960, 3860, 4240, 5200, 5800, 6460, 6860],
    carotte: [530, 2160, 4985, 7400, 9070],
    mais: [1260, 2090, 3720, 7480, 9140],
  }),
  apparitions: troupe({
    raptor: [
      600, 1160, 1780, 2620, 2880, 3140, 3700, 3960, 4300, 4560, 5060, 5320, 5560, 5880, 6300, 6540,
      6780, 7000,
    ],
    patate: [720, 2060, 2700, 3220, 4180, 5140, 5760, 6380, 6920],
    ptero: [
      [1900, CIEL_HAUT],
      [3080, CIEL_HAUT],
      [4500, CIEL_HAUT],
      [5380, CIEL_HAUT],
      [6200, CIEL_HAUT],
    ],
    pois: [
      [850, BAS],
      [3370, BAS],
      [3550, HAUT],
      [4890, HAUT],
      [6150, HAUT],
    ],
    cracheur: [1220, 7390],
  }),
  arenes: [
    {
      x: 1320,
      vagues: [
        vague(['raptor', 'droite', 10], ['stego', 'gauche', 70]),
        vague(['ankylo', 'droite', 10], ['raptor', 'gauche', 60], ['raptor', 'droite', 130]),
      ],
    },
    {
      x: 8120,
      vagues: [
        vague(['raptor', 'droite', 10], ['raptor', 'gauche', 40], ['raptor', 'droite', 80]),
        vague(['ankylo', 'gauche', 10], ['ankylo', 'droite', 90]),
        vague(['navet', 'droite', 10], ['stego', 'gauche', 80], ['ptero', 'droite', 160]),
      ],
    },
    antre(9240, 'spino'),
  ],
  reprises: [60, 1400, 2200, 7260, 7960, 9010],
};

/** Niveau 6 : les falaises des ptéros. Tout en bas, la brume ; tout en haut, leur Reine. */
export const FALAISE: Niveau = {
  id: 'falaise',
  medaille: 36,
  longueur: 7500,
  trou: 'ciel',
  ventEnLair: true,
  plateformes: etages({
    bas: [780, 2100, 2860, 4120, 5240],
    haut: [980, 2300, 2660, 4340, 5040],
    cime: [1160, 2480, 4540, 4860],
  }),
  wagons: [radeau(4500, 4860, 340, 40)],
  souffles: [1120, 2440, 4280],
  rafales: [
    { x: 2040, l: 560, force: -0.8 },
    { x: 4080, l: 620, force: 0.8 },
  ],
  boue: trous([900, 220], [2240, 180], [2520, 280], [4380, 540], [5340, 120]),
  obstacles: depots({
    sacs: [660, 2020, 5180],
    carotte: [540, 1940, 4020, 5700, 6380],
    mais: [1380, 3120, 5630, 6450],
  }),
  apparitions: troupe({
    ptero: [
      [720, CIEL_HAUT],
      [1060, CIEL_HAUT],
      [2180, CIEL_HAUT],
      [2580, CIEL_HAUT],
      [3040, CIEL_HAUT],
      [4240, CIEL_HAUT],
      [4640, CIEL_HAUT],
      [5120, CIEL_HAUT],
      [5500, CIEL_HAUT],
    ],
    cracheur: [600, 2080, 3000, 5260],
    stego: [1300, 4160, 5560],
    pois: [
      [850, BAS],
      [2370, HAUT],
      [4610, CIME],
      [5110, HAUT],
    ],
    oignon: [
      [1230, CIME],
      [2730, HAUT],
    ],
    oeuf: [[2170, BAS], [2930, BAS], [4410, HAUT], 5480],
    raptor: [3080, 4100, 5220],
  }),
  arenes: [
    {
      x: 1350,
      vagues: [
        vague(['ptero', 'droite', 10], ['ptero', 'gauche', 70], ['raptor', 'droite', 130]),
        vague(['stego', 'droite', 10], ['cracheur', 'gauche', 90]),
      ],
    },
    {
      x: 3200,
      vagues: [
        vague(['ankylo', 'droite', 10], ['ptero', 'gauche', 70]),
        vague(['oeuf', 'ciel', 5, 0.3], ['stego', 'droite', 50], ['ptero', 'droite', 140]),
      ],
    },
    antre(6620, 'reine'),
  ],
  reprises: [60, 1430, 3280, 3920, 5760, 6500],
};

/** Niveau 7 : les fosses de goudron, à la nuit tombée. Ça colle, ça pique, et l'ambre éclaire. */
export const GOUDRON: Niveau = {
  id: 'goudron',
  medaille: 40,
  longueur: 8320,
  plateformes: etages({
    bas: [760, 2120, 2960, 4120, 5220],
    haut: [960, 2340, 2760, 4320, 5020],
    cime: [2540, 4520, 4800],
  }),
  ressorts: [2260, 4660],
  boue: trous([860, 260], [2300, 420], [2860, 110], [4240, 520], [5300, 140]),
  obstacles: depots({
    sacs: [650, 2040, 3080, 5160],
    carotte: [530, 1950, 4020, 5640, 7270],
    mais: [1370, 3260, 5720, 7340],
  }),
  apparitions: troupe({
    zombie: [700, 1240, 2060, 3140, 4140, 5180, 5480],
    cracheur: [600, 1320, 2100, 3180, 4080, 5560],
    ankylo: [1180, 3040, 5440],
    stego: [2820, 4920, 5600],
    ptero: [
      [1000, CIEL_HAUT],
      [2480, CIEL_HAUT],
      [4420, CIEL_HAUT],
      [4880, CIEL_HAUT],
    ],
    pois: [
      [1030, HAUT],
      [2610, CIME],
      [4590, CIME],
      [5290, BAS],
    ],
    oeuf: [
      [830, BAS],
      [2830, HAUT],
      [4390, HAUT],
      [5090, HAUT],
    ],
    raptor: [2160, 3220, 5120],
  }),
  arenes: [
    {
      x: 1410,
      vagues: [
        vague(
          ['zombie', 'terre', 10, 0.75],
          ['zombie', 'terre', 40, 0.2],
          ['raptor', 'droite', 90],
        ),
        vague(['cracheur', 'droite', 10], ['ankylo', 'gauche', 80]),
      ],
    },
    {
      x: 3340,
      vagues: [
        vague(['stego', 'gauche', 10], ['cracheur', 'droite', 60]),
        vague(['navet', 'droite', 10], ['zombie', 'terre', 60, 0.3], ['ptero', 'gauche', 130]),
      ],
    },
    {
      x: 6300,
      vagues: [
        vague(['zombie', 'terre', 5, 0.25], ['zombie', 'terre', 25, 0.6], ['ptero', 'droite', 80]),
        vague(['ankylo', 'droite', 10], ['ankylo', 'gauche', 90], ['oeuf', 'ciel', 150, 0.5]),
        vague(['canonnier', 'droite', 10], ['stego', 'gauche', 90], ['raptor', 'droite', 170]),
      ],
    },
    antre(7440, 'mammouth'),
  ],
  reprises: [60, 1490, 3420, 3910, 5820, 7210],
};

/** Niveau 8 : le cratère. Des étoiles tombent, la lave court, et le Cornichon-Rex a faim. */
export const CRATERE: Niveau = {
  id: 'cratere',
  medaille: 42,
  longueur: 8600,
  lave: true,
  plateformes: etages({
    bas: [800, 2120, 2920, 4140, 5000, 6300],
    haut: [1000, 2340, 2700, 4360, 4780, 6080],
    cime: [2520, 4580],
  }),
  meteores: [
    { x: 660, l: 640 },
    { x: 2060, l: 1000 },
    { x: 6180, l: 700 },
  ],
  coulee: { de: 4080, a: 5400, vitesse: 1.15 },
  wagons: [radeau(2420, 2640, 300)],
  boue: trous([930, 170], [2400, 350], [4280, 130], [4620, 130], [5100, 110], [6160, 220]),
  obstacles: depots({
    sacs: [660, 2040, 3060, 5940],
    carotte: [540, 1940, 3980, 5490, 6700, 7440],
    mais: [1360, 3180, 5550, 6780, 7510],
  }),
  apparitions: troupe({
    raptor: [600, 1200, 2080, 3000, 4200, 4500, 4900, 5240, 5900, 6440, 6560],
    stego: [1280, 3120, 5700, 6860],
    ankylo: [740, 2880, 5840, 6600],
    cracheur: [2160, 3080, 6020, 6920],
    ptero: [
      [1080, CIEL_HAUT],
      [2560, CIEL_HAUT],
      [4700, CIEL_HAUT],
      [6240, CIEL_HAUT],
      [6760, CIEL_HAUT],
    ],
    pois: [
      [870, BAS],
      [2590, CIME],
      [4650, CIME],
      [6150, HAUT],
    ],
    oeuf: [[1070, HAUT], [2770, HAUT], [4430, HAUT], 5640, 6980],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['raptor', 'droite', 10], ['stego', 'gauche', 60], ['raptor', 'droite', 130]),
        vague(['ankylo', 'gauche', 10], ['ptero', 'droite', 80], ['cracheur', 'droite', 150]),
      ],
    },
    {
      x: 3260,
      vagues: [
        vague(['navet', 'droite', 10], ['raptor', 'gauche', 70], ['raptor', 'droite', 130]),
        vague(['ptero', 'gauche', 10], ['ankylo', 'droite', 70], ['oeuf', 'ciel', 140, 0.4]),
      ],
    },
    antre(7720, 'trex'),
  ],
  reprises: [60, 1530, 3340, 5450, 6990, 7590],
};
