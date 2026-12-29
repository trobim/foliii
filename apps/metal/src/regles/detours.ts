import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';

/** Les niveaux ajoutés aux deux premiers mondes : trois à la ferme, deux sur la route. */

const rythme = (...b: [x: number, decalage: number][]): { x: number; decalage: number }[] =>
  b.map(([x, decalage]) => ({ x, decalage }));

/** Monde 1, niveau 2 : la grange. Le foin a des yeux, et les bottes roulent toutes seules. */
export const GRANGE: Niveau = {
  id: 'grange',
  medaille: 32,
  longueur: 7000,
  plateformes: etages({
    bas: [900, 2060, 2400, 3560, 4420, 4860, 5420],
    haut: [1080, 2230, 3740, 4640],
  }),
  tonneaux: [{ x: 3280, l: 1700 }],
  boue: trous([2080, 440], [3900, 130], [4480, 420]),
  obstacles: depots({
    sacs: [1280, 1980, 2760, 3480, 5240],
    carotte: [560, 2900, 4300, 5740],
    mais: [1900, 3820, 5800],
  }),
  apparitions: troupe({
    patate: [640, 860, 2020, 2660, 3600, 4180, 5320],
    fourcheur: [760, [1160, HAUT], 1860, 2620, 3420, [3820, HAUT], 4260, 5160, 5600],
    botte: [980, 1240, 1800, 2700, 3700, 4080, 5120, 5480, 5680],
    pois: [
      [2300, HAUT],
      [4720, HAUT],
      [5480, BAS],
    ],
    tomate: [2800, 4000, 5260],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['patate', 'droite', 10], ['fourcheur', 'droite', 50], ['patate', 'gauche', 110]),
        vague(['botte', 'droite', 10], ['patate', 'ciel', 60, 0.3], ['fourcheur', 'droite', 140]),
      ],
    },
    {
      x: 2980,
      vagues: [
        vague(['fourcheur', 'gauche', 10], ['tomate', 'droite', 60], ['botte', 'droite', 110]),
        vague(['botte', 'gauche', 10], ['botte', 'droite', 50], ['pois', 'ciel', 120, 0.8]),
      ],
    },
    antre(6080, 'tracteur'),
  ],
  reprises: [60, 1500, 3060, 5000, 5860],
};

/** Monde 1, niveau 4 : la cave. Il fait noir, ça sent le champignon, et quelqu'un a germé. */
export const CAVE: Niveau = {
  id: 'cave',
  medaille: 36,
  longueur: 7600,
  plateformes: etages({
    bas: [820, 2020, 2400, 3520, 4300, 4700, 5700],
    haut: [1000, 2210, 3700, 4500, 5880],
  }),
  stalactites: [700, 1200, 1900, 2680, 3440, 3960, 4160, 5080, 5440, 5620],
  boue: trous([1040, 120], [2060, 440], [3860, 120], [4340, 440], [5260, 120]),
  obstacles: depots({
    sacs: [640, 1960, 2780, 3400, 5010, 6060],
    carotte: [540, 2860, 4080, 5140, 6240],
    mais: [1820, 3620, 6370],
  }),
  apparitions: troupe({
    sporeux: [
      680,
      [900, BAS],
      1280,
      2000,
      [2290, HAUT],
      2720,
      3500,
      4040,
      [4580, HAUT],
      5400,
      5960,
    ],
    mineur: [800, 1220, 1880, 2620, 3420, 3780, 4120, 5090, 5560, 6120],
    aubergine: [1340, 2820, 5200],
    pois: [
      [1080, HAUT],
      [3780, HAUT],
      [5960, HAUT],
    ],
    piment: [2560, 4200, 4900, 5640, 6000],
  }),
  arenes: [
    {
      x: 1400,
      vagues: [
        vague(['mineur', 'droite', 10], ['sporeux', 'droite', 60], ['mineur', 'gauche', 120]),
        vague(['piment', 'droite', 10], ['sporeux', 'gauche', 50], ['aubergine', 'droite', 120]),
      ],
    },
    {
      x: 2920,
      vagues: [
        vague(['sporeux', 'gauche', 10], ['sporeux', 'droite', 40], ['mineur', 'droite', 110]),
        vague(['mineur', 'ciel', 10, 0.3], ['mineur', 'ciel', 60, 0.75], ['pois', 'droite', 130]),
      ],
    },
    antre(6680, 'germe'),
  ],
  reprises: [60, 1480, 3000, 4960, 6320],
};

/** Monde 1, niveau 6 : la cuisine, en pleine nuit. Tout est géant, sauf notre faim. */
export const CUISINE: Niveau = {
  id: 'cuisine',
  medaille: 38,
  longueur: 8000,
  lave: 'soupe',
  plateformes: etages({
    bas: [800, 2060, 2440, 3560, 4340, 4760, 5800],
    haut: [990, 2250, 3750, 4550, 5990],
  }),
  flammes: rythme([720, 0], [1290, 70], [2720, 0], [3480, 40], [4080, 110], [5160, 0], [5320, 90]),
  boue: trous([1040, 110], [2090, 460], [3860, 120], [4380, 480], [5560, 120]),
  obstacles: depots({
    sacs: [640, 1940, 2840, 3400, 5060, 6260],
    carotte: [540, 1820, 4180, 5440, 6480],
    mais: [1360, 3640, 6540],
  }),
  apparitions: troupe({
    fourchette: [660, 1240, 1900, [2140, BAS], 2780, 3560, 4000, [4840, BAS], 5240, 5720, 6340],
    tasse: [820, 1330, 1780, 2640, 3360, 3780, 4240, 5090, 5420, 5700, 6200],
    oignon: [880, 2900, 5120, 6120],
    pois: [
      [1070, HAUT],
      [2330, HAUT],
      [4630, HAUT],
      [6070, HAUT],
    ],
    chourave: [1980, 4120, 5480],
    tomate: [2680, 3520, 6400],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['tasse', 'droite', 10], ['fourchette', 'gauche', 60], ['tomate', 'droite', 120]),
        vague(['chourave', 'droite', 10], ['fourchette', 'droite', 70], ['tasse', 'gauche', 130]),
      ],
    },
    {
      x: 2960,
      vagues: [
        vague(['fourchette', 'gauche', 10], ['fourchette', 'droite', 40], ['tasse', 'droite', 110]),
        vague(['tasse', 'gauche', 10], ['tasse', 'droite', 40], ['oignon', 'ciel', 120, 0.7]),
      ],
    },
    antre(7080, 'essoreuse'),
  ],
  reprises: [60, 1520, 3040, 4960, 6600],
};

/** Monde 2, niveau 2 : le western. Le shérif est parti, les tomates ont pris la banque. */
export const WESTERN: Niveau = {
  id: 'western',
  medaille: 40,
  longueur: 8600,
  plateformes: etages({
    bas: [780, 2060, 2440, 3560, 4300, 4680, 5900, 6300],
    haut: [970, 2250, 3750, 4490, 6100],
  }),
  tonneaux: [
    { x: 1700, l: 1200 },
    { x: 5200, l: 1700 },
  ],
  boue: trous([1030, 120], [2100, 420], [3860, 120], [4340, 440], [5400, 120], [5960, 420]),
  obstacles: depots({
    sacs: [640, 1940, 2760, 3420, 5040, 6640],
    carotte: [540, 1820, 4160, 5240, 6980],
    mais: [1340, 3660, 5700, 7040],
  }),
  apparitions: troupe({
    cowboy: [
      660,
      [870, BAS],
      1260,
      1880,
      [2330, HAUT],
      2680,
      3500,
      4060,
      [4570, HAUT],
      5140,
      5640,
      [6180, HAUT],
      6760,
    ],
    cavalier: [760, 1200, 1760, 2620, 3380, 3800, 4220, 4990, 5320, 5780, 6560, 6880],
    bandit: [900, 1980, 2860, 4000, 5080, 5560, 6700],
    epi: [1320, 3620, 5000, 6820],
    pois: [
      [1050, HAUT],
      [3830, HAUT],
      [6380, BAS],
    ],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['cowboy', 'droite', 10], ['cavalier', 'gauche', 60], ['bandit', 'droite', 120]),
        vague(['cavalier', 'droite', 10], ['cowboy', 'gauche', 60], ['cowboy', 'droite', 120]),
      ],
    },
    {
      x: 2940,
      vagues: [
        vague(['bandit', 'gauche', 10], ['cowboy', 'droite', 40], ['cavalier', 'droite', 120]),
        vague(['cowboy', 'ciel', 10, 0.25], ['cowboy', 'ciel', 40, 0.8], ['epi', 'droite', 120]),
      ],
    },
    antre(7600, 'jalapeno'),
  ],
  reprises: [60, 1500, 3020, 4860, 7100],
};

/** Monde 2, niveau 6 : la piste de ski. Ça glisse, ça souffle, et ça lance des boules de neige. */
export const SKI: Niveau = {
  id: 'ski',
  medaille: 42,
  longueur: 8900,
  trou: 'ciel',
  plateformes: etages({
    bas: [780, 2060, 2960, 4240, 5160, 6300],
    haut: [970, 2260, 2760, 4440, 4960, 6500],
    cime: [1150, 4700],
  }),
  ressorts: [880, 2980, 5180],
  wagons: [
    { de: 2450, a: 2680, periode: 280, h: 40, l: 100 },
    { de: 4640, a: 4900, periode: 310, h: 40, l: 100 },
  ],
  glace: [
    { x: 560, l: 320 },
    { x: 1800, l: 260 },
    { x: 3480, l: 620 },
    { x: 5500, l: 700 },
  ],
  rafales: [
    { x: 3360, l: 760, force: -0.5 },
    { x: 5400, l: 820, force: -0.6 },
  ],
  stalactites: [2120, 3700, 4120, 5700, 5980],
  boue: trous([1020, 120], [2420, 360], [4180, 110], [4590, 400], [6340, 140]),
  obstacles: depots({
    sacs: [660, 1980, 3180, 4040, 5420, 6680],
    carotte: [540, 1860, 4060, 5480, 7100],
    mais: [1360, 3300, 6240, 7160],
  }),
  apparitions: troupe({
    skieur: [720, 1240, 1900, 2180, 3470, 3780, 4100, 5560, 5860, 6200, 6760, 6960],
    boulette: [
      820,
      1300,
      2000,
      [2340, HAUT],
      3100,
      3640,
      4000,
      [4520, HAUT],
      5480,
      5760,
      6100,
      [6580, HAUT],
      6860,
    ],
    poireau: [900, 2140, 3560, 5460, 6640],
    celeri: [1200, 3240, 3900, 5640, 6060],
    pois: [
      [1220, CIME],
      [2840, HAUT],
      [4780, CIME],
      [5040, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['skieur', 'droite', 10], ['boulette', 'gauche', 60], ['skieur', 'droite', 130]),
        vague(['boulette', 'droite', 10], ['celeri', 'gauche', 60], ['poireau', 'droite', 130]),
      ],
    },
    {
      x: 6900,
      vagues: [
        vague(['boulette', 'gauche', 10], ['skieur', 'droite', 50], ['boulette', 'droite', 120]),
        vague(['skieur', 'gauche', 10], ['skieur', 'droite', 60], ['poireau', 'ciel', 130, 0.6]),
      ],
    },
    antre(7980, 'yeti'),
  ],
  reprises: [60, 1520, 3340, 5340, 7000],
};
