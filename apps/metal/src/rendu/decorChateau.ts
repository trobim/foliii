import {
  BANQUET,
  CACHOTS,
  CUISINES,
  DONJON,
  FORET,
  PONTLEVIS,
  REMPARTS,
  SOL,
  SORTILEGES,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
/** Une partie du niveau : d'où, jusqu'où, un objet tous les combien de pixels, et lesquels. */
type Partie = [de: number, a: number, pas: number, ...noms: Nom[]];
type Couleur = Theme['ambiances'][number]['c'];

/** Tous les niveaux du château partagent leurs dessins ; chacun a ses salles et ses lumières. */
function chateau(
  n: Niveau,
  parties: Partie[],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  couleurs: Couleur[],
  o: Partial<Theme> = {},
): Theme {
  // Rien au-dessus d'un trou, d'un piège ni d'un champignon : ils doivent sauter aux yeux.
  const pieges = [
    ...(n.ressorts ?? []),
    ...[n.balanciers, n.presses, n.flammes].flatMap((l) => (l ?? []).map((b) => b.x)),
  ];
  const trous = [...n.boue, ...pieges.map((x) => ({ x: x - 18, l: 36 }))];
  const part = n.longueur / couleurs.length;
  return {
    lointains: [
      {
        nom: 'chateau-loin',
        vitesse: 0.2,
        y: SOL + 4 - taille('chateau-loin').h,
        decalage: n.longueur % 700,
      },
    ],
    sol: { nom: 'sol-chateau', dessus: 5 },
    passerelle: { nom: 'passerelle-bois', dessus: 2, coupe: 12 },
    barricade: 'barrage-boucliers',
    flaque: ['#2c6a12', '#5cb81e', '#a6ec3a'],
    wagon: 'passerelle-bois',
    pendu: 'bloc-grimace',
    neige: false,
    chauvesSouris: true,
    chateau: 'dehors',
    ambiances: couleurs.flatMap((c, i) => [
      { x: i * part, c },
      { x: (i + 0.7) * part, c },
    ]),
    milieu: [
      ...semer(loin[0], 170, SOL - 18, n.longueur * 0.55, 40),
      ...semer(loin[1], 128, SOL - 8, n.longueur * 0.55, 110),
    ],
    proche: parties.flatMap(([de, a, pas, ...noms]) => remplir(trous, de, a, pas, ...noms)),
    avant: semer(['avant-ronciers', 'avant-banniere'], 820, 0, n.longueur * 1.6, 300),
    ...o,
  };
}
/** Dans les murs : la grande salle remplace la colline. */
const DEDANS: Partial<Theme> = { lointains: [], avant: [], chateau: 'dedans' };

export const THEME_PONTLEVIS = chateau(
  PONTLEVIS,
  [
    [80, 1390, 92, 'chene', 'banniere-navet', 'charrette-choux', 'tour-torche', '-chene', 'pieux'],
    [1410, 2060, 96, 'amplis-chateau', 'banniere-navet', 'batterie-chateau', 'tour-torche'],
    [2090, 3220, 92, 'pieux', 'chene', 'banniere-navet', 'puits-chateau', 'tour-torche'],
    [3240, 3900, 96, 'amplis-chateau', 'charrette-choux', 'banniere-navet', 'pieux'],
    [3940, 5740, 92, 'tour-torche', 'chene', 'etal-navets', '-banniere-navet', 'foin-fourche'],
    [5780, PONTLEVIS.longueur, 98, 'amplis-chateau', 'tour-torche', 'banniere-navet', 'pieux'],
  ],
  [
    ['tour-ronde', 'sapin-loin', 'porte-chateau', 'sapin-loin', 'moulin-chateau'],
    ['tente-joute', 'chaumiere', 'pont-arche', 'chaumiere'],
  ],
  [
    [255, 150, 90, 0.1],
    [220, 100, 90, 0.14],
    [130, 70, 130, 0.18],
  ],
);

export const THEME_FORET = chateau(
  FORET,
  [
    [80, 1420, 96, 'chene', 'foin-fourche', '-chene', 'puits-chateau', 'chene', 'charrette-choux'],
    [1440, 2060, 100, 'amplis-chateau', 'chene', 'batterie-chateau', '-chene'],
    [2090, 3230, 96, 'chene', 'pieux', '-chene', 'tour-torche', 'chene'],
    [3250, 3910, 100, 'amplis-chateau', 'chene', 'charrette-choux', '-chene'],
    [3950, 5840, 96, 'chene', 'puits-chateau', '-chene', 'foin-fourche', 'chene', 'banniere-navet'],
    [5880, FORET.longueur, 104, 'chene', 'amplis-chateau', '-chene', 'pieux'],
  ],
  [
    ['sapin-loin', 'sapin-loin', 'moulin-chateau', 'sapin-loin', 'mur-ruine'],
    ['chaumiere', 'sapin-loin', 'pont-arche', 'sapin-loin'],
  ],
  [
    [60, 120, 90, 0.18],
    [40, 90, 100, 0.22],
    [60, 60, 120, 0.22],
  ],
  { chateau: 'foret' },
);

export const THEME_CUISINES = chateau(
  CUISINES,
  [
    [
      80,
      1410,
      96,
      'cheminee',
      'tonneaux-legumes',
      'marmite-verte',
      'pilier-torche',
      'table-festin',
    ],
    [1430, 2060, 100, 'amplis-chateau', 'cheminee', 'tonneaux-legumes', 'pilier-torche'],
    [2090, 3240, 96, 'marmite-verte', 'pilier-torche', 'table-festin', 'cheminee'],
    [3260, 3910, 100, 'batterie-chateau', 'cheminee', 'amplis-chateau', 'marmite-verte'],
    [3950, 5860, 96, 'tonneaux-legumes', 'pilier-torche', 'cheminee', 'marmite-verte'],
    [5900, CUISINES.longueur, 104, 'cheminee', 'amplis-chateau', 'marmite-verte', 'pilier-torche'],
  ],
  [
    ['mur-ruine', 'porte-chateau', 'mur-ruine'],
    ['pont-arche', 'pont-arche'],
  ],
  [
    [255, 130, 50, 0.14],
    [240, 100, 40, 0.18],
    [160, 140, 40, 0.18],
  ],
  DEDANS,
);

export const THEME_CACHOTS = chateau(
  CACHOTS,
  [
    [80, 1430, 96, 'pilier-torche', 'cage-paille', 'armure', 'tonneaux-legumes', 'cage-paille'],
    [1450, 2060, 100, 'amplis-chateau', 'pilier-torche', 'cage-paille', 'armure'],
    [2090, 3280, 96, 'cage-paille', 'pilier-torche', 'cage-paille', 'tonneaux-legumes'],
    [3300, 3930, 100, 'batterie-chateau', 'pilier-torche', 'amplis-chateau', 'cage-paille'],
    [3970, 6000, 96, 'pilier-torche', 'cage-paille', 'armure', 'cage-paille'],
    [6040, CACHOTS.longueur, 104, 'pilier-torche', 'cage-paille', 'amplis-chateau', 'armure'],
  ],
  [
    ['mur-ruine', 'mur-ruine', 'porte-chateau'],
    ['pont-arche', 'pont-arche'],
  ],
  [
    [30, 50, 90, 0.3],
    [20, 70, 80, 0.3],
    [50, 40, 90, 0.32],
  ],
  {
    ...DEDANS,
    // Loin des torches, on n'y voit plus rien.
    nuits: [
      { x: 2080, l: 1140 },
      { x: 4010, l: 1700 },
    ],
  },
);

export const THEME_SORTILEGES = chateau(
  SORTILEGES,
  [
    [80, 1440, 96, 'bibliotheque', 'marmite-verte', 'bibliotheque', 'pilier-torche', 'armure'],
    [1460, 2070, 100, 'amplis-chateau', 'bibliotheque', 'marmite-verte', 'pilier-torche'],
    [2100, 3290, 96, 'marmite-verte', 'bibliotheque', 'armure', 'bibliotheque', 'pilier-torche'],
    [3310, 3940, 100, 'batterie-chateau', 'bibliotheque', 'amplis-chateau', 'marmite-verte'],
    [3980, 5980, 96, 'bibliotheque', 'pilier-torche', 'marmite-verte', 'bibliotheque'],
    [6020, SORTILEGES.longueur, 104, 'marmite-verte', 'bibliotheque', 'amplis-chateau'],
  ],
  [
    ['mur-ruine', 'mur-ruine'],
    ['pont-arche', 'pont-arche'],
  ],
  [
    [40, 110, 90, 0.2],
    [40, 70, 130, 0.24],
    [60, 140, 60, 0.2],
  ],
  DEDANS,
);

export const THEME_REMPARTS = chateau(
  REMPARTS,
  [
    [80, 1290, 96, 'banniere-navet', 'tour-torche', 'charrette-choux', 'pieux', 'banniere-navet'],
    [1310, 2240, 100, 'amplis-chateau', 'tour-torche', 'batterie-chateau', 'banniere-navet'],
    // En vol, tout défile : de grands objets, bien espacés.
    [2420, 4320, 190, 'tour-torche', 'banniere-navet', 'charrette-choux', '-banniere-navet'],
    [4340, 5860, 190, 'banniere-navet', 'pieux', 'tour-torche', 'puits-chateau'],
    [5880, 7340, 190, 'tour-torche', 'etal-navets', 'banniere-navet', 'pieux'],
    [7460, 8260, 96, 'pieux', 'tour-torche', 'banniere-navet', 'charrette-choux'],
    [8280, REMPARTS.longueur, 100, 'amplis-chateau', 'tour-torche', 'banniere-navet', 'pieux'],
  ],
  [
    ['tour-ronde', 'tour-siege', 'porte-chateau', 'tour-ronde', 'tour-siege'],
    ['catapulte-loin', 'tente-joute', 'catapulte-loin', 'mur-ruine'],
  ],
  [
    [90, 70, 140, 0.16],
    [200, 90, 80, 0.16],
    [240, 110, 60, 0.18],
    [110, 60, 120, 0.2],
  ],
);

export const THEME_BANQUET = chateau(
  BANQUET,
  [
    [80, 1440, 96, 'table-festin', 'pilier-torche', 'banniere-navet', 'armure', 'cheminee'],
    [1460, 2070, 100, 'amplis-chateau', 'trone', 'batterie-chateau', 'pilier-torche'],
    [2100, 3300, 96, 'banniere-navet', 'table-festin', 'armure', 'pilier-torche'],
    [3320, 3940, 100, 'amplis-chateau', 'tresor-guitare', 'banniere-navet', 'table-festin'],
    [3980, 6160, 96, 'pilier-torche', 'armure', 'table-festin', 'banniere-navet', 'cheminee'],
    [6200, BANQUET.longueur, 104, 'pilier-torche', 'trone', 'amplis-chateau', 'banniere-navet'],
  ],
  [
    ['porte-chateau', 'mur-ruine', 'porte-chateau'],
    ['pont-arche', 'pont-arche'],
  ],
  [
    [255, 150, 50, 0.14],
    [230, 90, 60, 0.18],
    [170, 70, 100, 0.2],
  ],
  DEDANS,
);

export const THEME_DONJON = chateau(
  DONJON,
  [
    [80, 1450, 96, 'armure', 'pilier-torche', 'bibliotheque', 'tresor-guitare', 'pilier-torche'],
    [1470, 2070, 100, 'amplis-chateau', 'pilier-torche', 'batterie-chateau', 'armure'],
    [2100, 3320, 96, 'pilier-torche', 'cage-paille', 'armure', 'tresor-guitare'],
    [3340, 3950, 100, 'amplis-chateau', 'pilier-torche', 'trone', 'tresor-guitare'],
    [3990, 6920, 96, 'armure', 'pilier-torche', 'tresor-guitare', 'bibliotheque', 'cage-paille'],
    [6960, DONJON.longueur, 104, 'pilier-torche', 'amplis-chateau', 'tresor-guitare', 'armure'],
  ],
  [
    ['mur-ruine', 'tour-ronde', 'mur-ruine'],
    ['pont-arche', 'catapulte-loin', 'pont-arche'],
  ],
  [
    [60, 50, 130, 0.2],
    [120, 50, 100, 0.22],
    [220, 80, 40, 0.2],
  ],
  DEDANS,
);
