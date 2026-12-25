import {
  DUNES,
  FLEUVE,
  OASIS,
  PYRAMIDE,
  SOL,
  SOUK,
  TEMPLE,
  TOMBEAU,
  TRESOR,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
/** Une partie du niveau : d'où, jusqu'où, un objet tous les combien de pixels, et lesquels. */
type Partie = [de: number, a: number, pas: number, ...noms: Nom[]];
type Couleur = Theme['ambiances'][number]['c'];

/** Tous les niveaux du désert partagent leurs dessins ; chacun a ses lieux et ses lumières. */
function desert(
  n: Niveau,
  parties: Partie[],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  couleurs: Couleur[],
  o: Partial<Theme> = {},
): Theme {
  // Rien au-dessus d'un trou ni d'un piège : ils doivent sauter aux yeux.
  const pieges = [
    ...(n.souffles ?? []),
    ...[n.balanciers, n.presses, n.flammes].flatMap((l) => (l ?? []).map((b) => b.x)),
  ];
  const trous = [...n.boue, ...pieges.map((x) => ({ x: x - 16, l: 32 }))];
  // Chaque lumière tient un moment, puis se fond dans la suivante.
  const part = n.longueur / couleurs.length;
  return {
    lointains: [
      {
        nom: 'desert-loin',
        vitesse: 0.2,
        y: SOL + 4 - taille('desert-loin').h,
        decalage: n.longueur % 500,
      },
    ],
    sol: { nom: 'sol-dalles', dessus: 5 },
    passerelle: { nom: 'dalle-or', dessus: 2, coupe: 26, flotte: true },
    barricade: 'barrage-jarres',
    flaque: ['#4a2408', '#9a5a1c', '#ffd27a'],
    wagon: n.trou === 'mer' ? 'pont-barque' : 'dalle-or',
    pendu: 'bloc-grimace',
    neige: false,
    chauvesSouris: false,
    desert: true,
    ambiances: couleurs.flatMap((c, i) => [
      { x: i * part, c },
      { x: (i + 0.7) * part, c },
    ]),
    milieu: [
      ...semer(loin[0], 150, SOL - 18, n.longueur * 0.55, 40),
      ...semer(loin[1], 118, SOL - 8, n.longueur * 0.55, 110),
    ],
    proche: parties.flatMap(([de, a, pas, ...noms]) => remplir(trous, de, a, pas, ...noms)),
    avant: semer(['avant-palmier'], 760, 0, n.longueur * 1.6, 260),
    ...o,
  };
}
/** Sous la pierre : la grande salle remplace les dunes. */
const DEDANS: Partial<Theme> = {
  lointains: [],
  chauvesSouris: true,
  avant: [],
};

export const THEME_DUNES = desert(
  DUNES,
  [
    [80, 1390, 84, 'dattier', 'cactus-fleur', 'colonnes-cassees', '-charrette', 'obelisque'],
    [1410, 2040, 94, 'amplis-sable', 'dattier', 'batterie-or', 'cactus-fleur'],
    [2070, 3170, 82, 'cactus-fleur', 'obelisque', '-dattier', 'jarres', 'colonnes-cassees'],
    [3190, 3860, 94, 'amplis-sable', 'charrette', 'dattier', 'cactus-fleur'],
    [3900, 5720, 84, 'colonnes-cassees', 'dattier', 'cactus-fleur', '-dattier', 'obelisque'],
    [5760, DUNES.longueur, 92, 'amplis-sable', 'dattier', '-colonnes-cassees', 'vasque'],
  ],
  [
    ['pyramide-loin', 'palmiers-loin', 'arche-sable', 'pyramide-loin', 'tour-terre'],
    ['tentes', 'colonnettes', 'tentes', 'arche-sable'],
  ],
  [
    [255, 190, 90, 0.08],
    [255, 170, 60, 0.12],
    [240, 130, 40, 0.14],
  ],
);

export const THEME_OASIS = desert(
  OASIS,
  [
    [80, 1400, 80, 'dattier', 'papyrus', 'jarres', '-dattier', 'cactus-fleur'],
    [1420, 2050, 92, 'amplis-sable', 'papyrus', 'dattier', 'batterie-or'],
    [2080, 3220, 80, 'papyrus', '-dattier', 'charrette', 'dattier', 'papyrus'],
    [3240, 3920, 92, 'amplis-sable', 'dattier', 'papyrus', 'jarres'],
    [3960, 5820, 80, 'dattier', 'papyrus', '-dattier', 'jarres', 'statue-cobaye'],
    [5860, OASIS.longueur, 90, 'papyrus', 'amplis-sable', 'dattier', '-papyrus', 'dattier'],
  ],
  [
    ['palmiers-loin', 'felouque', 'palmiers-loin', 'maison-terre'],
    ['maison-terre', 'tentes', 'felouque', 'colonnettes'],
  ],
  [
    [90, 200, 150, 0.12],
    [60, 180, 170, 0.14],
    [255, 170, 90, 0.12],
  ],
);

export const THEME_SOUK = desert(
  SOUK,
  [
    [80, 1300, 92, 'etal', 'jarres', '-etal', 'dattier', 'charrette'],
    [1320, 2260, 96, 'etal', 'amplis-sable', 'miroir-or', '-etal', 'jarres'],
    // En vol, tout défile : de grands objets, bien espacés.
    [2420, 4320, 170, 'etal', 'dattier', '-etal', 'colonne-peinte'],
    [4340, 5860, 170, 'etal', 'jarres', '-dattier', 'charrette'],
    [5880, 7240, 170, 'colonne-peinte', 'etal', 'vasque', '-etal'],
    [7360, 8180, 92, 'etal', 'jarres', 'vasque', '-etal'],
    [8200, SOUK.longueur, 94, 'amplis-sable', 'etal', 'vasque', 'miroir-or', '-etal'],
  ],
  [
    ['tour-terre', 'maison-terre', 'palmiers-loin', 'tour-terre', 'maison-terre'],
    ['maison-terre', 'tentes', 'maison-terre'],
  ],
  [
    [255, 160, 70, 0.12],
    [240, 120, 50, 0.16],
    [200, 80, 60, 0.18],
    [120, 60, 110, 0.22],
  ],
);

export const THEME_TEMPLE = desert(
  TEMPLE,
  [
    [80, 1390, 86, 'colonne-peinte', 'statue-cobaye', 'vasque', '-colonne-peinte', 'obelisque'],
    [1420, 2010, 92, 'colonne-peinte', 'amplis-sable', 'autel', 'colonne-peinte'],
    [2040, 3220, 84, 'torche-colonne', 'colonne-peinte', 'colonnes-cassees', '-statue-cobaye'],
    [3240, 3900, 92, 'batterie-or', 'colonne-peinte', 'amplis-sable', 'vasque'],
    [3940, 5920, 84, 'colonne-peinte', 'obelisque', 'autel', 'colonne-peinte', '-statue-cobaye'],
    [5960, TEMPLE.longueur, 90, 'statue-cobaye', 'vasque', 'colonne-peinte', '-amplis-sable'],
  ],
  [
    ['porte-ruine', 'tete-geante', 'pyramide-loin', 'porte-ruine'],
    ['colonnettes', 'arche-sable', 'colonnettes'],
  ],
  [
    [255, 140, 60, 0.12],
    [210, 90, 60, 0.16],
    [130, 60, 110, 0.2],
  ],
  DEDANS,
);

export const THEME_TOMBEAU = desert(
  TOMBEAU,
  [
    [80, 1400, 86, 'torche-colonne', 'sarcophage', 'colonne-peinte', '-jarres', 'sarcophage'],
    [1430, 2040, 92, 'amplis-sable', 'torche-colonne', 'sarcophage', 'autel'],
    [2080, 3280, 84, 'sarcophage', 'torche-colonne', 'colonne-peinte', '-sarcophage', 'jarres'],
    [3300, 3920, 92, 'batterie-or', 'torche-colonne', 'amplis-sable', 'sarcophage'],
    [3960, 6060, 84, 'colonne-peinte', 'sarcophage', 'torche-colonne', 'autel', '-sarcophage'],
    [6100, TOMBEAU.longueur, 90, 'torche-colonne', 'sarcophage', 'amplis-sable', 'sarcophage'],
  ],
  [
    ['porte-ruine', 'tete-geante', 'porte-ruine'],
    ['colonnettes', 'colonnettes'],
  ],
  [
    [30, 60, 90, 0.3],
    [20, 80, 80, 0.32],
    [60, 40, 90, 0.32],
  ],
  {
    ...DEDANS,
    // Loin des torches, on n'y voit plus rien.
    nuits: [
      { x: 2040, l: 1140 },
      { x: 4000, l: 1700 },
    ],
  },
);

export const THEME_FLEUVE = desert(
  FLEUVE,
  [
    [80, 1420, 80, 'papyrus', 'dattier', 'obelisque', '-papyrus', 'jarres'],
    [1450, 2060, 92, 'amplis-sable', 'papyrus', 'statue-cobaye', 'dattier'],
    [2080, 3280, 80, 'dattier', 'papyrus', 'colonne-peinte', '-papyrus', 'charrette'],
    [3300, 3920, 92, 'batterie-or', 'dattier', 'amplis-sable', 'papyrus'],
    [3940, 6020, 80, 'papyrus', 'obelisque', '-dattier', 'papyrus', 'jarres', 'dattier'],
    [6060, FLEUVE.longueur, 90, 'papyrus', 'statue-cobaye', 'amplis-sable', '-papyrus', 'vasque'],
  ],
  [
    ['felouque', 'pyramide-loin', 'felouque', 'palmiers-loin'],
    ['felouque', 'maison-terre', 'colonnettes'],
  ],
  [
    [255, 150, 80, 0.1],
    [230, 90, 80, 0.16],
    [110, 60, 120, 0.2],
  ],
);

export const THEME_TRESOR = desert(
  TRESOR,
  [
    [80, 1420, 84, 'tas-or', 'coffre-or', 'miroir-or', 'sarcophage', '-tas-or', 'vasque'],
    [1450, 2060, 92, 'amplis-sable', 'tas-or', 'guitare-or', 'coffre-or'],
    [2080, 3300, 80, 'statue-cobaye', 'tas-or', 'vasque', '-coffre-or', 'miroir-or', 'tas-or'],
    [3340, 3920, 90, 'batterie-or', 'tas-or', 'amplis-sable', 'guitare-or'],
    [3960, 6080, 80, 'coffre-or', 'vasque', 'tas-or', 'statue-cobaye', '-miroir-or', 'tas-or'],
    [6120, TRESOR.longueur, 84, 'tas-or', 'vasque', 'coffre-or', 'amplis-sable', 'statue-cobaye'],
  ],
  [
    ['tete-geante', 'porte-ruine', 'tete-geante'],
    ['colonnettes', 'colonnettes'],
  ],
  [
    [120, 70, 10, 0.24],
    [140, 90, 20, 0.22],
    [90, 50, 60, 0.26],
  ],
  DEDANS,
);

export const THEME_PYRAMIDE = desert(
  PYRAMIDE,
  [
    [80, 1420, 86, 'obelisque', 'statue-cobaye', 'vasque', '-colonne-peinte', 'torche-colonne'],
    [1460, 2060, 94, 'amplis-sable', 'sarcophage', 'batterie-or', 'torche-colonne'],
    [2080, 3300, 84, 'colonne-peinte', 'torche-colonne', 'autel', '-sarcophage', 'vasque'],
    [3330, 3940, 94, 'amplis-sable', 'guitare-or', 'colonne-peinte', 'tas-or'],
    [3980, 7760, 84, 'torche-colonne', 'statue-cobaye', 'colonne-peinte', '-autel', 'vasque'],
    [7800, PYRAMIDE.longueur, 90, 'amplis-sable', 'vasque', 'statue-cobaye', '-amplis-sable'],
  ],
  [
    ['pyramide-loin', 'porte-ruine', 'tete-geante', 'pyramide-loin'],
    ['colonnettes', 'arche-sable', 'colonnettes'],
  ],
  [
    [60, 50, 130, 0.2],
    [90, 50, 120, 0.22],
    [180, 80, 40, 0.18],
  ],
);
