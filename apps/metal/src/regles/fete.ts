import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';
import { SOL } from './reglages';

/** Une nacelle de la grande roue, au-dessus du vide : elle va et vient, et porte le héros. */
const gondole = (de: number, a: number, periode: number) => ({ de, a, periode, h: 40, l: 100 });
/** Là-haut, pour les choux-ballons ; au ras des têtes, pour les fantômes. */
const VOL = SOL - 150;
const BASSE = SOL - 40;
const rythme = (...b: [x: number, decalage: number][]): { x: number; decalage: number }[] =>
  b.map(([x, decalage]) => ({ x, decalage }));

/** Monde 8, niveau 1 : l’entrée de la fête. Des tomates au volant, et des autos qui rebondissent partout. */
export const AUTOS: Niveau = {
  id: 'autos',
  medaille: 39,
  longueur: 7900,
  trou: 'ciel',
  plateformes: etages({
    bas: [740, 2140, 2980, 4350, 5390],
    haut: [940, 2340, 2760, 4550, 5170],
    cime: [1130, 4970],
  }),
  wagons: [gondole(2500, 2720, 280), gondole(4820, 5110, 320)],
  presses: rythme([1270, 0], [2110, 60], [4320, 20]),
  boue: trous([880, 150], [2490, 360], [4370, 110], [4800, 440]),
  obstacles: depots({
    sacs: [630, 2180, 3210, 4200, 5600],
    carotte: [520, 1900, 4080, 5650, 6840],
    mais: [1350, 2020, 4000, 6910],
  }),
  apparitions: troupe({
    patate: [600, 1300, 2130, 2430, 3190, 4120, 4740, 5620],
    autotampon: [640, 1200, 2070, 2370, 3150, 4040, 4240, 4660, 5440],
    echassier: [
      760,
      [820, BAS],
      [2220, BAS],
      [2840, HAUT],
      3030,
      [4430, BAS],
      4580,
      [5250, HAUT],
      5560,
    ],
    choufleur: [
      [980, VOL],
      [1180, VOL],
      [2550, VOL],
      [2750, VOL],
      [4340, VOL],
      [4880, VOL],
      [5160, VOL],
    ],
    pois: [
      [1010, HAUT],
      [2420, HAUT],
      [4630, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1410,
      vagues: [
        vague(['autotampon', 'droite', 10], ['patate', 'gauche', 60], ['choufleur', 'droite', 120]),
        vague(['echassier', 'droite', 10], ['autotampon', 'gauche', 70], ['patate', 'droite', 140]),
      ],
    },
    {
      x: 3240,
      vagues: [
        vague(
          ['choufleur', 'droite', 10],
          ['choufleur', 'gauche', 60],
          ['autotampon', 'droite', 120],
        ),
        vague(
          ['echassier', 'gauche', 10],
          ['autotampon', 'droite', 60],
          ['patate', 'ciel', 120, 0.6],
        ),
      ],
    },
    {
      x: 5760,
      vagues: [
        vague(
          ['autotampon', 'gauche', 10],
          ['autotampon', 'droite', 60],
          ['choufleur', 'droite', 130],
        ),
        vague(['echassier', 'droite', 10], ['patate', 'gauche', 50], ['choufleur', 'gauche', 110]),
        vague(
          ['autotampon', 'droite', 10],
          ['echassier', 'gauche', 70],
          ['autotampon', 'droite', 140],
        ),
      ],
    },
    antre(7020, 'avocat'),
  ],
  reprises: [60, 1490, 3320, 3860, 5690, 6760],
};

/** Niveau 2 : l’allée des stands. Des trampolines, des boîtes à surprise, et un costaud qui s’ennuie. */
export const STANDS: Niveau = {
  id: 'stands',
  medaille: 39,
  longueur: 8000,
  plateformes: etages({
    bas: [780, 2080, 2920, 4290, 5330],
    haut: [990, 2300, 2710, 4490, 5110],
    cime: [1180, 2500, 4890],
  }),
  ressorts: [900, 2100, 2960, 4310, 5350],
  boue: trous([1040, 120], [2570, 150], [4130, 90], [4940, 240]),
  obstacles: depots({
    sacs: [660, 2310, 3160, 4040, 4530, 5540],
    carotte: [540, 1930, 3960, 5700, 6940],
    mais: [1380, 2000, 5750, 7010],
  }),
  apparitions: troupe({
    patate: [600, 1000, 2530, 3150, 4320, 4800, 5620],
    autotampon: [620, 2190, 2490, 3230, 4000, 4740, 5640],
    diablotin: [
      700,
      [850, BAS],
      1240,
      2330,
      [2380, HAUT],
      3110,
      4080,
      [4370, BAS],
      4580,
      [5190, HAUT],
      5580,
    ],
    choufleur: [
      [760, VOL],
      [1100, VOL],
      [2150, VOL],
      [2590, VOL],
      [2890, VOL],
      [4140, VOL],
      [4460, VOL],
      [4920, VOL],
      [5300, VOL],
    ],
    pois: [
      [1250, CIME],
      [2580, CIME],
      [4970, CIME],
    ],
    echassier: [1320, 2050, 3010, 4260, 5420],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['diablotin', 'droite', 10], ['choufleur', 'gauche', 60], ['patate', 'droite', 120]),
        vague(
          ['echassier', 'droite', 10],
          ['diablotin', 'gauche', 60],
          ['choufleur', 'droite', 130],
        ),
      ],
    },
    {
      x: 3250,
      vagues: [
        vague(
          ['diablotin', 'gauche', 10],
          ['diablotin', 'droite', 50],
          ['choufleur', 'droite', 120],
        ),
        vague(
          ['autotampon', 'droite', 10],
          ['echassier', 'gauche', 60],
          ['patate', 'ciel', 130, 0.5],
        ),
      ],
    },
    {
      x: 5860,
      vagues: [
        vague(
          ['choufleur', 'gauche', 10],
          ['choufleur', 'droite', 40],
          ['diablotin', 'droite', 100],
        ),
        vague(['echassier', 'droite', 10], ['echassier', 'gauche', 60], ['pois', 'droite', 130]),
        vague(
          ['autotampon', 'gauche', 10],
          ['diablotin', 'droite', 50],
          ['autotampon', 'droite', 130],
        ),
      ],
    },
    antre(7120, 'costaud'),
  ],
  reprises: [60, 1520, 3330, 3840, 5790, 6860],
};

/** Niveau 3 : le manoir hanté. Il fait noir, et les fantômes sentent l’ail. */
export const MANOIR: Niveau = {
  id: 'manoir',
  medaille: 39,
  longueur: 8200,
  trou: 'ciel',
  plateformes: etages({
    bas: [760, 2100, 2940, 4270, 5350],
    haut: [970, 2300, 2720, 4480, 5130],
    cime: [1160, 2510, 4690, 4930],
  }),
  wagons: [gondole(2490, 2710, 280), gondole(4710, 5080, 340)],
  presses: rythme([830, 0], [2310, 50], [4220, 0]),
  balanciers: rythme([1260, 0], [2050, 0], [3130, 60], [4100, 0], [4480, 30], [5580, 90]),
  boue: trous([1000, 130], [2450, 390], [4250, 90], [4670, 540]),
  obstacles: depots({
    sacs: [640, 2150, 3220, 4000],
    carotte: [530, 1890, 3910, 5690, 7120],
    mais: [1380, 1960, 5800, 7190],
  }),
  apparitions: troupe({
    artificier: [600, 1240, 2130, 2950, 3990, 4640, 5460],
    diablotin: [
      620,
      [840, BAS],
      [1230, CIME],
      [2180, BAS],
      [2590, CIME],
      [4350, BAS],
      4580,
      [4770, CIME],
      [5010, CIME],
    ],
    esprit: [
      720,
      [900, BASSE],
      [1100, BASSE],
      1200,
      2090,
      [2190, BASSE],
      2370,
      [2550, BASSE],
      [2770, BASSE],
      3030,
      4040,
      4160,
      [4260, BASSE],
      4540,
      [4920, BASSE],
      [5120, BASSE],
      5400,
      5540,
    ],
    pois: [
      [1040, HAUT],
      [2800, HAUT],
      [4560, HAUT],
      [5210, HAUT],
    ],
    echassier: [1320, 2230, 3170, 4120, 5620],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['esprit', 'droite', 10], ['esprit', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['echassier', 'droite', 10], ['diablotin', 'gauche', 60], ['esprit', 'droite', 130]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(['esprit', 'gauche', 10], ['esprit', 'droite', 70]),
        vague(
          ['artificier', 'droite', 10],
          ['esprit', 'gauche', 50],
          ['echassier', 'ciel', 120, 0.4],
        ),
      ],
    },
    {
      x: 6020,
      vagues: [
        vague(['esprit', 'gauche', 10], ['esprit', 'droite', 40], ['esprit', 'droite', 110]),
        vague(
          ['artificier', 'gauche', 10],
          ['diablotin', 'droite', 40],
          ['echassier', 'droite', 130],
        ),
        vague(['esprit', 'droite', 10], ['echassier', 'gauche', 50], ['artificier', 'droite', 130]),
      ],
    },
    antre(7300, 'comte'),
  ],
  reprises: [60, 1530, 3380, 3850, 5930, 7030],
};

/** Niveau 4 : la grande roue. Les nacelles nous portent, et la roue nous regarde. */
export const ROUE: Niveau = {
  id: 'roue',
  medaille: 39,
  longueur: 8200,
  trou: 'ciel',
  plateformes: etages({
    bas: [780, 2080, 2940, 4250, 5350],
    haut: [980, 2280, 2720, 4450, 5130],
    cime: [1170, 2500, 4670, 4910],
  }),
  ressorts: [890, 2090, 2960, 4450, 5370],
  wagons: [gondole(2470, 2690, 270), gondole(4690, 5060, 330)],
  flammes: rythme([1300, 0], [2290, 20], [3150, 60], [4180, 60], [5580, 0]),
  boue: trous([1020, 150], [2430, 390], [4200, 100], [4650, 540]),
  obstacles: depots({
    sacs: [660, 2150, 3230, 4040],
    carotte: [540, 1890, 3990, 5690, 7100],
    mais: [1400, 3240, 5780, 7170],
  }),
  apparitions: troupe({
    patate: [600, 1300, 2110, 2350, 3070, 4140, 4580, 5640],
    artificier: [
      620,
      [850, BAS],
      1240,
      [2160, BAS],
      2330,
      [2800, HAUT],
      3130,
      4080,
      [4330, BAS],
      4540,
      [5210, HAUT],
      5420,
      5620,
    ],
    autotampon: [740, 1340, 2030, 3010, 4120, 4640, 5540],
    choufleur: [
      [960, VOL],
      [1140, VOL],
      [2190, VOL],
      [2510, VOL],
      [2750, VOL],
      [4220, VOL],
      [4460, VOL],
      [4880, VOL],
      [5120, VOL],
    ],
    diablotin: [1200, 2270, 3190, 3980, 4500, 5460],
    pois: [
      [1240, CIME],
      [2580, CIME],
      [4750, CIME],
      [4990, CIME],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(
          ['artificier', 'droite', 10],
          ['artificier', 'gauche', 50],
          ['choufleur', 'droite', 120],
        ),
        vague(
          ['autotampon', 'droite', 10],
          ['diablotin', 'gauche', 50],
          ['artificier', 'droite', 130],
        ),
      ],
    },
    {
      x: 3310,
      vagues: [
        vague(
          ['choufleur', 'gauche', 10],
          ['choufleur', 'droite', 40],
          ['diablotin', 'droite', 110],
        ),
        vague(
          ['artificier', 'gauche', 10],
          ['autotampon', 'droite', 50],
          ['patate', 'ciel', 120, 0.5],
        ),
      ],
    },
    {
      x: 6000,
      vagues: [
        vague(
          ['autotampon', 'gauche', 10],
          ['artificier', 'droite', 40],
          ['choufleur', 'droite', 120],
        ),
        vague(
          ['diablotin', 'ciel', 5, 0.25],
          ['diablotin', 'ciel', 30, 0.75],
          ['artificier', 'droite', 90],
        ),
        vague(
          ['artificier', 'droite', 10],
          ['artificier', 'gauche', 40],
          ['autotampon', 'droite', 110],
        ),
      ],
    },
    antre(7280, 'patisson'),
  ],
  reprises: [60, 1540, 3400, 3860, 5920, 7010],
};

/** Niveau 5 : le palais des miroirs. Qui est qui ? */
export const MIROIRS: Niveau = {
  id: 'miroirs',
  medaille: 39,
  longueur: 8400,
  plateformes: etages({
    bas: [760, 2100, 2940, 4250, 5370],
    haut: [970, 2300, 2720, 4460, 5150],
    cime: [1160, 2510, 4690, 4930],
  }),
  presses: rythme([1290, 0], [2070, 0], [3130, 50], [4000, 110], [4160, 20], [5570, 60]),
  balanciers: rythme([850, 0], [2550, 40], [4480, 80], [4960, 0]),
  flammes: rythme([2290, 0], [4080, 0], [4660, 50]),
  boue: trous([1040, 110], [2630, 120], [4210, 90], [5040, 160]),
  obstacles: depots({
    sacs: [650, 2160, 3220, 4220, 5380],
    carotte: [530, 1890, 3900, 5700, 7280],
    mais: [1390, 3240, 5820, 7350],
  }),
  apparitions: troupe({
    echassier: [620, 1200, 2110, 2350, 2950, 3170, 4040, 4440, 4740, 5440, 5600],
    artificier: [700, [1230, CIME], 2310, [2590, CIME], 4260, [4770, CIME], [5010, CIME]],
    esprit: [740, 1340, 2210, 3010, 3990, 4140, 4540, 5500],
    diablotin: [
      [830, BAS],
      1240,
      [2180, BAS],
      [2800, HAUT],
      3050,
      [4330, BAS],
      4580,
      [5230, HAUT],
      5540,
    ],
    autotampon: [900, 1320, 2050, 2630, 3980, 4380, 5000],
    choufleur: [
      [980, VOL],
      [2490, VOL],
      [2770, VOL],
      [4200, VOL],
      [4880, VOL],
      [5140, VOL],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['echassier', 'droite', 10], ['esprit', 'gauche', 40], ['diablotin', 'droite', 110]),
        vague(
          ['autotampon', 'droite', 10],
          ['echassier', 'gauche', 60],
          ['choufleur', 'droite', 130],
        ),
      ],
    },
    {
      x: 3320,
      vagues: [
        vague(
          ['artificier', 'gauche', 10],
          ['artificier', 'droite', 40],
          ['esprit', 'droite', 110],
        ),
        vague(
          ['esprit', 'ciel', 5, 0.25],
          ['esprit', 'ciel', 30, 0.75],
          ['echassier', 'droite', 100],
        ),
      ],
    },
    {
      x: 6180,
      vagues: [
        vague(
          ['echassier', 'gauche', 10],
          ['echassier', 'droite', 50],
          ['diablotin', 'droite', 130],
        ),
        vague(
          ['autotampon', 'gauche', 10],
          ['choufleur', 'droite', 40],
          ['artificier', 'droite', 110],
        ),
        vague(['esprit', 'droite', 10], ['esprit', 'gauche', 40], ['autotampon', 'droite', 110]),
      ],
    },
    antre(7470, 'clown'),
  ],
  reprises: [60, 1540, 3400, 3850, 5990, 7180],
};

/** Niveau 6 : les montagnes russes. On s’accroche, et on garde les pattes dans le wagon. */
export const MONTAGNES: Niveau = {
  id: 'montagnes',
  medaille: 39,
  longueur: 10300,
  trou: 'ciel',
  monture: { de: 2300, a: 7400, engin: 'rail' },
  pluie: 'petard',
  plateformes: etages({ bas: [780, 1820, 3510, 4850, 6270], haut: [980, 3330, 4670, 6090] }),
  meteores: [
    { x: 660, l: 460 },
    { x: 7560, l: 520 },
  ],
  boue: trous(
    [900, 120],
    [2790, 110],
    [3360, 220],
    [3830, 110],
    [4130, 110],
    [4700, 220],
    [5150, 110],
    [5530, 110],
    [6120, 220],
    [6840, 100],
  ),
  obstacles: depots({
    sacs: [660, 1980, 2680, 3140, 3780, 4460, 5420, 5840, 6740],
    carotte: [530, 2150, 4660, 7560, 9250],
    mais: [1250, 2090, 5980, 7640, 9320],
  }),
  apparitions: troupe({
    patate: [600, 1700, 3080, 4580, 5780, 7000, 7700],
    autotampon: [620, 1160, 1760, 2040, 2620, 3300, 4040, 4520, 5100, 5720, 6540, 7060],
    artificier: [
      720,
      [850, BAS],
      1900,
      2520,
      3000,
      [3410, HAUT],
      4320,
      [4750, HAUT],
      5520,
      [6170, HAUT],
      [6350, BAS],
      6820,
      7620,
    ],
    choufleur: [
      [1100, VOL],
      [1880, VOL],
      [2540, VOL],
      [3040, VOL],
      [3360, VOL],
      [3700, VOL],
      [4360, VOL],
      [4800, VOL],
      [5360, VOL],
      [5980, VOL],
      [6600, VOL],
      [6980, VOL],
    ],
    echassier: [1200, 2020, 2700, 3220, 4140, 5460, 6660, 7860],
  }),
  arenes: [
    {
      x: 1310,
      vagues: [
        vague(
          ['autotampon', 'droite', 10],
          ['choufleur', 'gauche', 50],
          ['artificier', 'droite', 120],
        ),
        vague(['echassier', 'droite', 10], ['autotampon', 'gauche', 60], ['patate', 'droite', 130]),
      ],
    },
    {
      x: 8280,
      vagues: [
        vague(
          ['artificier', 'droite', 10],
          ['artificier', 'gauche', 50],
          ['choufleur', 'droite', 110],
        ),
        vague(
          ['echassier', 'gauche', 10],
          ['autotampon', 'droite', 60],
          ['choufleur', 'gauche', 130],
        ),
        vague(
          ['autotampon', 'ciel', 5, 0.3],
          ['autotampon', 'ciel', 40, 0.7],
          ['diablotin', 'droite', 110],
        ),
      ],
    },
    antre(9420, 'hommecanon'),
  ],
  reprises: [60, 1390, 2200, 7460, 8120, 9190],
};

/** Niveau 7 : la roulotte de la voyante. Elle savait qu’on viendrait. */
export const VOYANCE: Niveau = {
  id: 'voyance',
  medaille: 40,
  longueur: 8100,
  trou: 'ciel',
  plateformes: etages({
    bas: [760, 2120, 2960, 4310, 5370],
    haut: [960, 2320, 2740, 4530, 5150],
    cime: [1150, 2540, 4850],
  }),
  wagons: [gondole(2490, 2720, 280), gondole(4780, 5100, 330)],
  presses: rythme([2350, 0], [4040, 60]),
  flammes: rythme([1240, 0], [2110, 20], [3150, 60], [4160, 40], [4580, 90], [5580, 0]),
  boue: trous([900, 150], [2470, 380], [4230, 110], [4750, 480]),
  obstacles: depots({
    sacs: [640, 2180, 3220, 4100],
    carotte: [530, 1890, 3990, 5690, 7040],
    mais: [1370, 1990, 5760, 7110],
  }),
  apparitions: troupe({
    patate: [580, 1280, 1940, 2130, 4130, 4740, 5640],
    esprit: [
      620,
      [830, BAS],
      [980, BASSE],
      [1160, BASSE],
      2230,
      [2530, BASSE],
      [2770, BASSE],
      [2820, HAUT],
      3190,
      4260,
      [4300, BASSE],
      [4390, BAS],
      4520,
      [4840, BASSE],
      [5160, BASSE],
      [5230, HAUT],
      5620,
    ],
    diablotin: [700, 1200, 2050, 2410, 3030, 3980, 4200, 4640, 5440],
    echassier: [800, 1310, 2310, 3070, 4060, 4700, 5540],
    pois: [
      [1030, HAUT],
      [2400, HAUT],
      [4610, HAUT],
    ],
    artificier: [
      [1220, CIME],
      [2200, BAS],
      [2620, CIME],
      [4930, CIME],
    ],
  }),
  arenes: [
    {
      x: 1430,
      vagues: [
        vague(['diablotin', 'droite', 10], ['patate', 'gauche', 50], ['esprit', 'droite', 120]),
        vague(['echassier', 'droite', 10], ['diablotin', 'gauche', 60], ['esprit', 'droite', 130]),
      ],
    },
    {
      x: 3260,
      vagues: [
        vague(['diablotin', 'gauche', 10], ['diablotin', 'droite', 40], ['patate', 'droite', 120]),
        vague(['esprit', 'droite', 10], ['echassier', 'gauche', 60], ['esprit', 'droite', 130]),
      ],
    },
    {
      x: 5880,
      vagues: [
        vague(['esprit', 'gauche', 10], ['artificier', 'droite', 40], ['diablotin', 'droite', 120]),
        vague(
          ['diablotin', 'ciel', 5, 0.3],
          ['diablotin', 'ciel', 30, 0.7],
          ['echassier', 'droite', 110],
        ),
        vague(['esprit', 'gauche', 10], ['esprit', 'droite', 40], ['echassier', 'gauche', 110]),
      ],
    },
    antre(7220, 'voyante'),
  ],
  reprises: [60, 1510, 3340, 3850, 5810, 6950],
};

/** Niveau 8 : le grand chapiteau. Mesdames et messieurs, le clou du spectacle ! */
export const CHAPITEAU: Niveau = {
  id: 'chapiteau',
  medaille: 42,
  longueur: 8800,
  trou: 'ciel',
  pluie: 'petard',
  plateformes: etages({
    bas: [780, 2100, 2940, 4230, 5250, 6390],
    haut: [990, 2300, 2720, 4450, 5460, 6170],
    cime: [1180, 2500, 5690, 5930],
  }),
  ressorts: [890, 2960, 5490, 6410],
  wagons: [gondole(2490, 2700, 270), gondole(5720, 6110, 330)],
  presses: rythme([1320, 0], [4700, 0], [5560, 40]),
  balanciers: rythme([2010, 0], [4100, 40], [4900, 90], [5100, 0], [6620, 40]),
  flammes: rythme([2290, 60], [3140, 0], [3980, 20]),
  meteores: [
    { x: 3000, l: 240 },
    { x: 4880, l: 360 },
    { x: 6420, l: 420 },
  ],
  boue: trous([1020, 160], [2450, 380], [4390, 120], [5190, 100], [5690, 560]),
  obstacles: depots({
    sacs: [660, 2120, 3210, 4050, 5150],
    carotte: [540, 1900, 5020, 6720, 6860, 7640],
    mais: [1420, 3270, 4970, 6900, 7700],
  }),
  apparitions: troupe({
    patate: [580, 1300, 2050, 3170, 4340, 5220, 6680],
    autotampon: [600, 1220, 2080, 2350, 3110, 3990, 4280, 5070, 5540, 6580],
    echassier: [700, 2230, 3190, 4240, 4640, 4920, 5500, 6660],
    artificier: [740, 1280, 2160, 3020, 4190, 4790, 5180, 5620, 6460],
    diablotin: [
      [850, BAS],
      1360,
      [2180, BAS],
      [2800, HAUT],
      3050,
      4020,
      [4310, BAS],
      4840,
      [5330, BAS],
      [6250, HAUT],
      6500,
    ],
    choufleur: [
      [960, VOL],
      [1140, VOL],
      [2530, VOL],
      [2750, VOL],
      [4120, VOL],
      [4540, VOL],
      [5340, VOL],
      [5900, VOL],
      [6160, VOL],
    ],
    esprit: [[1250, CIME], [2580, CIME], [4530, HAUT], 5020, [5770, CIME], [6010, CIME]],
  }),
  arenes: [
    {
      x: 1470,
      vagues: [
        vague(
          ['artificier', 'droite', 10],
          ['diablotin', 'gauche', 40],
          ['autotampon', 'droite', 110],
        ),
        vague(
          ['echassier', 'ciel', 5, 0.3],
          ['echassier', 'ciel', 30, 0.7],
          ['esprit', 'droite', 100],
        ),
      ],
    },
    {
      x: 3340,
      vagues: [
        vague(
          ['autotampon', 'gauche', 10],
          ['autotampon', 'droite', 40],
          ['choufleur', 'droite', 110],
        ),
        vague(
          ['diablotin', 'droite', 10],
          ['artificier', 'gauche', 50],
          ['echassier', 'droite', 130],
        ),
      ],
    },
    {
      x: 6940,
      vagues: [
        vague(['esprit', 'gauche', 10], ['autotampon', 'droite', 40], ['choufleur', 'droite', 110]),
        vague(
          ['artificier', 'gauche', 10],
          ['artificier', 'droite', 50],
          ['diablotin', 'droite', 130],
        ),
        vague(
          ['autotampon', 'droite', 10],
          ['echassier', 'gauche', 50],
          ['diablotin', 'ciel', 120, 0.6],
        ),
      ],
    },
    antre(7880, 'loyal'),
  ],
  reprises: [60, 1550, 3420, 3870, 6800, 7560],
};
