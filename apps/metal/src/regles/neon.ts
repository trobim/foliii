import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';
import { SOL } from './reglages';

/** Un fourgon volant : il va et vient, et porte le héros. */
const fourgon = (de: number, a: number, periode: number, h = 40) => ({ de, a, periode, h, l: 74 });
/** Au-dessus des toits, pour les hélicos. */
const VOL = SOL - 150;
const eclairs = (...b: [x: number, decalage: number][]): NonNullable<Niveau['barrieres']> =>
  b.map(([x, decalage]) => ({ x, decalage }));

/** Monde 5, niveau 1 : la ruelle des néons, sous la pluie. Les asperges ninjas y attendent. */
export const RUELLE: Niveau = {
  id: 'ruelle',
  medaille: 34,
  longueur: 7700,
  plateformes: etages({
    bas: [780, 2140, 2860, 4100, 4980],
    haut: [980, 2360, 2660, 4320, 4760],
    cime: [1170, 4540],
  }),
  souffles: [900, 4240, 5160],
  boue: trous([1040, 120], [2520, 130], [4420, 230]),
  obstacles: depots({
    sacs: [660, 2040, 3040, 5080],
    carotte: [540, 1930, 3900, 5480, 6650],
    mais: [1330, 3130, 5640, 6720],
  }),
  apparitions: troupe({
    ninja: [640, 860, 1250, 2090, 2740, 3000, 4060, 4860, 5240, 5380],
    robodis: [740, 1290, 2220, 3090, 4180, 5020],
    patate: [600, 2010, 2580, 3980, 5300],
    viseur: [
      [850, BAS],
      [1240, CIME],
      [2730, HAUT],
      [4610, CIME],
    ],
    skateur: [1200, 2920, 4940],
    pois: [
      [2430, HAUT],
      [4390, HAUT],
      [5050, BAS],
    ],
  }),
  arenes: [
    {
      x: 1400,
      vagues: [
        vague(['ninja', 'droite', 10], ['patate', 'gauche', 60], ['ninja', 'droite', 120]),
        vague(['robodis', 'droite', 10], ['ninja', 'gauche', 70], ['patate', 'droite', 110]),
      ],
    },
    {
      x: 3180,
      vagues: [
        vague(['skateur', 'droite', 10], ['ninja', 'gauche', 80]),
        vague(['ninja', 'droite', 10], ['ninja', 'gauche', 50], ['robodis', 'ciel', 110, 0.6]),
      ],
    },
    {
      x: 5700,
      vagues: [
        vague(['ninja', 'droite', 10], ['robodis', 'gauche', 60], ['ninja', 'droite', 120]),
        vague(['emeutier', 'droite', 10], ['patate', 'gauche', 90], ['patate', 'droite', 130]),
        vague(['ninja', 'ciel', 5, 0.25], ['ninja', 'ciel', 30, 0.75], ['skateur', 'droite', 120]),
      ],
    },
    antre(6820, 'sensei'),
  ],
  reprises: [60, 1480, 3260, 3800, 5580, 6590],
};

/** Niveau 2 : les toits. Entre deux immeubles, un filet de lumière nous renvoie ; ça vole partout. */
export const TOITS: Niveau = {
  id: 'toits',
  medaille: 34,
  longueur: 7900,
  trou: 'espace',
  plateformes: etages({
    bas: [760, 2120, 2920, 4120, 5160],
    haut: [960, 2320, 2720, 4340, 4960],
    cime: [1140, 2520, 4660],
  }),
  souffles: [880, 2240, 4260, 5080],
  wagons: [fourgon(2420, 2640, 280), fourgon(4480, 4800, 320)],
  boue: trous([900, 200], [2345, 360], [4400, 500], [5260, 130]),
  obstacles: depots({
    sacs: [650, 2030, 3100, 5140],
    carotte: [530, 1940, 4000, 5600, 6850],
    mais: [1360, 3180, 5670, 6920],
  }),
  apparitions: troupe({
    helico: [
      [700, VOL],
      [1080, VOL],
      [2300, VOL],
      [2620, VOL],
      [3040, VOL],
      [4240, VOL],
      [4700, VOL],
      [5200, VOL],
      [5460, VOL],
    ],
    viseur: [
      [830, BAS],
      [1210, CIME],
      [2590, CIME],
      [2990, BAS],
      [4730, CIME],
      [5230, BAS],
    ],
    ninja: [600, 1260, 2080, 2800, 3140, 4080, 4990, 5420],
    robodis: [1310, 2160, 3060, 4180, 5530],
    pois: [
      [1030, HAUT],
      [2390, HAUT],
      [4410, HAUT],
      [5030, HAUT],
    ],
    patate: [720, 2000, 5100],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['helico', 'droite', 10], ['ninja', 'gauche', 70]),
        vague(['robodis', 'droite', 10], ['helico', 'gauche', 60], ['patate', 'droite', 120]),
      ],
    },
    {
      x: 3240,
      vagues: [
        vague(['ninja', 'droite', 10], ['helico', 'gauche', 60], ['helico', 'droite', 130]),
        vague(['viseur', 'droite', 10], ['patate', 'gauche', 60], ['ninja', 'droite', 130]),
      ],
    },
    {
      x: 5860,
      vagues: [
        vague(['helico', 'gauche', 10], ['helico', 'droite', 60]),
        vague(['emeutier', 'droite', 10], ['helico', 'gauche', 90]),
        vague(['ninja', 'droite', 10], ['robodis', 'gauche', 60], ['helico', 'droite', 130]),
      ],
    },
    antre(7020, 'helichou'),
  ],
  reprises: [60, 1500, 3320, 3890, 5740, 6790],
};

/** Niveau 3 : le marché de nuit. Des lanternes, des soupes, et des skateurs qui ne freinent pas. */
export const MARCHE: Niveau = {
  id: 'marche',
  medaille: 38,
  longueur: 8000,
  plateformes: etages({
    bas: [740, 1120, 2100, 2880, 4140, 5120],
    haut: [930, 2320, 2660, 4360, 4900],
    cime: [2480, 4600],
  }),
  souffles: [2240, 4280],
  boue: trous([1010, 100], [2420, 200], [4500, 240], [5230, 110]),
  obstacles: depots({
    sacs: [640, 1960, 3060, 5080, 5400],
    carotte: [520, 1890, 3960, 5620, 6940],
    mais: [1340, 3150, 5690, 7010],
  }),
  apparitions: troupe({
    skateur: [620, 900, 1290, 2060, 2780, 3020, 4080, 4840, 5180, 5480],
    emeutier: [1220, 2620, 3110, 4980, 5560],
    tomate: [700, 1240, 2180, 2980, 4200, 5020, 5340],
    oignon: [
      [810, BAS],
      [2390, HAUT],
      [2950, BAS],
      [4970, HAUT],
    ],
    viseur: [
      [1190, BAS],
      [2550, CIME],
      [4670, CIME],
    ],
    ninja: [1000, 2140, 4040, 4760],
    pois: [
      [1000, HAUT],
      [2730, HAUT],
      [4430, HAUT],
    ],
    patate: [580, 2000, 2700, 4120, 5300],
  }),
  arenes: [
    {
      x: 1410,
      vagues: [
        vague(['skateur', 'droite', 10], ['tomate', 'gauche', 70], ['skateur', 'droite', 130]),
        vague(['emeutier', 'droite', 10], ['skateur', 'gauche', 90]),
      ],
    },
    {
      x: 3220,
      vagues: [
        vague(['oignon', 'droite', 10], ['skateur', 'gauche', 60], ['tomate', 'droite', 120]),
        vague(['emeutier', 'gauche', 10], ['ninja', 'droite', 80], ['patate', 'droite', 120]),
      ],
    },
    {
      x: 5960,
      vagues: [
        vague(['skateur', 'gauche', 10], ['skateur', 'droite', 60]),
        vague(['tomate', 'ciel', 5, 0.3], ['tomate', 'ciel', 25, 0.7], ['ninja', 'droite', 80]),
        vague(
          ['emeutier', 'droite', 10],
          ['emeutier', 'gauche', 100],
          ['patate', 'ciel', 170, 0.5],
        ),
      ],
    },
    antre(7120, 'sumo'),
  ],
  reprises: [60, 1490, 3300, 3840, 5840, 6880],
};

/** Niveau 4 : le métro, dans le noir. Le courant passe et repasse sur la voie. */
export const METRO: Niveau = {
  id: 'metro',
  medaille: 38,
  longueur: 8200,
  plateformes: etages({
    bas: [760, 2100, 2900, 4120, 5180],
    haut: [960, 2320, 2700, 4340, 4960],
    cime: [1150, 2520, 4660],
  }),
  souffles: [880, 2240, 4260],
  barrieres: eclairs(
    [1240, 0],
    [2060, 90],
    [2620, 30],
    [3080, 0],
    [3150, 100],
    [4070, 40],
    [4560, 0],
    [4860, 90],
    [5400, 20],
    [5480, 120],
  ),
  boue: trous([1040, 130], [2440, 140], [4440, 90], [5290, 90]),
  obstacles: depots({
    sacs: [650, 2020, 3040, 5560],
    carotte: [530, 1930, 3960, 5680, 7090],
    mais: [1360, 3230, 5750, 7160],
  }),
  apparitions: troupe({
    robodis: [690, 1190, 2160, 2780, 3200, 4200, 5060, 5340],
    emeutier: [840, 2240, 2980, 4960, 5620],
    pois: [
      [830, BAS],
      [1030, HAUT],
      [2390, HAUT],
      [2970, BAS],
      [4410, HAUT],
      [5250, BAS],
    ],
    viseur: [
      [1220, CIME],
      [2590, CIME],
      [4730, CIME],
    ],
    skateur: [600, 2000, 2680, 4020, 5440],
    ninja: [1300, 2860, 4640, 5120],
    patate: [740, 1980, 2840, 4240, 4800, 5520],
  }),
  arenes: [
    {
      x: 1430,
      vagues: [
        vague(['robodis', 'droite', 10], ['robodis', 'gauche', 70]),
        vague(['emeutier', 'droite', 10], ['patate', 'gauche', 60], ['patate', 'ciel', 100, 0.6]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(['skateur', 'gauche', 10], ['robodis', 'droite', 50], ['ninja', 'droite', 130]),
        vague(['emeutier', 'gauche', 10], ['emeutier', 'droite', 80]),
      ],
    },
    {
      x: 6100,
      vagues: [
        vague(['robodis', 'droite', 10], ['robodis', 'gauche', 60], ['skateur', 'droite', 130]),
        vague(['ninja', 'ciel', 5, 0.3], ['ninja', 'ciel', 30, 0.7], ['emeutier', 'droite', 90]),
        vague(['navet', 'droite', 10], ['robodis', 'gauche', 90]),
      ],
    },
    antre(7270, 'metro'),
  ],
  reprises: [60, 1510, 3380, 3860, 5900, 7030],
};

/** Niveau 5 : l'autoroute suspendue. On enfourche la moto, et on ne freine plus. */
export const AUTOROUTE: Niveau = {
  id: 'autoroute',
  medaille: 38,
  longueur: 10200,
  trou: 'espace',
  monture: { de: 2300, a: 7300, engin: 'moto' },
  plateformes: etages({
    bas: [780, 1800, 3320, 4660, 5960],
    haut: [980, 3500, 4840, 6140],
  }),
  boue: trous(
    [900, 120],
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
    mais: [1260, 2090, 3740, 7560, 9220],
  }),
  apparitions: troupe({
    skateur: [
      600, 1160, 1760, 2640, 2900, 3160, 3720, 3980, 4320, 4580, 5080, 5340, 5620, 5940, 6360, 6620,
      6860, 7080,
    ],
    robodis: [720, 2040, 2720, 3240, 4200, 5160, 5820, 6440, 7000],
    helico: [
      [1880, VOL],
      [3100, VOL],
      [4520, VOL],
      [5400, VOL],
      [6260, VOL],
    ],
    pois: [
      [850, BAS],
      [3390, BAS],
      [3570, HAUT],
      [4910, HAUT],
      [6210, HAUT],
    ],
    emeutier: [1220, 7470],
  }),
  arenes: [
    {
      x: 1320,
      vagues: [
        vague(['skateur', 'droite', 10], ['robodis', 'gauche', 70]),
        vague(['emeutier', 'droite', 10], ['skateur', 'gauche', 70], ['skateur', 'droite', 140]),
      ],
    },
    {
      x: 8200,
      vagues: [
        vague(['skateur', 'droite', 10], ['skateur', 'gauche', 50], ['robodis', 'droite', 100]),
        vague(['emeutier', 'gauche', 10], ['helico', 'droite', 60]),
        vague(['navet', 'droite', 10], ['skateur', 'gauche', 80], ['helico', 'droite', 160]),
      ],
    },
    antre(9320, 'dragster'),
  ],
  reprises: [60, 1400, 2200, 7360, 8040, 9090],
};

/** Niveau 6 : l'usine de robots. Les tapis nous emportent, les presses tapent en rythme. */
export const ATELIER: Niveau = {
  id: 'atelier',
  medaille: 38,
  longueur: 8200,
  plateformes: etages({
    bas: [780, 2100, 3000, 4140, 5240],
    haut: [980, 2320, 2800, 4360, 5040],
    cime: [2560, 4700],
  }),
  souffles: [2240, 4280],
  tapis: [
    { x: 1080, l: 260, v: -0.9 },
    { x: 2420, l: 340, v: 0.9 },
    { x: 4460, l: 420, v: -0.9 },
    { x: 5380, l: 280, v: 0.8 },
  ],
  presses: [
    { x: 1200, decalage: 0 },
    { x: 2590, decalage: 40 },
    { x: 4560, decalage: 0 },
    { x: 4720, decalage: 80 },
    { x: 5520, decalage: 30 },
  ],
  barrieres: eclairs([2040, 0], [3140, 60], [4060, 20], [4960, 90]),
  boue: trous([900, 110], [2900, 100], [5160, 90]),
  obstacles: depots({
    sacs: [650, 1970, 3080, 5780],
    carotte: [530, 1900, 3940, 5700, 7100],
    mais: [1390, 3230, 5850, 7170],
  }),
  apparitions: troupe({
    robodis: [
      620,
      1140,
      [850, BAS],
      2000,
      2480,
      2700,
      [3070, BAS],
      3180,
      4100,
      4500,
      4800,
      5120,
      5460,
      5600,
    ],
    emeutier: [740, 2180, 3100, 4240, 5020],
    helico: [
      [1040, VOL],
      [2640, VOL],
      [4640, VOL],
      [5320, VOL],
    ],
    viseur: [
      [1050, HAUT],
      [2630, CIME],
      [4770, CIME],
      [5110, HAUT],
    ],
    tomate: [700, 2060, 2960, 4200, 5200, 5660],
    pois: [
      [2390, HAUT],
      [2870, HAUT],
      [4430, HAUT],
      [5310, BAS],
    ],
  }),
  arenes: [
    {
      x: 1450,
      vagues: [
        vague(['robodis', 'droite', 10], ['robodis', 'ciel', 60, 0.3]),
        vague(['emeutier', 'droite', 10], ['robodis', 'gauche', 80], ['tomate', 'droite', 140]),
      ],
    },
    {
      x: 3300,
      vagues: [
        vague(
          ['robodis', 'ciel', 5, 0.25],
          ['robodis', 'ciel', 40, 0.75],
          ['helico', 'droite', 100],
        ),
        vague(['navet', 'droite', 10], ['robodis', 'gauche', 90]),
      ],
    },
    {
      x: 6060,
      vagues: [
        vague(['emeutier', 'gauche', 10], ['robodis', 'droite', 60], ['robodis', 'ciel', 130, 0.5]),
        vague(['helico', 'droite', 10], ['helico', 'gauche', 70], ['tomate', 'droite', 120]),
        vague(
          ['emeutier', 'droite', 10],
          ['emeutier', 'gauche', 80],
          ['robodis', 'ciel', 160, 0.4],
        ),
      ],
    },
    antre(7280, 'araignee'),
  ],
  reprises: [60, 1530, 3380, 3840, 5990, 7040],
};

/** Niveau 7 : la tour du concert. Les projecteurs brûlent, et tout le monde danse. */
export const TOUR: Niveau = {
  id: 'tour',
  medaille: 40,
  longueur: 8300,
  trou: 'espace',
  plateformes: etages({
    bas: [760, 2100, 2940, 4120, 5240],
    haut: [960, 2320, 2740, 4340, 5040],
    cime: [1150, 2540, 4560, 4820],
  }),
  souffles: [880, 2240, 4260, 5160],
  wagons: [fourgon(2440, 2660, 280)],
  barrieres: eclairs(
    [1310, 0],
    [2040, 60],
    [3120, 0],
    [3190, 110],
    [4060, 40],
    [5460, 0],
    [5540, 100],
  ),
  boue: trous([1020, 170], [2345, 370], [4420, 200], [4760, 200], [5340, 90]),
  obstacles: depots({
    sacs: [650, 1960, 3060, 5700],
    carotte: [530, 1890, 3940, 5620, 7190],
    mais: [1370, 3260, 5760, 7260],
  }),
  apparitions: troupe({
    ninja: [600, 860, 1260, 2060, 2880, 3140, 4200, 5000, 5420],
    viseur: [
      [830, BAS],
      [1220, CIME],
      [2610, CIME],
      [3010, BAS],
      [4630, CIME],
      [4890, CIME],
      [5310, BAS],
    ],
    helico: [
      [1100, VOL],
      [2360, VOL],
      [2600, VOL],
      [4480, VOL],
      [4840, VOL],
      [5380, VOL],
    ],
    skateur: [720, 2000, 3080, 4080, 5140, 5600],
    robodis: [1240, 2180, 2800, 4300, 4700, 5520],
    emeutier: [760, 3240, 5080, 5660],
    pois: [
      [1030, HAUT],
      [2390, HAUT],
      [4410, HAUT],
      [5110, HAUT],
    ],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['ninja', 'droite', 10], ['skateur', 'gauche', 60], ['ninja', 'droite', 130]),
        vague(['viseur', 'droite', 10], ['emeutier', 'gauche', 70]),
      ],
    },
    {
      x: 3330,
      vagues: [
        vague(['helico', 'droite', 10], ['ninja', 'gauche', 60], ['robodis', 'droite', 130]),
        vague(['emeutier', 'droite', 10], ['skateur', 'gauche', 80], ['helico', 'droite', 160]),
      ],
    },
    {
      x: 6120,
      vagues: [
        vague(['ninja', 'ciel', 5, 0.2], ['ninja', 'ciel', 30, 0.5], ['ninja', 'ciel', 55, 0.8]),
        vague(['navet', 'droite', 10], ['helico', 'gauche', 80]),
        vague(['emeutier', 'gauche', 10], ['viseur', 'droite', 60], ['skateur', 'droite', 150]),
      ],
    },
    antre(7370, 'dj'),
  ],
  reprises: [60, 1520, 3410, 3830, 5880, 7130],
};

/** Niveau 8 : le gratte-ciel, tout en haut, dans le vent. Robo-Chou nous attend sur le toit. */
export const GRATTECIEL: Niveau = {
  id: 'gratteciel',
  medaille: 42,
  longueur: 8700,
  trou: 'espace',
  ventEnLair: true,
  pluie: 'pousse',
  plateformes: etages({
    bas: [780, 2100, 2940, 4140, 5280, 6300],
    haut: [980, 2320, 2740, 4360, 5080, 6080],
    cime: [1160, 2540, 4600, 4840],
  }),
  souffles: [900, 2240, 4280, 5200, 6220],
  wagons: [fourgon(2440, 2660, 280), fourgon(4560, 4900, 330)],
  rafales: [
    { x: 2040, l: 560, force: -0.8 },
    { x: 4400, l: 620, force: 0.8 },
  ],
  meteores: [
    { x: 3000, l: 240 },
    { x: 5400, l: 420 },
    { x: 6400, l: 460 },
  ],
  barrieres: eclairs([1330, 0], [3200, 40], [4060, 0], [5860, 0], [5940, 110]),
  boue: trous([900, 220], [2345, 370], [4420, 560], [5380, 110], [6160, 120]),
  obstacles: depots({
    sacs: [660, 1980, 3080, 5560, 6560],
    carotte: [540, 1900, 3960, 5640, 6760, 7540],
    mais: [1400, 3260, 5710, 6830, 7610],
  }),
  apparitions: troupe({
    helico: [
      [700, VOL],
      [1060, VOL],
      [2400, VOL],
      [2620, VOL],
      [4520, VOL],
      [4900, VOL],
      [6100, VOL],
      [6640, VOL],
    ],
    ninja: [600, 1240, 2060, 3020, 4200, 5160, 5800, 6480],
    emeutier: [740, 2160, 3120, 4260, 5500, 6680],
    viseur: [
      [850, BAS],
      [1230, CIME],
      [2610, CIME],
      [4670, CIME],
      [4910, CIME],
      [6150, HAUT],
    ],
    robodis: [1290, 2820, 4100, 5120, 5600, 6380, 6720],
    skateur: [2020, 2880, 3180, 5440, 5900, 6560],
    pois: [
      [1050, HAUT],
      [2390, HAUT],
      [4430, HAUT],
      [5150, HAUT],
      [6370, BAS],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['emeutier', 'droite', 10], ['ninja', 'gauche', 60], ['helico', 'droite', 130]),
        vague(['robodis', 'gauche', 10], ['skateur', 'droite', 60], ['viseur', 'droite', 130]),
      ],
    },
    {
      x: 3330,
      vagues: [
        vague(['navet', 'droite', 10], ['ninja', 'gauche', 70], ['ninja', 'droite', 130]),
        vague(['helico', 'gauche', 10], ['helico', 'droite', 60], ['emeutier', 'droite', 130]),
      ],
    },
    antre(7800, 'robochou'),
  ],
  reprises: [60, 1540, 3410, 5010, 6880, 7450],
};
