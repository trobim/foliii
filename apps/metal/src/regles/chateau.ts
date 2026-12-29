import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';
import { SOL } from './reglages';

/** Une barque, ou une planche au-dessus du vide : elle va et vient, et porte le héros. */
const barque = (de: number, a: number, periode: number) => ({ de, a, periode, h: 24, l: 100 });
const planche = (de: number, a: number, periode: number) => ({ de, a, periode, h: 40, l: 100 });
/** Là-haut, pour les échalotes-souris. */
const VOL = SOL - 130;
const rythme = (...b: [x: number, decalage: number][]): { x: number; decalage: number }[] =>
  b.map(([x, decalage]) => ({ x, decalage }));

/** Monde 7, niveau 1 : le pont-levis. Les douves, les premières carottes en armure, et une herse. */
export const PONTLEVIS: Niveau = {
  id: 'pontlevis',
  medaille: 38,
  longueur: 7900,
  trou: 'mer',
  plateformes: etages({
    bas: [740, 2060, 2900, 4100, 5140],
    haut: [940, 2280, 2700, 4320, 4940],
    cime: [1130, 4520],
  }),
  wagons: [barque(2370, 2590, 280), barque(4430, 4720, 320)],
  presses: rythme([1270, 0], [3080, 60], [5320, 20]),
  boue: trous([880, 150], [2345, 360], [4400, 440], [5160, 110]),
  obstacles: depots({
    sacs: [630, 1980, 3010, 4040, 5440],
    carotte: [520, 1900, 3960, 5560, 6840],
    mais: [1350, 3170, 5640, 6910],
  }),
  apparitions: troupe({
    chevalier: [640, 1200, 2040, 2820, 3120, 4200, 4980, 5400, 5600],
    arbaletrier: [
      760,
      [820, BAS],
      2160,
      [2350, HAUT],
      [2970, BAS],
      4080,
      [4390, HAUT],
      5060,
      [5210, BAS],
    ],
    chauve: [
      [980, VOL],
      [1180, VOL],
      [2440, VOL],
      [2640, VOL],
      [4480, VOL],
      [4760, VOL],
      [5300, VOL],
    ],
    patate: [600, 1300, 2000, 2760, 3060, 4020, 4900, 5520],
    pois: [
      [1010, HAUT],
      [2770, HAUT],
      [5010, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1410,
      vagues: [
        vague(['chevalier', 'droite', 10], ['patate', 'gauche', 60], ['chauve', 'droite', 120]),
        vague(
          ['arbaletrier', 'droite', 10],
          ['chevalier', 'gauche', 70],
          ['patate', 'droite', 140],
        ),
      ],
    },
    {
      x: 3240,
      vagues: [
        vague(['chauve', 'droite', 10], ['chauve', 'gauche', 60], ['chevalier', 'droite', 120]),
        vague(
          ['arbaletrier', 'gauche', 10],
          ['chevalier', 'droite', 60],
          ['patate', 'ciel', 120, 0.6],
        ),
      ],
    },
    {
      x: 5760,
      vagues: [
        vague(['chevalier', 'gauche', 10], ['chevalier', 'droite', 60], ['chauve', 'droite', 130]),
        vague(['arbaletrier', 'droite', 10], ['patate', 'gauche', 50], ['chauve', 'gauche', 110]),
        vague(
          ['chevalier', 'droite', 10],
          ['arbaletrier', 'gauche', 70],
          ['chevalier', 'droite', 140],
        ),
      ],
    },
    antre(7020, 'panais'),
  ],
  reprises: [60, 1490, 3320, 3860, 5690, 6760],
};

/** Niveau 2 : la forêt des ronces. Des champignons nous lancent, et des vrais sorciers nous visent. */
export const FORET: Niveau = {
  id: 'foret',
  medaille: 38,
  longueur: 8000,
  plateformes: etages({
    bas: [780, 2120, 2960, 4160, 5200],
    haut: [990, 2330, 2740, 4380, 5000],
    cime: [1180, 2540, 4600],
  }),
  ressorts: [900, 2230, 3090, 4290, 5330],
  boue: trous([1040, 120], [2470, 150], [4460, 240], [5420, 90]),
  obstacles: depots({
    sacs: [660, 2030, 2880, 4100, 5110, 5600],
    carotte: [540, 1930, 3940, 5680, 6940],
    mais: [1380, 3190, 5750, 7010],
  }),
  apparitions: troupe({
    apprenti: [
      700,
      1240,
      [850, BAS],
      2080,
      2860,
      [2810, HAUT],
      4060,
      [4450, HAUT],
      5060,
      [5270, BAS],
      5560,
    ],
    chauve: [
      [760, VOL],
      [1100, VOL],
      [2300, VOL],
      [2600, VOL],
      [3040, VOL],
      [4340, VOL],
      [4720, VOL],
      [5180, VOL],
      [5500, VOL],
    ],
    mimic: [1320, 2180, 3140, 4220, 5380],
    arbaletrier: [
      [1250, CIME],
      [2610, CIME],
      [4670, CIME],
    ],
    chevalier: [620, 1960, 2700, 3000, 4000, 4900, 5640],
    patate: [600, 1000, 2040, 2660, 4020, 4840, 5320],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['apprenti', 'droite', 10], ['chauve', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['mimic', 'droite', 10], ['apprenti', 'gauche', 60], ['chauve', 'droite', 130]),
      ],
    },
    {
      x: 3250,
      vagues: [
        vague(['apprenti', 'gauche', 10], ['apprenti', 'droite', 50], ['chauve', 'droite', 120]),
        vague(['chevalier', 'droite', 10], ['mimic', 'gauche', 60], ['patate', 'ciel', 130, 0.5]),
      ],
    },
    {
      x: 5860,
      vagues: [
        vague(['chauve', 'gauche', 10], ['chauve', 'droite', 40], ['apprenti', 'droite', 100]),
        vague(['mimic', 'droite', 10], ['mimic', 'gauche', 60], ['arbaletrier', 'droite', 130]),
        vague(
          ['chevalier', 'gauche', 10],
          ['apprenti', 'droite', 50],
          ['chevalier', 'droite', 130],
        ),
      ],
    },
    antre(7120, 'archer'),
  ],
  reprises: [60, 1520, 3330, 3840, 5790, 6860],
};

/** Niveau 3 : les cuisines. Des cuves de soupe, des fourneaux qui crachent, et trop de coffres. */
export const CUISINES: Niveau = {
  id: 'cuisines',
  medaille: 38,
  longueur: 8100,
  lave: 'soupe',
  plateformes: etages({
    bas: [760, 2080, 2920, 4120, 5180],
    haut: [960, 2300, 2720, 4340, 4960],
    cime: [1150, 2500, 4640],
  }),
  wagons: [barque(2370, 2600, 280), barque(4440, 4760, 330)],
  flammes: rythme([1240, 0], [2040, 60], [3080, 20], [4060, 0], [5060, 90], [5480, 40]),
  presses: rythme([2840, 0], [5600, 60]),
  boue: trous([900, 150], [2345, 380], [4410, 480], [5300, 110]),
  obstacles: depots({
    sacs: [640, 1970, 3010, 5540],
    carotte: [530, 1890, 3950, 5690, 7040],
    mais: [1370, 3200, 5760, 7110],
  }),
  apparitions: troupe({
    mimic: [700, 1200, 2160, 2780, 3140, 4200, 5000, 5440, 5660],
    apprenti: [
      620,
      [830, BAS],
      2000,
      [2370, HAUT],
      2960,
      4020,
      [4410, HAUT],
      5120,
      [5250, BAS],
      5380,
    ],
    chevalier: [800, 1310, 2120, 2880, 4100, 4940, 5580],
    chauve: [
      [980, VOL],
      [1160, VOL],
      [2420, VOL],
      [2660, VOL],
      [4480, VOL],
      [4800, VOL],
      [5340, VOL],
    ],
    arbaletrier: [
      [1220, CIME],
      [2570, CIME],
      [2990, BAS],
      [4710, CIME],
    ],
    pois: [
      [1030, HAUT],
      [2790, HAUT],
      [5030, HAUT],
    ],
    patate: [580, 1280, 1940, 3060, 4000, 4900, 5510],
  }),
  arenes: [
    {
      x: 1430,
      vagues: [
        vague(['mimic', 'droite', 10], ['patate', 'gauche', 50], ['apprenti', 'droite', 120]),
        vague(['chevalier', 'droite', 10], ['mimic', 'gauche', 60], ['chauve', 'droite', 130]),
      ],
    },
    {
      x: 3260,
      vagues: [
        vague(['mimic', 'gauche', 10], ['mimic', 'droite', 40], ['patate', 'droite', 120]),
        vague(['apprenti', 'droite', 10], ['chevalier', 'gauche', 60], ['chauve', 'droite', 130]),
      ],
    },
    {
      x: 5880,
      vagues: [
        vague(['apprenti', 'gauche', 10], ['arbaletrier', 'droite', 40], ['mimic', 'droite', 120]),
        vague(['mimic', 'ciel', 5, 0.3], ['mimic', 'ciel', 30, 0.7], ['chevalier', 'droite', 110]),
        vague(['chauve', 'gauche', 10], ['chauve', 'droite', 40], ['chevalier', 'gauche', 110]),
      ],
    },
    antre(7220, 'cuistot'),
  ],
  reprises: [60, 1510, 3340, 3850, 5810, 6950],
};

/** Niveau 4 : les cachots. Il fait noir, des boules de fer se balancent, et la pierre a des yeux. */
export const CACHOTS: Niveau = {
  id: 'cachots',
  medaille: 38,
  longueur: 8200,
  trou: 'ciel',
  plateformes: etages({
    bas: [760, 2100, 2940, 4140, 5220],
    haut: [970, 2320, 2740, 4360, 5010],
    cime: [1160, 2530, 4560, 4800],
  }),
  wagons: [planche(2380, 2600, 280), planche(4460, 4830, 340)],
  balanciers: rythme([1260, 0], [2060, 60], [3140, 0], [4060, 90], [5160, 30], [5540, 0]),
  presses: rythme([830, 0], [2880, 50], [5420, 0]),
  boue: trous([1000, 130], [2350, 390], [4430, 540], [5300, 90]),
  obstacles: depots({
    sacs: [640, 1970, 3040, 5640],
    carotte: [530, 1890, 3950, 5730, 7120],
    mais: [1380, 3230, 5800, 7190],
  }),
  apparitions: troupe({
    gargouille: [720, 1200, 2160, 2820, 3100, 4100, 4240, 5100, 5480, 5600],
    chauve: [
      [900, VOL],
      [1100, VOL],
      [2420, VOL],
      [2640, VOL],
      [3000, VOL],
      [4520, VOL],
      [4720, VOL],
      [5380, VOL],
    ],
    arbaletrier: [
      620,
      [840, BAS],
      [1230, CIME],
      [2600, CIME],
      [3010, BAS],
      [4630, CIME],
      [4870, CIME],
      5060,
      [5290, BAS],
    ],
    mimic: [1320, 2020, 2960, 4020, 5520],
    chevalier: [600, 1240, 2240, 3060, 4180, 5000, 5700],
    pois: [
      [1040, HAUT],
      [2390, HAUT],
      [4430, HAUT],
      [5080, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['gargouille', 'droite', 10], ['chauve', 'gauche', 60], ['patate', 'droite', 120]),
        vague(['mimic', 'droite', 10], ['arbaletrier', 'gauche', 60], ['chauve', 'droite', 130]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(['gargouille', 'gauche', 10], ['gargouille', 'droite', 70]),
        vague(['chevalier', 'droite', 10], ['chauve', 'gauche', 50], ['mimic', 'ciel', 120, 0.4]),
      ],
    },
    {
      x: 6020,
      vagues: [
        vague(['chauve', 'gauche', 10], ['chauve', 'droite', 40], ['gargouille', 'droite', 110]),
        vague(['chevalier', 'gauche', 10], ['arbaletrier', 'droite', 40], ['mimic', 'droite', 130]),
        vague(['gargouille', 'droite', 10], ['mimic', 'gauche', 50], ['chevalier', 'droite', 130]),
      ],
    },
    antre(7300, 'geolier'),
  ],
  reprises: [60, 1530, 3380, 3850, 5930, 7030],
};

/** Niveau 5 : la tour des sortilèges. Les champignons nous envoient en l'air, la magie nous attend. */
export const SORTILEGES: Niveau = {
  id: 'sortileges',
  medaille: 38,
  longueur: 8200,
  trou: 'ciel',
  plateformes: etages({
    bas: [780, 2100, 2960, 4140, 5240],
    haut: [980, 2320, 2760, 4360, 5040],
    cime: [1170, 2540, 4580, 4820],
  }),
  ressorts: [890, 2230, 3100, 4270, 5190],
  wagons: [planche(2400, 2620, 270), planche(4480, 4850, 330)],
  flammes: rythme([1300, 0], [2040, 60], [2900, 20], [4060, 0], [5460, 60]),
  boue: trous([1020, 150], [2370, 390], [4450, 540], [5340, 100]),
  obstacles: depots({
    sacs: [660, 1960, 3040, 5600],
    carotte: [540, 1890, 3950, 5700, 7100],
    mais: [1400, 3240, 5780, 7170],
  }),
  apparitions: troupe({
    apprenti: [
      620,
      1240,
      [850, BAS],
      2060,
      [2390, HAUT],
      2860,
      [3030, BAS],
      4020,
      4220,
      [4430, HAUT],
      5100,
      [5310, BAS],
      5560,
    ],
    gargouille: [740, 1340, 2180, 3160, 4100, 5000, 5520],
    chauve: [
      [960, VOL],
      [1140, VOL],
      [2440, VOL],
      [2680, VOL],
      [3000, VOL],
      [4520, VOL],
      [4760, VOL],
      [5180, VOL],
      [5420, VOL],
    ],
    mimic: [1200, 2000, 2920, 4180, 5140, 5660],
    pois: [
      [1240, CIME],
      [2610, CIME],
      [4650, CIME],
      [4890, CIME],
    ],
    patate: [600, 1300, 2120, 2840, 3080, 4000, 5060, 5500],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['apprenti', 'droite', 10], ['apprenti', 'gauche', 50], ['chauve', 'droite', 120]),
        vague(['gargouille', 'droite', 10], ['mimic', 'gauche', 50], ['apprenti', 'droite', 130]),
      ],
    },
    {
      x: 3310,
      vagues: [
        vague(['chauve', 'gauche', 10], ['chauve', 'droite', 40], ['mimic', 'droite', 110]),
        vague(
          ['apprenti', 'gauche', 10],
          ['gargouille', 'droite', 50],
          ['patate', 'ciel', 120, 0.5],
        ),
      ],
    },
    {
      x: 6000,
      vagues: [
        vague(['gargouille', 'gauche', 10], ['apprenti', 'droite', 40], ['chauve', 'droite', 120]),
        vague(['mimic', 'ciel', 5, 0.25], ['mimic', 'ciel', 30, 0.75], ['apprenti', 'droite', 90]),
        vague(
          ['apprenti', 'droite', 10],
          ['apprenti', 'gauche', 40],
          ['gargouille', 'droite', 110],
        ),
      ],
    },
    antre(7280, 'sorciere'),
  ],
  reprises: [60, 1540, 3400, 3860, 5920, 7010],
};

/** Niveau 6 : les remparts. Un petit dragon bleu nous emmène par-dessus les créneaux. */
export const REMPARTS: Niveau = {
  id: 'remparts',
  medaille: 38,
  longueur: 10300,
  trou: 'mer',
  pluie: 'petit-chou',
  monture: { de: 2300, a: 7400, engin: 'dragon' },
  plateformes: etages({
    bas: [780, 1820, 3280, 4700, 6040],
    haut: [980, 3460, 4880, 6220],
  }),
  meteores: [
    { x: 660, l: 460 },
    { x: 7560, l: 520 },
  ],
  boue: trous(
    [900, 120],
    [2760, 100],
    [3360, 220],
    [4060, 110],
    [4440, 110],
    [4780, 220],
    [5460, 110],
    [5760, 110],
    [6120, 220],
    [6800, 110],
  ),
  obstacles: depots({
    sacs: [660, 1980, 2960, 3860, 4280, 5240, 5920, 6560, 7020],
    carotte: [530, 2150, 5040, 7560, 9250],
    mais: [1250, 2090, 3720, 7640, 9320],
  }),
  apparitions: troupe({
    chevalier: [620, 1160, 1760, 2040, 2640, 3160, 3980, 4600, 5180, 5660, 6400, 7080],
    arbaletrier: [
      720,
      [850, BAS],
      1900,
      2880,
      [3350, BAS],
      [3530, HAUT],
      4180,
      [4950, HAUT],
      5380,
      [6290, HAUT],
      6700,
      7180,
      7620,
    ],
    chauve: [
      [1100, VOL],
      [1880, VOL],
      [2720, VOL],
      [3100, VOL],
      [3720, VOL],
      [4340, VOL],
      [4900, VOL],
      [5340, VOL],
      [6000, VOL],
      [6340, VOL],
      [6660, VOL],
      [7160, VOL],
    ],
    gargouille: [1200, 2020, 3040, 4240, 5560, 6480, 7000, 7860],
    patate: [600, 1700, 2700, 3920, 5120, 6620, 7700],
  }),
  arenes: [
    {
      x: 1310,
      vagues: [
        vague(
          ['chevalier', 'droite', 10],
          ['chauve', 'gauche', 50],
          ['arbaletrier', 'droite', 120],
        ),
        vague(['gargouille', 'droite', 10], ['chevalier', 'gauche', 60], ['patate', 'droite', 130]),
      ],
    },
    {
      x: 8280,
      vagues: [
        vague(
          ['arbaletrier', 'droite', 10],
          ['arbaletrier', 'gauche', 50],
          ['chauve', 'droite', 110],
        ),
        vague(['gargouille', 'gauche', 10], ['chevalier', 'droite', 60], ['chauve', 'gauche', 130]),
        vague(
          ['chevalier', 'ciel', 5, 0.3],
          ['chevalier', 'ciel', 40, 0.7],
          ['mimic', 'droite', 110],
        ),
      ],
    },
    antre(9420, 'catapulte'),
  ],
  reprises: [60, 1390, 2200, 7460, 8120, 9190],
};

/** Niveau 7 : la grande salle. Le festin est servi, les armures bougent, et le Roi s'ennuie. */
export const BANQUET: Niveau = {
  id: 'banquet',
  medaille: 40,
  longueur: 8400,
  plateformes: etages({
    bas: [760, 2100, 2940, 4120, 5240],
    haut: [970, 2320, 2740, 4340, 5030],
    cime: [1160, 2530, 4560, 4800],
  }),
  presses: rythme([1290, 0], [2060, 50], [3120, 0], [4070, 60], [5480, 20], [5640, 110]),
  balanciers: rythme([850, 0], [2640, 40], [4680, 0], [5160, 80]),
  flammes: rythme([2900, 0], [4980, 50], [5560, 0]),
  boue: trous([1040, 110], [2440, 120], [4440, 160], [5340, 90]),
  obstacles: depots({
    sacs: [650, 1970, 3030, 4260, 5420],
    carotte: [530, 1890, 3940, 5740, 7280],
    mais: [1390, 3240, 5820, 7350],
  }),
  apparitions: troupe({
    chevalier: [620, 1200, 2020, 2240, 2840, 3080, 4040, 4200, 4900, 5200, 5600],
    mimic: [740, 1340, 2180, 2980, 4140, 5100, 5500, 5700],
    apprenti: [
      [830, BAS],
      1240,
      2140,
      [2390, HAUT],
      [3010, BAS],
      4100,
      [4410, HAUT],
      5060,
      [5310, BAS],
    ],
    arbaletrier: [700, [1230, CIME], [2600, CIME], 2880, [4630, CIME], [4870, CIME], 5380],
    gargouille: [900, 1320, 2560, 3140, 4640, 5260, 5660],
    chauve: [
      [980, VOL],
      [2420, VOL],
      [2700, VOL],
      [4500, VOL],
      [4760, VOL],
      [5440, VOL],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['chevalier', 'droite', 10], ['mimic', 'gauche', 40], ['apprenti', 'droite', 110]),
        vague(['gargouille', 'droite', 10], ['chevalier', 'gauche', 60], ['chauve', 'droite', 130]),
      ],
    },
    {
      x: 3320,
      vagues: [
        vague(
          ['arbaletrier', 'gauche', 10],
          ['arbaletrier', 'droite', 40],
          ['mimic', 'droite', 110],
        ),
        vague(
          ['mimic', 'ciel', 5, 0.25],
          ['mimic', 'ciel', 30, 0.75],
          ['chevalier', 'droite', 100],
        ),
      ],
    },
    {
      x: 6180,
      vagues: [
        vague(
          ['chevalier', 'gauche', 10],
          ['chevalier', 'droite', 50],
          ['apprenti', 'droite', 130],
        ),
        vague(
          ['gargouille', 'gauche', 10],
          ['chauve', 'droite', 40],
          ['arbaletrier', 'droite', 110],
        ),
        vague(['mimic', 'droite', 10], ['mimic', 'gauche', 40], ['gargouille', 'droite', 110]),
      ],
    },
    antre(7470, 'romanesco'),
  ],
  reprises: [60, 1540, 3400, 3850, 5990, 7180],
};

/** Niveau 8 : le donjon. Tout en haut, quelqu'un a le hoquet, et il crache du feu. */
export const DONJON: Niveau = {
  id: 'donjon',
  medaille: 42,
  longueur: 8800,
  trou: 'ciel',
  pluie: 'petit-chou',
  plateformes: etages({
    bas: [780, 2100, 2940, 4140, 5280, 6300],
    haut: [990, 2320, 2740, 4360, 5070, 6080],
    cime: [1180, 2540, 4600, 4840],
  }),
  ressorts: [890, 2230, 4270, 5190],
  wagons: [planche(2390, 2600, 270), planche(4470, 4860, 330)],
  meteores: [
    { x: 3000, l: 240 },
    { x: 5440, l: 360 },
    { x: 6420, l: 420 },
  ],
  presses: rythme([1320, 0], [5120, 40], [5980, 0]),
  balanciers: rythme([3180, 0], [4060, 40], [5580, 0], [5780, 90], [6580, 40]),
  flammes: rythme([2050, 0], [2900, 60], [6700, 20]),
  boue: trous([1020, 160], [2360, 380], [4430, 560], [5390, 100], [6170, 120]),
  obstacles: depots({
    sacs: [660, 1980, 3070, 5530, 6630],
    carotte: [540, 1900, 3960, 5660, 6860, 7640],
    mais: [1420, 3270, 5710, 6900, 7700],
  }),
  apparitions: troupe({
    chevalier: [600, 1220, 2080, 2840, 3110, 4100, 5140, 5610, 6400, 6730],
    gargouille: [740, 1280, 2170, 3030, 4220, 5060, 5500, 5890, 6490],
    chauve: [
      [960, VOL],
      [1140, VOL],
      [2440, VOL],
      [2660, VOL],
      [4520, VOL],
      [4780, VOL],
      [5340, VOL],
      [6140, VOL],
      [6560, VOL],
    ],
    apprenti: [
      [850, BAS],
      1360,
      2140,
      [2390, HAUT],
      [3010, BAS],
      4180,
      [4430, HAUT],
      [5350, BAS],
      5840,
      [6370, BAS],
      6660,
    ],
    mimic: [700, 2000, 2960, 4020, 5180, 5760, 6040, 6440],
    arbaletrier: [[1250, CIME], [2610, CIME], [4670, CIME], [4910, CIME], 5660, [6150, HAUT]],
    patate: [580, 1300, 2020, 3140, 4000, 5460, 6340],
  }),
  arenes: [
    {
      x: 1470,
      vagues: [
        vague(
          ['gargouille', 'droite', 10],
          ['apprenti', 'gauche', 40],
          ['chevalier', 'droite', 110],
        ),
        vague(
          ['mimic', 'ciel', 5, 0.3],
          ['mimic', 'ciel', 30, 0.7],
          ['arbaletrier', 'droite', 100],
        ),
      ],
    },
    {
      x: 3340,
      vagues: [
        vague(['chevalier', 'gauche', 10], ['chevalier', 'droite', 40], ['chauve', 'droite', 110]),
        vague(['apprenti', 'droite', 10], ['gargouille', 'gauche', 50], ['mimic', 'droite', 130]),
      ],
    },
    {
      x: 6940,
      vagues: [
        vague(
          ['arbaletrier', 'gauche', 10],
          ['chevalier', 'droite', 40],
          ['chauve', 'droite', 110],
        ),
        vague(
          ['gargouille', 'gauche', 10],
          ['gargouille', 'droite', 50],
          ['apprenti', 'droite', 130],
        ),
        vague(['chevalier', 'droite', 10], ['mimic', 'gauche', 50], ['apprenti', 'ciel', 120, 0.6]),
      ],
    },
    antre(7880, 'dragon'),
  ],
  reprises: [60, 1550, 3420, 3870, 6800, 7560],
};
