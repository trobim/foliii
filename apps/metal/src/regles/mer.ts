import { SOL } from './reglages';
import type { Niveau } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import { antre, depots, etages, troupe, trous, vague } from './plan';

/** Une tortue qui promène le héros au-dessus d'une faille. */
const tortue = (de: number, a: number, periode: number, h = 40) => ({ de, a, periode, h, l: 120 });
/** Entre deux eaux : la place des légumes qui nagent. */
const EAU_BASSE = SOL - 60;
const PLEINE_EAU = SOL - 130;

/** Tout le monde 3 est sous l'eau : on y nage, on coule lentement, et le fond est plein de failles. */
const fond = { nage: true, gravite: 0.5, trou: 'faille' } as const;

/** Monde 3, niveau 1 : le récif en fête. On apprend à nager. */
export const RECIF: Niveau = {
  ...fond,
  id: 'recif',
  medaille: 26,
  longueur: 7200,
  plateformes: etages({
    bas: [820, 2140, 3960, 4700],
    haut: [1010, 2460, 2780, 4180],
    cime: [2620, 4420],
  }),
  boue: trous([1020, 150], [2300, 420], [4060, 460]),
  obstacles: depots({
    sacs: [690, 2060, 4640],
    carotte: [540, 1920, 3820, 5050, 6150],
    mais: [1330, 2960, 4980, 6220],
  }),
  apparitions: troupe({
    patate: [600, 780, 1960],
    crabe: [1240, 2890, 4640, 4900],
    pois: [
      [890, BAS],
      [2530, HAUT],
      [4030, BAS],
    ],
    requin: [
      [2220, EAU_BASSE],
      [2700, PLEINE_EAU],
      [4300, EAU_BASSE],
      [4820, EAU_BASSE],
    ],
    ballon: [
      [3900, PLEINE_EAU],
      [4500, PLEINE_EAU],
    ],
  }),
  arenes: [
    {
      x: 1420,
      vagues: [
        vague(['crabe', 'droite', 10], ['patate', 'gauche', 70], ['patate', 'droite', 110]),
        vague(['requin', 'droite', 10], ['crabe', 'gauche', 110]),
      ],
    },
    {
      x: 3040,
      vagues: [
        vague(['requin', 'droite', 10], ['requin', 'gauche', 120]),
        vague(['ballon', 'ciel', 10, 0.7], ['crabe', 'droite', 90], ['crabe', 'gauche', 150]),
      ],
    },
    {
      x: 5200,
      vagues: [
        vague(['crabe', 'droite', 10], ['requin', 'gauche', 80]),
        vague(['ballon', 'ciel', 10, 0.25], ['ballon', 'ciel', 70, 0.75]),
        vague(['aubergine', 'droite', 10], ['requin', 'droite', 90], ['crabe', 'gauche', 150]),
      ],
    },
    antre(6320, 'tortue'),
  ],
  reprises: [60, 1500, 3120, 3700, 5100, 6090],
};

/** Niveau 2 : la forêt d'algues. Des choux dorment dans le noir vert : ce sont des mines. */
export const ALGUES: Niveau = {
  ...fond,
  id: 'algues',
  medaille: 37,
  longueur: 7800,
  plateformes: etages({
    bas: [760, 2200, 4140, 5020],
    haut: [960, 2420, 2960, 4380, 4820],
    cime: [1160, 2680, 4600],
  }),
  souffles: [1300, 2340, 2900, 4300],
  boue: trous([860, 280], [2420, 380], [3050, 120], [4400, 380]),
  obstacles: depots({
    sacs: [640, 3250, 5230],
    carotte: [520, 2060, 4020, 5560, 6750],
    mais: [1380, 3340, 5630, 6820],
  }),
  apparitions: troupe({
    mine: [
      [700, EAU_BASSE],
      [1010, PLEINE_EAU],
      [2320, PLEINE_EAU],
      [2580, EAU_BASSE],
      [2640, PLEINE_EAU],
      [3180, EAU_BASSE],
      [4080, PLEINE_EAU],
      [4300, EAU_BASSE],
      [4540, PLEINE_EAU],
      [4950, EAU_BASSE],
      [5000, PLEINE_EAU],
    ],
    plongeur: [600, 2160, 3280, 4980, 5380],
    pois: [
      [1230, CIME],
      [2490, HAUT],
      [4450, HAUT],
    ],
    oignon: [
      [830, BAS],
      [3030, HAUT],
    ],
    requin: [
      [2800, EAU_BASSE],
      [4700, PLEINE_EAU],
    ],
    meduse: [
      [1330, PLEINE_EAU],
      [3220, PLEINE_EAU],
      [5160, PLEINE_EAU],
    ],
    crabe: [4060, 5500],
  }),
  arenes: [
    {
      x: 1480,
      vagues: [
        vague(['plongeur', 'droite', 10], ['mine', 'ciel', 40, 0.5], ['plongeur', 'gauche', 120]),
        vague(['meduse', 'droite', 10], ['crabe', 'gauche', 90]),
      ],
    },
    {
      x: 3420,
      vagues: [
        vague(['mine', 'ciel', 5, 0.3], ['mine', 'ciel', 15, 0.7], ['crabe', 'droite', 60]),
        vague(['meduse', 'gauche', 10], ['plongeur', 'droite', 80], ['requin', 'droite', 170]),
      ],
    },
    {
      x: 5800,
      vagues: [
        vague(['requin', 'droite', 10], ['plongeur', 'gauche', 90]),
        vague(['mine', 'ciel', 5, 0.5], ['meduse', 'droite', 30], ['meduse', 'gauche', 130]),
        vague(['navet', 'droite', 10], ['plongeur', 'droite', 110], ['ballon', 'ciel', 170, 0.3]),
      ],
    },
    antre(6920, 'murene'),
  ],
  reprises: [60, 1560, 3500, 3900, 5680, 6690],
};

/** Niveau 3 : la crique des perles, chez le Roi Crabe-Betterave. */
export const CRIQUE: Niveau = {
  ...fond,
  id: 'crique',
  medaille: 29,
  longueur: 7000,
  plateformes: etages({
    bas: [800, 2120, 2700, 4200, 5100],
    haut: [1000, 2320, 4420, 4900],
    cime: [2520, 4660],
  }),
  wagons: [tortue(2380, 2560, 300), tortue(4480, 4720, 320)],
  boue: trous([940, 180], [2330, 330], [4400, 420]),
  obstacles: depots({
    sacs: [660, 2880, 5060],
    carotte: [540, 1960, 4060, 5800],
    mais: [1340, 3000, 5330, 5870],
  }),
  apparitions: troupe({
    crabe: [580, 1180, 2080, 2820, 2920, 4120, 4960, 5260],
    pois: [
      [870, BAS],
      [2590, CIME],
      [4490, HAUT],
    ],
    epi: [
      [1070, HAUT],
      [4970, HAUT],
    ],
    ballon: [
      [1290, PLEINE_EAU],
      [2440, PLEINE_EAU],
      [4640, PLEINE_EAU],
    ],
    requin: [
      [2240, EAU_BASSE],
      [4340, EAU_BASSE],
      [5180, EAU_BASSE],
    ],
    plongeur: [2760, 4880],
    mine: [
      [2560, EAU_BASSE],
      [4600, EAU_BASSE],
    ],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['crabe', 'droite', 10], ['crabe', 'gauche', 60], ['crabe', 'droite', 140]),
        vague(['ballon', 'ciel', 10, 0.5], ['plongeur', 'droite', 90]),
      ],
    },
    {
      x: 3080,
      vagues: [
        vague(['requin', 'gauche', 10], ['crabe', 'droite', 60]),
        vague(['aubergine', 'droite', 10], ['crabe', 'gauche', 70], ['ballon', 'ciel', 150, 0.6]),
      ],
    },
    antre(6120, 'pince'),
  ],
  reprises: [60, 1520, 3160, 3920, 5450, 5990],
};

/** Niveau 4 : l'épave du grand concert. Il fait noir dans les cales, et le plafond ne tient plus. */
export const EPAVE: Niveau = {
  ...fond,
  id: 'epave',
  medaille: 34,
  longueur: 8020,
  plateformes: etages({
    bas: [780, 1180, 2160, 2900, 4180, 4960],
    haut: [980, 2380, 2700, 4400, 5160],
    cime: [2540, 4620],
  }),
  stalactites: [700, 1130, 2100, 2330, 2860, 3060, 4120, 4360, 4900, 5110, 5400],
  wagons: [tortue(4470, 4700, 300)],
  boue: trous([950, 200], [2440, 300], [4420, 420]),
  obstacles: depots({
    sacs: [650, 2060, 5120],
    carotte: [530, 1970, 4020, 5650, 6970],
    mais: [1370, 3140, 5720, 7040],
  }),
  apparitions: troupe({
    plongeur: [590, 1240, 2080, 2860, 4140, 5060, 5440],
    matelot: [900, 2300, 4320],
    pois: [
      [850, BAS],
      [2450, HAUT],
      [4690, CIME],
    ],
    oignon: [
      [1050, HAUT],
      [5230, HAUT],
    ],
    crabe: [3000, 4900],
    requin: [
      [2600, EAU_BASSE],
      [4560, PLEINE_EAU],
    ],
    meduse: [
      [1330, PLEINE_EAU],
      [2760, PLEINE_EAU],
      [5000, PLEINE_EAU],
    ],
    mine: [
      [2520, PLEINE_EAU],
      [4500, EAU_BASSE],
      [5340, PLEINE_EAU],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['plongeur', 'droite', 10], ['matelot', 'ciel', 80, 0.4]),
        vague(['meduse', 'gauche', 10], ['plongeur', 'droite', 60], ['matelot', 'ciel', 140, 0.7]),
      ],
    },
    {
      x: 3220,
      vagues: [
        vague(['requin', 'droite', 10], ['requin', 'gauche', 60]),
        vague(['navet', 'droite', 10], ['meduse', 'ciel', 90, 0.3]),
      ],
    },
    {
      x: 6020,
      vagues: [
        vague(['matelot', 'ciel', 10, 0.3], ['matelot', 'ciel', 50, 0.7], ['crabe', 'droite', 120]),
        vague(['plongeur', 'gauche', 10], ['plongeur', 'droite', 80], ['meduse', 'ciel', 150, 0.5]),
        vague(['canonnier', 'droite', 10], ['requin', 'gauche', 100], ['crabe', 'droite', 170]),
      ],
    },
    antre(7140, 'rutabaga'),
  ],
  reprises: [60, 1540, 3300, 3880, 5800, 6910],
};

/** Niveau 5 : les grands courants. Ils poussent, ils portent, et un petit sous-marin attend. */
export const COURANTS: Niveau = {
  ...fond,
  id: 'courants',
  medaille: 37,
  longueur: 9320,
  ventEnLair: true,
  vol: { de: 3960, a: 6500, engin: 'sous-marin' },
  plateformes: etages({
    bas: [780, 2100, 2740, 5200],
    haut: [1040, 2320, 4760, 6000],
    cime: [1260, 2540, 5600],
  }),
  souffles: [980, 1200, 2260, 2480, 2960],
  rafales: [
    { x: 700, l: 620, force: 0.8 },
    { x: 2040, l: 480, force: -0.9 },
    { x: 2560, l: 480, force: 0.9 },
  ],
  boue: trous([900, 320], [2360, 310], [2830, 110], [4020, 2400]),
  obstacles: depots({
    sacs: [640, 3010],
    carotte: [530, 1960, 3680, 6680, 7140, 8270],
    mais: [1400, 3090, 3750, 7070, 8340],
  }),
  apparitions: troupe({
    requin: [
      [840, EAU_BASSE],
      [2180, EAU_BASSE],
      [2660, PLEINE_EAU],
      [4600, PLEINE_EAU],
      [5080, EAU_BASSE],
      [5480, PLEINE_EAU],
      [5920, EAU_BASSE],
      [6180, PLEINE_EAU],
    ],
    ballon: [
      [1160, PLEINE_EAU],
      [2420, PLEINE_EAU],
      [4980, PLEINE_EAU],
      [5760, PLEINE_EAU],
    ],
    pois: [
      [850, BAS],
      [2390, HAUT],
      [4830, HAUT],
      [5270, BAS],
      [5670, CIME],
      [6070, HAUT],
    ],
    crabe: [600, 2060, 3040],
    plongeur: [1360, 2800],
    mine: [
      [4720, EAU_BASSE],
      [5020, PLEINE_EAU],
      [5380, EAU_BASSE],
      [5420, PLEINE_EAU],
      [5840, EAU_BASSE],
      [6140, EAU_BASSE],
    ],
    meduse: [[2620, PLEINE_EAU]],
  }),
  arenes: [
    {
      x: 1480,
      vagues: [
        vague(['requin', 'droite', 10], ['crabe', 'gauche', 60]),
        vague(
          ['ballon', 'ciel', 10, 0.3],
          ['ballon', 'ciel', 60, 0.7],
          ['plongeur', 'droite', 140],
        ),
      ],
    },
    {
      x: 3140,
      vagues: [
        vague(['aubergine', 'droite', 10], ['requin', 'gauche', 70], ['meduse', 'ciel', 140, 0.6]),
      ],
    },
    {
      x: 7320,
      vagues: [
        vague(['requin', 'droite', 10], ['requin', 'gauche', 70], ['requin', 'droite', 140]),
        vague(['crabe', 'gauche', 10], ['ballon', 'ciel', 50, 0.6], ['plongeur', 'droite', 110]),
        vague(['navet', 'droite', 10], ['meduse', 'ciel', 80, 0.3], ['requin', 'gauche', 150]),
      ],
    },
    antre(8440, 'baleine'),
  ],
  reprises: [60, 1560, 3220, 3860, 6560, 7220, 8210],
};

/** Niveau 6 : le port englouti. Des grenades pleuvent, et le Commandant Courgette garde la rade. */
export const PORT: Niveau = {
  ...fond,
  id: 'port',
  medaille: 32,
  longueur: 7500,
  plateformes: etages({
    bas: [800, 2160, 2900, 4220, 5160],
    haut: [1000, 2400, 2720, 4460, 4920],
    cime: [2560, 4700],
  }),
  meteores: [
    { x: 700, l: 560 },
    { x: 2080, l: 880 },
    { x: 4160, l: 1100 },
  ],
  pluie: 'grenade',
  wagons: [tortue(2440, 2640, 290), tortue(4540, 4780, 300)],
  boue: trous([980, 180], [2380, 340], [4460, 400], [5340, 130]),
  obstacles: depots({
    sacs: [660, 2100, 5100],
    carotte: [540, 1980, 4060, 5600, 6340],
    mais: [1370, 3090, 5530, 6410],
  }),
  apparitions: troupe({
    plongeur: [600, 1280, 2120, 2960, 4140, 4880, 5280, 5540],
    canonnier: [1200, 3040, 5040],
    pois: [
      [870, BAS],
      [2470, HAUT],
      [4770, CIME],
    ],
    epi: [
      [1070, HAUT],
      [4530, HAUT],
    ],
    requin: [
      [2280, PLEINE_EAU],
      [2780, EAU_BASSE],
      [4380, PLEINE_EAU],
      [5460, EAU_BASSE],
    ],
    mine: [
      [940, EAU_BASSE],
      [2560, EAU_BASSE],
      [4600, PLEINE_EAU],
      [4840, EAU_BASSE],
    ],
    ballon: [
      [2640, PLEINE_EAU],
      [5200, PLEINE_EAU],
    ],
  }),
  arenes: [
    {
      x: 1460,
      vagues: [
        vague(['plongeur', 'droite', 10], ['plongeur', 'gauche', 60]),
        vague(['canonnier', 'droite', 10], ['requin', 'gauche', 80], ['crabe', 'droite', 140]),
      ],
    },
    {
      x: 3180,
      vagues: [
        vague(['mine', 'ciel', 5, 0.4], ['requin', 'droite', 30], ['plongeur', 'gauche', 110]),
        vague(['navet', 'droite', 10], ['canonnier', 'gauche', 90], ['ballon', 'ciel', 160, 0.6]),
      ],
    },
    antre(6620, 'commandant'),
  ],
  reprises: [60, 1540, 3260, 3920, 5750, 6480],
};

/** Niveau 7 : les abysses. Tout est noir ; seules les lueurs montrent le chemin. */
export const ABYSSES: Niveau = {
  ...fond,
  id: 'abysses',
  medaille: 40,
  longueur: 8420,
  plateformes: etages({
    bas: [760, 2140, 4160, 5440],
    haut: [1000, 2380, 2980, 4420, 5220],
    cime: [1220, 2640, 4680],
  }),
  stalactites: [1390, 2080, 3140, 4100, 5400, 5560],
  souffles: [960, 2320, 4340],
  wagons: [tortue(2440, 2700, 300), tortue(2740, 2900, 270), tortue(4480, 5060, 420)],
  boue: trous([880, 330], [2330, 670], [4280, 860]),
  obstacles: depots({
    sacs: [650, 3200, 5420],
    carotte: [530, 1960, 4020, 5980, 7370],
    mais: [1330, 3280, 5380, 6050, 7440],
  }),
  apparitions: troupe({
    meduse: [
      [620, PLEINE_EAU],
      [1160, PLEINE_EAU],
      [2260, PLEINE_EAU],
      [2860, PLEINE_EAU],
      [4240, PLEINE_EAU],
      [4900, PLEINE_EAU],
      [5700, PLEINE_EAU],
    ],
    ail: [2100, 5320],
    plongeur: [1290, 3160, 5280, 5840],
    pois: [
      [830, BAS],
      [2450, HAUT],
      [4750, CIME],
    ],
    oignon: [
      [1070, HAUT],
      [3050, HAUT],
      [5290, HAUT],
    ],
    requin: [
      [2560, EAU_BASSE],
      [4600, PLEINE_EAU],
      [5080, EAU_BASSE],
    ],
    mine: [
      [1000, EAU_BASSE],
      [2660, EAU_BASSE],
      [2720, PLEINE_EAU],
      [4440, EAU_BASSE],
      [4840, EAU_BASSE],
      [5140, PLEINE_EAU],
    ],
    crabe: [3240, 5620, 5880],
    ballon: [[4120, PLEINE_EAU]],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['meduse', 'droite', 10], ['meduse', 'gauche', 90]),
        vague(['plongeur', 'droite', 10], ['mine', 'ciel', 40, 0.5], ['crabe', 'gauche', 80]),
      ],
    },
    {
      x: 3360,
      vagues: [
        vague(['requin', 'gauche', 10], ['meduse', 'droite', 60]),
        vague(
          ['aubergine', 'gauche', 10],
          ['plongeur', 'droite', 80],
          ['ballon', 'ciel', 150, 0.4],
        ),
      ],
    },
    {
      x: 6420,
      vagues: [
        vague(['meduse', 'ciel', 10, 0.3], ['meduse', 'ciel', 60, 0.7]),
        vague(['navet', 'droite', 10], ['requin', 'gauche', 90], ['plongeur', 'droite', 150]),
        vague(['aubergine', 'droite', 10], ['meduse', 'gauche', 80], ['requin', 'droite', 150]),
      ],
    },
    antre(7540, 'baudroie'),
  ],
  reprises: [60, 1520, 3440, 3900, 5150, 6240, 7310],
};

/** Niveau 8 : le palais du Kraken-Fenouil. */
export const PALAIS: Niveau = {
  ...fond,
  id: 'palais',
  medaille: 42,
  longueur: 8800,
  ventEnLair: true,
  plateformes: etages({
    bas: [780, 2140, 2960, 4200, 4960, 6160],
    haut: [1000, 2380, 2760, 4420, 6380, 6860],
    cime: [1200, 2580, 4660, 6620],
  }),
  souffles: [940, 2320, 4360, 6320],
  rafales: [
    { x: 2060, l: 480, force: -0.8 },
    { x: 6200, l: 640, force: 0.9 },
  ],
  wagons: [tortue(2440, 2660, 300), tortue(4500, 4820, 340), tortue(6440, 6760, 330)],
  boue: trous([880, 300], [2330, 410], [4300, 560], [6260, 560]),
  obstacles: depots({
    sacs: [660, 3040, 5120, 7080],
    carotte: [540, 1960, 4060, 5960, 7640],
    mais: [1360, 3140, 5270, 7150, 7710],
  }),
  apparitions: troupe({
    crabe: [580, 2080, 3100, 4140, 5060, 7060],
    plongeur: [1280, 2900, 4900, 5200, 6080, 7000],
    requin: [
      [900, EAU_BASSE],
      [2500, EAU_BASSE],
      [4380, PLEINE_EAU],
      [4780, EAU_BASSE],
      [6340, EAU_BASSE],
      [6780, PLEINE_EAU],
    ],
    meduse: [
      [1140, PLEINE_EAU],
      [2700, PLEINE_EAU],
      [4600, PLEINE_EAU],
      [6560, PLEINE_EAU],
    ],
    ballon: [
      [2220, PLEINE_EAU],
      [5000, PLEINE_EAU],
      [6920, PLEINE_EAU],
    ],
    pois: [
      [850, BAS],
      [2650, CIME],
      [4490, HAUT],
      [6930, HAUT],
    ],
    epi: [
      [1270, CIME],
      [3030, BAS],
      [6690, CIME],
    ],
    mine: [
      [2420, PLEINE_EAU],
      [2840, EAU_BASSE],
      [4700, PLEINE_EAU],
      [6460, EAU_BASSE],
      [6740, EAU_BASSE],
    ],
  }),
  arenes: [
    {
      x: 1440,
      vagues: [
        vague(['requin', 'droite', 10], ['meduse', 'gauche', 70]),
        vague(['navet', 'droite', 10], ['crabe', 'gauche', 80], ['ballon', 'ciel', 140, 0.5]),
      ],
    },
    {
      x: 3220,
      vagues: [
        vague(['plongeur', 'droite', 10], ['plongeur', 'gauche', 70]),
        vague(['aubergine', 'droite', 10], ['requin', 'gauche', 70], ['meduse', 'ciel', 140, 0.7]),
      ],
    },
    {
      x: 5340,
      vagues: [vague(['requin', 'droite', 10], ['requin', 'gauche', 60], ['crabe', 'droite', 130])],
    },
    antre(7920, 'kraken'),
  ],
  reprises: [60, 1520, 3300, 3920, 5820, 7780],
};
