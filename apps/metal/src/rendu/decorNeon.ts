import {
  ATELIER,
  AUTOROUTE,
  GRATTECIEL,
  MARCHE,
  METRO,
  RUELLE,
  SOL,
  TOITS,
  TOUR,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
/** Une partie du niveau : d'où, jusqu'où, un objet tous les combien de pixels, et lesquels. */
type Partie = [de: number, a: number, pas: number, ...noms: Nom[]];
type Couleur = Theme['ambiances'][number]['c'];

/** Tous les niveaux de la ville néon partagent leurs dessins ; chacun a ses lieux et ses lumières. */
function ville(
  n: Niveau,
  parties: Partie[],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  couleurs: Couleur[],
  o: Partial<Theme> = {},
): Theme {
  // Rien au-dessus d'un trou, d'une bouche de vapeur ni du courant : ils doivent sauter aux yeux.
  const utiles = [
    ...(n.souffles ?? []),
    ...(n.barrieres ?? []).map((b) => b.x),
    ...(n.presses ?? []).map((b) => b.x),
  ];
  const trous = [...n.boue, ...(n.tapis ?? []), ...utiles.map((x) => ({ x: x - 16, l: 32 }))];
  // Chaque lumière tient un moment, puis se fond dans la suivante.
  const part = n.longueur / couleurs.length;
  return {
    lointains: [
      {
        nom: 'ville-loin',
        vitesse: 0.2,
        y: SOL + 4 - taille('ville-loin').h,
        decalage: n.longueur % 500,
      },
    ],
    sol: { nom: 'sol-neon', dessus: 33 },
    passerelle: { nom: 'passerelle-neon', dessus: 8, coupe: 26, flotte: true },
    barricade: 'barrage-pneus',
    flaque: ['#0c1c3c', '#24508a', '#8ae8ff'],
    wagon: 'fourgon',
    pendu: 'missile',
    neige: false,
    chauvesSouris: false,
    neon: 'sec',
    ambiances: couleurs.flatMap((c, i) => [
      { x: i * part, c },
      { x: (i + 0.7) * part, c },
    ]),
    milieu: [
      ...semer(loin[0], 124, SOL - 20, n.longueur * 0.55, 40),
      ...semer(loin[1], 100, SOL - 8, n.longueur * 0.55, 96),
    ],
    proche: parties.flatMap(([de, a, pas, ...noms]) => remplir(trous, de, a, pas, ...noms)),
    avant: semer(['avant-conduits', 'avant-lanterne'], 700, 0, n.longueur * 1.6, 260),
    ...o,
  };
}

export const THEME_RUELLE = ville(
  RUELLE,
  [
    [80, 1380, 82, 'caisses-ruelle', 'enseigne-chou', 'distributeur', '-scooter', 'climatiseur'],
    [1400, 2020, 92, 'amplis-neon', 'reverbere', 'cabine-jungle', '-scooter'],
    [
      2060,
      3160,
      80,
      'distributeur',
      'caisses-ruelle',
      '-enseigne-chou',
      'banc-plante',
      'reverbere',
    ],
    [3180, 3840, 92, 'cabine-jungle', 'batterie-neon', 'amplis-neon', 'reverbere'],
    [3880, 5660, 82, 'scooter', 'enseigne-chou', 'climatiseur', '-distributeur', 'caisses-ruelle'],
    [5700, RUELLE.longueur, 90, 'amplis-neon', 'reverbere', 'enseigne-chou', '-cabine-jungle'],
  ],
  [
    ['immeuble', 'immeuble-carotte', 'immeuble', 'grue-neon'],
    ['echoppe', 'camion-vole', 'jardinet', 'haut-parleurs'],
  ],
  [
    [20, 60, 140, 0.24],
    [90, 40, 150, 0.26],
    [20, 110, 120, 0.24],
    [130, 40, 90, 0.26],
  ],
  { neon: 'pluie' },
);

export const THEME_TOITS = ville(
  TOITS,
  [
    [80, 1400, 84, 'citerne-toit', 'antennes', 'climatiseur', '-antennes', 'banc-plante'],
    [1420, 2060, 94, 'amplis-neon', 'citerne-toit', 'batterie-neon', 'antennes'],
    [2080, 3220, 82, 'climatiseur', 'enseigne-chou', '-citerne-toit', 'antennes'],
    [3240, 3920, 94, 'cabine-jungle', 'amplis-neon', 'antennes', 'climatiseur'],
    [3960, 5820, 84, 'antennes', 'citerne-toit', '-enseigne-chou', 'climatiseur', 'banc-plante'],
    [5860, TOITS.longueur, 92, 'citerne-toit', 'amplis-neon', '-antennes', 'enseigne-chou'],
  ],
  [
    ['immeuble-carotte', 'tour-anneau', 'immeuble', 'grue-neon'],
    ['camion-vole', 'jardinet', 'haut-parleurs', 'camion-vole'],
  ],
  [
    [20, 80, 160, 0.22],
    [20, 120, 130, 0.22],
    [80, 60, 180, 0.24],
    [160, 80, 30, 0.22],
  ],
);

export const THEME_MARCHE = ville(
  MARCHE,
  [
    [80, 1380, 86, 'stand-ramen', 'distributeur', 'banc-plante', '-stand-ramen', 'reverbere'],
    [1410, 2040, 92, 'amplis-neon', 'stand-ramen', 'enseigne-chou', 'scooter'],
    [2060, 3200, 84, 'caisses-ruelle', 'stand-ramen', 'reverbere', '-scooter', 'distributeur'],
    [3220, 3900, 92, 'stand-ramen', 'batterie-neon', 'amplis-neon', 'banc-plante'],
    [3920, 5900, 84, 'reverbere', 'stand-ramen', '-caisses-ruelle', 'enseigne-chou', 'stand-ramen'],
    [5960, MARCHE.longueur, 90, 'stand-ramen', 'amplis-neon', 'reverbere', '-stand-ramen'],
  ],
  [
    ['immeuble', 'echoppe', 'immeuble-carotte', 'portique-neon'],
    ['echoppe', 'jardinet', 'echoppe', 'haut-parleurs'],
  ],
  [
    [180, 90, 30, 0.22],
    [150, 50, 60, 0.24],
    [40, 90, 110, 0.24],
    [190, 110, 30, 0.24],
  ],
);

export const THEME_METRO = ville(
  METRO,
  [
    [80, 1400, 88, 'tourniquet', 'distributeur', 'banc-plante', '-tourniquet', 'reverbere'],
    [1430, 2040, 92, 'amplis-neon', 'reverbere', 'distributeur', 'caisses-ruelle'],
    [2080, 3280, 84, 'reverbere', 'console-neon', '-distributeur', 'tourniquet', 'climatiseur'],
    [3300, 3920, 92, 'batterie-neon', 'reverbere', 'amplis-neon', 'cabine-jungle'],
    [3960, 6060, 84, 'console-neon', 'reverbere', 'climatiseur', '-tourniquet', 'distributeur'],
    [6100, METRO.longueur, 90, 'reverbere', 'amplis-neon', '-console-neon', 'tourniquet'],
  ],
  [
    ['rame', 'portique-neon', 'rame', 'haut-parleurs'],
    ['rame', 'haut-parleurs', 'jardinet'],
  ],
  [
    [10, 40, 60, 0.42],
    [10, 60, 60, 0.42],
    [50, 30, 90, 0.42],
    [10, 50, 90, 0.44],
  ],
  {
    // On descend l'escalier, et on ne revoit le ciel qu'à la fin.
    tunnels: [{ x: 900, l: METRO.longueur }],
    // Loin des lampes, on n'y voit plus rien.
    nuits: [
      { x: 2020, l: 1160 },
      { x: 4000, l: 1600 },
    ],
  },
);

export const THEME_AUTOROUTE = ville(
  AUTOROUTE,
  [
    [80, 1300, 88, 'reverbere', 'pneus-gyro', 'scooter', '-reverbere', 'distributeur'],
    [1320, 2260, 92, 'amplis-neon', 'reverbere', 'pneus-gyro', 'enseigne-chou'],
    // À fond, tout défile : de grands objets, bien espacés.
    [2420, 4320, 170, 'reverbere', 'pneus-gyro', '-reverbere', 'enseigne-chou'],
    [4340, 5860, 170, 'reverbere', 'antennes', '-reverbere', 'pneus-gyro'],
    [5880, 7240, 170, 'reverbere', 'enseigne-chou', '-reverbere', 'climatiseur'],
    [7360, 8180, 90, 'scooter', 'distributeur', 'reverbere', 'pneus-gyro'],
    [8200, AUTOROUTE.longueur, 92, 'amplis-neon', 'pneus-gyro', 'reverbere', 'batterie-neon'],
  ],
  [
    ['portique-neon', 'immeuble', 'grue-neon', 'portique-neon', 'tour-anneau'],
    ['camion-vole', 'haut-parleurs', 'camion-vole', 'jardinet'],
  ],
  [
    [30, 50, 140, 0.24],
    [110, 50, 140, 0.24],
    [20, 100, 130, 0.22],
    [190, 90, 50, 0.22],
    [220, 130, 60, 0.2],
  ],
);

export const THEME_ATELIER = ville(
  ATELIER,
  [
    [80, 1420, 90, 'bras-robot', 'coffre-robot', 'console-neon', '-bras-robot', 'cuve-navet'],
    [1450, 2060, 94, 'amplis-neon', 'cuve-navet', 'coffre-robot', 'console-neon'],
    [2080, 3280, 86, 'cuve-navet', '-bras-robot', 'coffre-robot', 'console-neon'],
    [3300, 3920, 94, 'batterie-neon', 'cuve-navet', 'amplis-neon', 'bras-robot'],
    [3940, 6020, 86, 'coffre-robot', 'bras-robot', 'cuve-navet', '-console-neon', 'climatiseur'],
    [6060, ATELIER.longueur, 92, 'cuve-navet', 'amplis-neon', '-bras-robot', 'coffre-robot'],
  ],
  [
    ['grue-neon', 'immeuble', 'grue-neon', 'portique-neon'],
    ['camion-vole', 'haut-parleurs', 'camion-vole'],
  ],
  [
    [150, 90, 20, 0.24],
    [40, 110, 70, 0.26],
    [150, 50, 30, 0.26],
    [30, 80, 110, 0.28],
  ],
);

export const THEME_TOUR = ville(
  TOUR,
  [
    [80, 1420, 86, 'amplis-neon', 'reverbere', 'enseigne-chou', '-amplis-neon', 'batterie-neon'],
    [1440, 2060, 94, 'batterie-neon', 'amplis-neon', 'console-neon', 'reverbere'],
    [2080, 3300, 84, 'amplis-neon', 'console-neon', '-enseigne-chou', 'cabine-jungle'],
    [3330, 3920, 94, 'batterie-neon', 'amplis-neon', 'reverbere', 'console-neon'],
    [3960, 6080, 84, 'antennes', 'amplis-neon', '-reverbere', 'batterie-neon', 'enseigne-chou'],
    [6120, TOUR.longueur, 92, 'amplis-neon', 'reverbere', '-amplis-neon', 'enseigne-chou'],
  ],
  [
    ['tour-anneau', 'haut-parleurs', 'immeuble', 'tour-anneau'],
    ['haut-parleurs', 'camion-vole', 'haut-parleurs', 'jardinet'],
  ],
  [
    [120, 30, 150, 0.26],
    [20, 110, 150, 0.26],
    [180, 80, 20, 0.24],
    [90, 30, 160, 0.3],
  ],
);

export const THEME_GRATTECIEL = ville(
  GRATTECIEL,
  [
    [80, 1420, 86, 'antennes', 'jardinet', 'climatiseur', '-citerne-toit', 'banc-plante'],
    [1460, 2060, 94, 'amplis-neon', 'antennes', 'batterie-neon', 'console-neon'],
    [2080, 3300, 84, 'citerne-toit', 'climatiseur', '-antennes', 'banc-plante'],
    [3330, 3940, 94, 'amplis-neon', 'console-neon', 'antennes', 'coffre-robot'],
    [3980, 7760, 84, 'antennes', 'coffre-robot', '-citerne-toit', 'console-neon', 'climatiseur'],
    [7800, GRATTECIEL.longueur, 92, 'amplis-neon', 'antennes', '-amplis-neon', 'console-neon'],
  ],
  [
    ['tour-anneau', 'immeuble-carotte', 'grue-neon', 'immeuble'],
    ['camion-vole', 'jardinet', 'camion-vole', 'haut-parleurs'],
  ],
  [
    [30, 60, 150, 0.22],
    [100, 60, 150, 0.22],
    [200, 110, 80, 0.2],
    [240, 160, 80, 0.2],
  ],
);
