import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';
import { SOL } from './reglages';

/** Une barque : elle va et vient sur l'eau, et porte le héros. */
const barque = (de: number, a: number, periode: number) => ({ de, a, periode, h: 24, l: 100 });
/** Une dalle volante au-dessus d'un gouffre. */
const dalle = (de: number, a: number, periode: number) => ({ de, a, periode, h: 40, l: 100 });
/** Là-haut, pour les scarabées et les vautours. */
const VOL = SOL - 150;
const rythme = (...b: [x: number, decalage: number][]): { x: number; decalage: number }[] =>
  b.map(([x, decalage]) => ({ x, decalage }));

/** Monde 6, niveau 1 : les dunes. Le sable colle aux pattes, et les scarabées sortent en bande. */
export const DUNES: Niveau = {
  id: 'dunes',
  medaille: 36,
  longueur: 7800,
  plateformes: etages({
    bas: [780, 2120, 2880, 4100, 5000],
    haut: [980, 2340, 2680, 4320, 4780],
    cime: [1170, 4540],
  }),
  souffles: [900, 2240, 4240, 5140],
  rafales: [{ x: 4060, l: 620, force: -0.7 }],
  boue: trous([1050, 110], [2500, 130], [4430, 220], [5280, 90]),
  obstacles: depots({
    sacs: [650, 2030, 3060, 5080],
    carotte: [530, 1930, 3920, 5480, 6720],
    mais: [1340, 3140, 5660, 6790],
  }),
  apparitions: troupe({
    scarabee: [
      [680, VOL],
      [1120, VOL],
      [2200, VOL],
      [2620, VOL],
      [3000, VOL],
      [4200, VOL],
      [4640, VOL],
      [5220, VOL],
    ],
    okra: [740, 1280, [850, BAS], 2100, [2750, HAUT], 3090, 4160, [4850, HAUT], 5420],
    patate: [600, 1000, 2010, 2580, 3980, 4900, 5340],
    momie: [1240, 2820, 4040, 5120, 5560],
    pois: [
      [2410, HAUT],
      [4390, HAUT],
      [5070, BAS],
    ],
  }),
  arenes: [
    {
      x: 1410,
      vagues: [
        vague(['scarabee', 'droite', 10], ['patate', 'gauche', 60], ['okra', 'droite', 120]),
        vague(['momie', 'droite', 10], ['scarabee', 'gauche', 70], ['patate', 'droite', 110]),
      ],
    },
    {
      x: 3190,
      vagues: [
        vague(['okra', 'droite', 10], ['scarabee', 'gauche', 60], ['scarabee', 'droite', 120]),
        vague(['momie', 'gauche', 10], ['okra', 'droite', 60], ['patate', 'ciel', 120, 0.6]),
      ],
    },
    {
      x: 5760,
      vagues: [
        vague(['scarabee', 'gauche', 10], ['scarabee', 'droite', 50], ['okra', 'droite', 110]),
        vague(['vautour', 'droite', 10], ['momie', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['momie', 'droite', 10], ['momie', 'gauche', 70], ['scarabee', 'droite', 140]),
      ],
    },
    antre(6900, 'scorpion'),
  ],
  reprises: [60, 1490, 3270, 3820, 5590, 6620],
};

/** Niveau 2 : l'oasis. On saute de barque en barque, et l'eau nous regarde. */
export const OASIS: Niveau = {
  id: 'oasis',
  medaille: 36,
  longueur: 7900,
  trou: 'mer',
  plateformes: etages({
    bas: [760, 2100, 2940, 4120, 5180],
    haut: [960, 2300, 2740, 4340, 4980],
    cime: [1140, 2520, 4660],
  }),
  souffles: [2220, 4260],
  wagons: [barque(2370, 2590, 280), barque(4430, 4780, 340)],
  boue: trous([900, 180], [2345, 360], [4400, 500], [5290, 130]),
  obstacles: depots({
    sacs: [650, 2020, 3110, 5150],
    carotte: [530, 1930, 4000, 5600, 6840],
    mais: [1360, 3180, 5680, 6910],
  }),
  apparitions: troupe({
    jarre: [620, 1200, 1300, 2060, 2820, 3060, 4180, 5080, 5480],
    scarabee: [
      [720, VOL],
      [1060, VOL],
      [2420, VOL],
      [2640, VOL],
      [4320, VOL],
      [4720, VOL],
      [5360, VOL],
    ],
    okra: [
      [830, BAS],
      [1210, CIME],
      [2590, CIME],
      [3010, BAS],
      [4730, CIME],
      [5250, BAS],
    ],
    vautour: [
      [1260, VOL],
      [2900, VOL],
      [4600, VOL],
      [5540, VOL],
    ],
    patate: [600, 1980, 2760, 3140, 4060, 5000, 5460],
    pois: [
      [1030, HAUT],
      [2370, HAUT],
      [4410, HAUT],
      [5050, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['jarre', 'droite', 10], ['scarabee', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['vautour', 'droite', 10], ['okra', 'gauche', 60], ['jarre', 'droite', 120]),
      ],
    },
    {
      x: 3240,
      vagues: [
        vague(['jarre', 'gauche', 10], ['jarre', 'droite', 40], ['scarabee', 'droite', 110]),
        vague(['vautour', 'gauche', 10], ['vautour', 'droite', 80], ['patate', 'droite', 130]),
      ],
    },
    {
      x: 5860,
      vagues: [
        vague(['okra', 'droite', 10], ['okra', 'gauche', 60], ['scarabee', 'droite', 120]),
        vague(['jarre', 'ciel', 5, 0.3], ['jarre', 'ciel', 30, 0.7], ['vautour', 'droite', 90]),
        vague(['gardien', 'droite', 10], ['scarabee', 'gauche', 80], ['patate', 'droite', 140]),
      ],
    },
    antre(7020, 'croco'),
  ],
  reprises: [60, 1500, 3320, 3890, 5740, 6760],
};

/** Niveau 3 : le souk. On traverse les toits sur un tapis volant. */
export const SOUK: Niveau = {
  id: 'souk',
  medaille: 38,
  longueur: 10200,
  trou: 'mer',
  monture: { de: 2300, a: 7300, engin: 'tapis' },
  plateformes: etages({
    bas: [780, 1800, 3320, 4660, 5960],
    haut: [980, 3500, 4840, 6140],
  }),
  boue: trous(
    [900, 110],
    [2780, 90],
    [3400, 220],
    [4080, 100],
    [4420, 110],
    [4740, 220],
    [5440, 100],
    [5700, 110],
    [6060, 220],
    [6720, 110],
  ),
  obstacles: depots({
    sacs: [660, 1960, 2960, 3880, 4260, 5220, 5860, 6520, 6940],
    carotte: [530, 2160, 5000, 7480, 9150],
    mais: [1240, 2090, 3740, 7560, 9220],
  }),
  apparitions: troupe({
    jarre: [600, 1160, 2040, 2640, 3160, 3980, 4580, 5160, 5620, 6360, 7000],
    okra: [720, 1760, 2900, 3240, 4200, 5080, 5820, 6440, 6860, 7470],
    scarabee: [
      [1100, VOL],
      [1880, VOL],
      [2720, VOL],
      [3100, VOL],
      [3720, VOL],
      [4320, VOL],
      [4900, VOL],
      [5340, VOL],
      [5940, VOL],
      [6260, VOL],
      [6620, VOL],
      [7080, VOL],
    ],
    vautour: [
      [1200, VOL],
      [3600, VOL],
      [4520, VOL],
      [5400, VOL],
      [6800, VOL],
    ],
    pois: [
      [850, BAS],
      [3390, BAS],
      [3570, HAUT],
      [4910, HAUT],
      [6210, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1310,
      vagues: [
        vague(['jarre', 'droite', 10], ['okra', 'gauche', 60], ['scarabee', 'droite', 120]),
        vague(['gardien', 'droite', 10], ['jarre', 'gauche', 70], ['patate', 'droite', 140]),
      ],
    },
    {
      x: 8200,
      vagues: [
        vague(['okra', 'droite', 10], ['okra', 'gauche', 50], ['scarabee', 'droite', 110]),
        vague(['gardien', 'gauche', 10], ['vautour', 'droite', 60]),
        vague(['jarre', 'ciel', 5, 0.3], ['jarre', 'ciel', 30, 0.7], ['gardien', 'droite', 100]),
      ],
    },
    antre(9320, 'genie'),
  ],
  reprises: [60, 1390, 2200, 7360, 8040, 9090],
};

/** Niveau 4 : le temple du sphinx. Des boules à pics se balancent entre les colonnes. */
export const TEMPLE: Niveau = {
  id: 'temple',
  medaille: 38,
  longueur: 8000,
  pluie: 'caillou',
  plateformes: etages({
    bas: [740, 2100, 2900, 4140, 5120],
    haut: [940, 2320, 2700, 4360, 4920],
    cime: [2500, 4640],
  }),
  balanciers: rythme([1230, 0], [2560, 60], [3090, 0], [4060, 40], [4560, 0], [5380, 100]),
  meteores: [
    { x: 2020, l: 260 },
    { x: 4780, l: 420 },
  ],
  boue: trous([1030, 100], [2420, 90], [2660, 90], [4430, 90], [5240, 90]),
  obstacles: depots({
    sacs: [640, 1970, 2960, 4980, 5560],
    carotte: [520, 1890, 3960, 5640, 6940],
    mais: [1360, 3180, 5710, 7010],
  }),
  apparitions: troupe({
    gardien: [860, 1300, 2220, 3020, 4240, 5060, 5500],
    momie: [620, 1160, 2060, 2840, 4020, 4720, 5320, 5600],
    okra: [
      [810, BAS],
      [1010, HAUT],
      [2390, HAUT],
      [2970, BAS],
      [4710, CIME],
      [4990, HAUT],
    ],
    vautour: [
      [980, VOL],
      [2620, VOL],
      [3140, VOL],
      [4500, VOL],
      [5180, VOL],
    ],
    scarabee: [
      [700, VOL],
      [2360, VOL],
      [4300, VOL],
      [5440, VOL],
    ],
    patate: [580, 2000, 2780, 4100, 4840, 5400],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['gardien', 'droite', 10], ['okra', 'gauche', 70], ['patate', 'droite', 130]),
        vague(['momie', 'droite', 10], ['momie', 'gauche', 60], ['vautour', 'droite', 130]),
      ],
    },
    {
      x: 3240,
      vagues: [
        vague(['okra', 'gauche', 10], ['okra', 'droite', 50], ['gardien', 'droite', 120]),
        vague(['vautour', 'gauche', 10], ['momie', 'droite', 60], ['patate', 'ciel', 120, 0.4]),
      ],
    },
    {
      x: 5960,
      vagues: [
        vague(['gardien', 'gauche', 10], ['gardien', 'droite', 80]),
        vague(['scarabee', 'gauche', 10], ['scarabee', 'droite', 50], ['okra', 'droite', 110]),
        vague(['momie', 'ciel', 5, 0.3], ['momie', 'ciel', 30, 0.7], ['gardien', 'droite', 120]),
      ],
    },
    antre(7120, 'sphinx'),
  ],
  reprises: [60, 1500, 3320, 3840, 5840, 6840],
};

/** Niveau 5 : le tombeau. Il fait noir, les blocs grimacent, et quelque chose se déroule. */
export const TOMBEAU: Niveau = {
  id: 'tombeau',
  medaille: 38,
  longueur: 8200,
  plateformes: etages({
    bas: [760, 2100, 2900, 4120, 5180],
    haut: [960, 2320, 2700, 4340, 4960],
    cime: [1150, 2520, 4660],
  }),
  flammes: rythme([1250, 0], [2060, 90], [3090, 0], [4070, 40], [4880, 60], [5480, 20]),
  presses: rythme([2560, 0], [4500, 40], [4640, 120], [5400, 60]),
  balanciers: rythme([1080, 40], [2380, 0], [5060, 0]),
  boue: trous([880, 90], [2700, 90], [4260, 90], [5270, 80]),
  obstacles: depots({
    sacs: [650, 2000, 3000, 5580],
    carotte: [530, 1930, 3960, 5690, 7090],
    mais: [1360, 3220, 5760, 7160],
  }),
  apparitions: troupe({
    momie: [620, 820, 1180, 2020, 2240, 2840, 3160, 4040, 4400, 4980, 5340, 5620],
    jarre: [740, 1310, 2160, 2980, 4180, 4780, 5140, 5540],
    gardien: [1140, 2460, 4600, 5240],
    scarabee: [
      [980, VOL],
      [2420, VOL],
      [2800, VOL],
      [4340, VOL],
      [5020, VOL],
    ],
    okra: [
      [1220, CIME],
      [2590, CIME],
      [2970, BAS],
      [4730, CIME],
      [5250, BAS],
    ],
    pois: [
      [1030, HAUT],
      [2390, HAUT],
      [4410, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1430,
      vagues: [
        vague(['momie', 'droite', 10], ['momie', 'gauche', 50], ['scarabee', 'droite', 120]),
        vague(['jarre', 'ciel', 5, 0.3], ['jarre', 'ciel', 30, 0.7], ['momie', 'droite', 100]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(['gardien', 'droite', 10], ['momie', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['momie', 'ciel', 5, 0.25], ['momie', 'ciel', 40, 0.75], ['okra', 'droite', 110]),
      ],
    },
    {
      x: 6100,
      vagues: [
        vague(['momie', 'gauche', 10], ['momie', 'droite', 40], ['jarre', 'ciel', 100, 0.5]),
        vague(['gardien', 'droite', 10], ['scarabee', 'gauche', 60], ['scarabee', 'droite', 110]),
        vague(['navet', 'droite', 10], ['momie', 'gauche', 90]),
      ],
    },
    antre(7270, 'momiarque'),
  ],
  reprises: [60, 1510, 3380, 3860, 5930, 7000],
};

/** Niveau 6 : le grand fleuve. Des barques, du vent, et des vautours qui n'attendent que ça. */
export const FLEUVE: Niveau = {
  id: 'fleuve',
  medaille: 38,
  longueur: 8200,
  trou: 'mer',
  ventEnLair: true,
  plateformes: etages({
    bas: [780, 2100, 3000, 4140, 5240],
    haut: [980, 2300, 2800, 4360, 5040],
    cime: [1160, 2560, 4700],
  }),
  souffles: [880, 2230, 4270, 5160],
  wagons: [barque(1030, 1130, 220), barque(2370, 2680, 300), barque(4440, 4840, 340)],
  rafales: [
    { x: 2060, l: 640, force: 0.7 },
    { x: 4120, l: 760, force: -0.7 },
  ],
  boue: trous([1000, 250], [2345, 450], [4410, 550], [5340, 130]),
  obstacles: depots({
    sacs: [650, 1970, 3140, 5560],
    carotte: [530, 1900, 3940, 5700, 7090],
    mais: [1390, 3230, 5850, 7160],
  }),
  apparitions: troupe({
    vautour: [
      [700, VOL],
      [1080, VOL],
      [2400, VOL],
      [2700, VOL],
      [3180, VOL],
      [4500, VOL],
      [4860, VOL],
      [5420, VOL],
    ],
    okra: [
      620,
      [850, BAS],
      [1230, CIME],
      2160,
      [2630, CIME],
      [3070, BAS],
      4100,
      [4770, CIME],
      5120,
      [5310, BAS],
    ],
    jarre: [740, 1330, 2040, 2920, 3090, 4220, 5060, 5520],
    scarabee: [
      [1160, VOL],
      [2300, VOL],
      [2560, VOL],
      [4340, VOL],
      [4700, VOL],
      [5240, VOL],
    ],
    patate: [600, 1290, 2000, 2860, 3060, 4060, 5000, 5600],
    gardien: [2100, 4180, 5660],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['vautour', 'droite', 10], ['jarre', 'gauche', 50], ['okra', 'droite', 120]),
        vague(['vautour', 'gauche', 10], ['vautour', 'droite', 70], ['patate', 'droite', 130]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(['okra', 'gauche', 10], ['jarre', 'droite', 40], ['vautour', 'droite', 110]),
        vague(['gardien', 'droite', 10], ['scarabee', 'gauche', 60], ['jarre', 'ciel', 120, 0.4]),
      ],
    },
    {
      x: 6060,
      vagues: [
        vague(['vautour', 'gauche', 10], ['okra', 'droite', 50], ['okra', 'gauche', 120]),
        vague(['gardien', 'gauche', 10], ['jarre', 'droite', 50], ['vautour', 'droite', 130]),
        vague(['scarabee', 'gauche', 10], ['scarabee', 'droite', 40], ['momie', 'droite', 90]),
      ],
    },
    antre(7280, 'cobra'),
  ],
  reprises: [60, 1530, 3380, 3840, 5960, 7000],
};

/** Niveau 7 : la salle du trésor. Tout brille, tout est piégé, et tout est gardé. */
export const TRESOR: Niveau = {
  id: 'tresor',
  medaille: 40,
  longueur: 8300,
  trou: 'ciel',
  plateformes: etages({
    bas: [760, 2100, 2940, 4120, 5240],
    haut: [960, 2320, 2740, 4340, 5040],
    cime: [1150, 2540, 4560, 4820],
  }),
  souffles: [2240, 4260],
  wagons: [dalle(2380, 2590, 280), dalle(4450, 4820, 330)],
  presses: rythme([1290, 0], [3080, 40], [5100, 0]),
  balanciers: rythme([830, 0], [3180, 90], [4060, 0], [5460, 40], [5620, 120]),
  flammes: rythme([2040, 0], [2860, 60], [5000, 0]),
  boue: trous([1010, 160], [2345, 370], [4420, 520], [5330, 100]),
  obstacles: depots({
    sacs: [650, 1960, 3010, 5710],
    carotte: [530, 1890, 3940, 5560, 7190],
    mais: [1380, 3270, 5790, 7260],
  }),
  apparitions: troupe({
    gardien: [620, 1240, 2160, 2800, 3140, 4200, 5080, 5520, 5680],
    jarre: [720, 1340, 2080, 2980, 4100, 4980, 5180, 5600],
    scarabee: [
      [900, VOL],
      [1100, VOL],
      [2400, VOL],
      [2620, VOL],
      [3060, VOL],
      [4480, VOL],
      [4720, VOL],
      [5380, VOL],
    ],
    okra: [
      [830, BAS],
      [1220, CIME],
      [2610, CIME],
      [3010, BAS],
      [4630, CIME],
      [4890, CIME],
      [5310, BAS],
    ],
    momie: [600, 2000, 2900, 4040, 5140, 5440],
    pois: [
      [1030, HAUT],
      [2390, HAUT],
      [4410, HAUT],
      [5110, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['gardien', 'droite', 10], ['jarre', 'gauche', 40], ['scarabee', 'droite', 120]),
        vague(['okra', 'droite', 10], ['gardien', 'gauche', 60], ['okra', 'droite', 140]),
      ],
    },
    {
      x: 3340,
      vagues: [
        vague(['scarabee', 'gauche', 10], ['scarabee', 'droite', 40], ['gardien', 'droite', 90]),
        vague(['jarre', 'ciel', 5, 0.25], ['jarre', 'ciel', 30, 0.75], ['vautour', 'droite', 90]),
      ],
    },
    {
      x: 6120,
      vagues: [
        vague(['gardien', 'gauche', 10], ['okra', 'droite', 50], ['okra', 'gauche', 130]),
        vague(['navet', 'droite', 10], ['scarabee', 'gauche', 80]),
        vague(['gardien', 'droite', 10], ['gardien', 'gauche', 60], ['jarre', 'ciel', 150, 0.5]),
      ],
    },
    antre(7370, 'scarabor'),
  ],
  reprises: [60, 1530, 3420, 3830, 5910, 7120],
};

/** Niveau 8 : la grande pyramide. Elle tremble de partout, et le Pharaon a faim tout en haut. */
export const PYRAMIDE: Niveau = {
  id: 'pyramide',
  medaille: 42,
  longueur: 8700,
  trou: 'ciel',
  pluie: 'caillou',
  plateformes: etages({
    bas: [780, 2100, 2940, 4140, 5280, 6300],
    haut: [980, 2320, 2740, 4360, 5080, 6080],
    cime: [1160, 2540, 4600, 4840],
  }),
  souffles: [900, 2240, 4280, 5200],
  wagons: [dalle(2380, 2590, 280), dalle(4460, 4860, 340)],
  meteores: [
    { x: 3000, l: 240 },
    { x: 5420, l: 360 },
    { x: 6400, l: 420 },
  ],
  presses: rythme([1310, 0], [5120, 40], [5960, 0]),
  balanciers: rythme([3160, 0], [4060, 40], [5560, 0], [5760, 90], [6560, 40]),
  flammes: rythme([2050, 0], [2900, 60], [6680, 20]),
  boue: trous([900, 210], [2345, 370], [4420, 560], [5380, 100], [6160, 120]),
  obstacles: depots({
    sacs: [660, 1980, 3070, 5520, 6620],
    carotte: [540, 1900, 3960, 5650, 6780, 7540],
    mais: [1410, 3260, 5700, 6840, 7610],
  }),
  apparitions: troupe({
    momie: [600, 1200, 2080, 2840, 3100, 4100, 5140, 5600, 6400, 6720],
    gardien: [740, 1260, 2160, 3020, 4220, 5160, 5480, 5880, 6480],
    vautour: [
      [700, VOL],
      [1060, VOL],
      [2420, VOL],
      [2640, VOL],
      [4540, VOL],
      [4880, VOL],
      [6100, VOL],
      [6640, VOL],
    ],
    okra: [
      [850, BAS],
      [1230, CIME],
      [2610, CIME],
      [3010, BAS],
      [4670, CIME],
      [4910, CIME],
      [6150, HAUT],
      [6370, BAS],
    ],
    jarre: [1360, 2020, 2820, 4180, 5340, 5820, 6340, 6560],
    scarabee: [
      [1120, VOL],
      [2300, VOL],
      [3180, VOL],
      [4400, VOL],
      [4760, VOL],
      [5700, VOL],
      [6240, VOL],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['gardien', 'droite', 10], ['momie', 'gauche', 50], ['vautour', 'droite', 130]),
        vague(['okra', 'gauche', 10], ['okra', 'droite', 40], ['jarre', 'ciel', 110, 0.5]),
      ],
    },
    {
      x: 3330,
      vagues: [
        vague(['navet', 'droite', 10], ['momie', 'gauche', 70], ['scarabee', 'droite', 130]),
        vague(['gardien', 'gauche', 10], ['gardien', 'droite', 60], ['vautour', 'droite', 140]),
      ],
    },
    antre(7800, 'pharaon'),
  ],
  reprises: [60, 1540, 3410, 5015, 6900, 7450],
};
