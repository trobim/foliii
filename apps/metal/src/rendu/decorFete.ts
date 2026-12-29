import {
  AUTOS,
  CHAPITEAU,
  MANOIR,
  MIROIRS,
  MONTAGNES,
  ROUE,
  SOL,
  STANDS,
  VOYANCE,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
type Couleur = Theme['ambiances'][number]['c'];

/** Là où l'on se bat, il y a toujours un concert. */
const SCENE: Nom[] = ['amplis-fete', 'lampadaire-fete', 'batterie-fete', 'force', 'amplis-fete'];
const SCENE_DEDANS: Nom[] = ['amplis-fete', 'coffre-magie', 'batterie-fete', 'rideau-fete'];

/**
 * Tous les niveaux de la fête partagent leurs dessins. `quartiers` : ce qu'on longe entre deux
 * arènes, dans l'ordre ; devant une arène, c'est la scène.
 */
function fete(
  n: Niveau,
  quartiers: Nom[][],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  couleurs: Couleur[],
  o: Partial<Theme> = {},
  pas = 94,
): Theme {
  // Rien au-dessus d'un trou, d'un piège ni d'un trampoline : ils doivent sauter aux yeux.
  const pieges = [
    ...(n.ressorts ?? []),
    ...[n.balanciers, n.presses, n.flammes].flatMap((l) => (l ?? []).map((b) => b.x)),
  ];
  const trous = [...n.boue, ...pieges.map((x) => ({ x: x - 18, l: 36 }))];
  const part = n.longueur / couleurs.length;
  const arenes = (n.arenes ?? []).map((a) => a.x);
  const proche = quartiers.flatMap((noms, i) => {
    const de = i === 0 ? 80 : arenes[i - 1]! + 640;
    const a = arenes[i] ?? n.longueur;
    const enVol = n.monture && de < n.monture.a && a > n.monture.de;
    return [
      ...remplir(trous, de, a, enVol ? 170 : pas, ...noms),
      ...(i < arenes.length
        ? remplir(
            trous,
            a + 20,
            a + 620,
            104,
            ...(o.fete === 'manoir' || o.fete === 'cirque' ? SCENE_DEDANS : SCENE),
          )
        : []),
    ];
  });
  return {
    lointains: [
      {
        nom: 'fete-loin',
        vitesse: 0.2,
        y: SOL + 4 - taille('fete-loin').h,
        decalage: n.longueur % 700,
      },
    ],
    sol: { nom: 'sol-fete', dessus: 5 },
    passerelle: { nom: 'auvent', dessus: 2, coupe: 12 },
    barricade: 'barrage-fete',
    flaque: ['#a8420c', '#ff8a24', '#ffd75e'],
    wagon: 'gondole',
    pendu: 'petard',
    neige: false,
    chauvesSouris: false,
    fete: 'dehors',
    ambiances: couleurs.flatMap((c, i) => [
      { x: i * part, c },
      { x: (i + 0.7) * part, c },
    ]),
    milieu: [
      ...semer(loin[0], 190, SOL - 18, n.longueur * 0.55, 40),
      ...semer(loin[1], 150, SOL - 8, n.longueur * 0.55, 120),
    ],
    proche,
    avant: semer(['avant-guirlande'], 900, 0, n.longueur * 1.6, 320),
    ...o,
  };
}

export const THEME_AUTOS = fete(
  AUTOS,
  [
    ['guichet', 'lampadaire-fete', 'chariot-popcorn', 'stand-tir', 'lots', 'lampadaire-fete'],
    ['barbe-papa', 'lampadaire-fete', 'tente-fete', 'force', 'cheval-bois'],
    ['stand-tir', 'lampadaire-fete', 'chariot-popcorn', '-cheval-bois', 'lots', 'guichet'],
    ['lampadaire-fete', 'force', 'barbe-papa', 'tente-fete'],
  ],
  [
    ['piste-autos', 'manege', 'roue-loin', 'piste-autos', 'grand-huit'],
    ['stands-loin', 'stands-loin2'],
  ],
  [
    [255, 150, 70, 0.1],
    [200, 90, 110, 0.12],
    [90, 80, 170, 0.14],
  ],
);

export const THEME_STANDS = fete(
  STANDS,
  [
    ['stand-tir', 'lots', 'barbe-papa', 'lampadaire-fete', 'chariot-popcorn', 'force'],
    ['force', 'stand-tir', 'lampadaire-fete', 'lots', 'barbe-papa'],
    ['chariot-popcorn', 'stand-tir', 'force', 'lampadaire-fete', 'tente-fete', 'lots'],
    ['force', 'podium', 'lampadaire-fete', 'force', 'lots'],
  ],
  [
    ['manege', 'tente-loin', 'toboggan', 'manege', 'chaises'],
    ['stands-loin', 'stands-loin2', 'stands-loin'],
  ],
  [
    [255, 170, 60, 0.12],
    [230, 90, 80, 0.12],
    [110, 70, 160, 0.14],
  ],
);

/** Dans la maison hantée et sous le chapiteau, on ne voit plus la fête : les murs suffisent. */
const DEDANS: Partial<Theme> = { lointains: [], avant: [] };

export const THEME_MANOIR = fete(
  MANOIR,
  [
    ['horloge-fete', 'orgue-fete', 'miroir', 'coffre-magie', '-horloge-fete', 'rideau-fete'],
    ['miroir', 'horloge-fete', 'orgue-fete', 'coffre-magie'],
    ['orgue-fete', 'miroir', 'horloge-fete', 'coffre-magie', '-miroir'],
    ['horloge-fete', 'orgue-fete', 'horloge-fete', 'miroir'],
  ],
  [['maison-monstre'], ['rail-loin']],
  [
    [70, 60, 140, 0.18],
    [40, 110, 100, 0.2],
    [90, 40, 130, 0.22],
  ],
  { ...DEDANS, fete: 'manoir', chauvesSouris: true, milieu: [], nuits: [{ x: 4150, l: 1500 }] },
);

export const THEME_ROUE = fete(
  ROUE,
  [
    ['guichet', 'lampadaire-fete', 'barbe-papa', 'cheval-bois', 'chariot-popcorn'],
    ['lampadaire-fete', 'tente-fete', 'cheval-bois', 'stand-tir'],
    ['guichet', 'lampadaire-fete', '-cheval-bois', 'barbe-papa', 'force', 'lots'],
    ['lampadaire-fete', 'cheval-bois', 'guichet', 'lampadaire-fete'],
  ],
  [
    ['roue-loin', 'chaises', 'roue-loin', 'toboggan'],
    ['stands-loin2', 'stands-loin'],
  ],
  [
    [120, 90, 170, 0.12],
    [60, 110, 160, 0.14],
    [230, 130, 60, 0.12],
  ],
);

export const THEME_MIROIRS = fete(
  MIROIRS,
  [
    ['miroir', 'rideau-fete', '-miroir', 'coffre-magie', 'miroir', 'cheval-bois'],
    ['miroir', '-miroir', 'rideau-fete', 'podium'],
    ['-miroir', 'miroir', 'cheval-bois', 'miroir', 'rideau-fete', 'coffre-magie'],
    ['miroir', 'rideau-fete', '-miroir', 'podium'],
  ],
  [['maison-monstre'], ['rail-loin']],
  [
    [60, 150, 170, 0.16],
    [170, 120, 60, 0.14],
    [60, 90, 170, 0.18],
  ],
  { ...DEDANS, fete: 'manoir', milieu: [] },
);

export const THEME_MONTAGNES = fete(
  MONTAGNES,
  [
    ['guichet', 'lampadaire-fete', 'chariot-popcorn', 'mat-echelle'],
    ['mat-echelle', 'lampadaire-fete', 'tente-fete', 'force', '-mat-echelle', 'stand-tir'],
    ['lampadaire-fete', 'mat-echelle', 'chariot-popcorn', 'guichet'],
    ['lampadaire-fete', 'mat-echelle', 'lots'],
  ],
  [
    ['grand-huit', 'roue-loin', 'grand-huit', 'chaises', 'grand-huit', 'toboggan'],
    ['rail-loin', 'rail-loin', 'stands-loin'],
  ],
  [
    [90, 80, 170, 0.14],
    [200, 90, 80, 0.14],
    [240, 140, 60, 0.12],
    [80, 90, 170, 0.16],
  ],
  { fete: 'rails' },
);

export const THEME_VOYANCE = fete(
  VOYANCE,
  [
    ['roulotte', 'lampadaire-fete', 'coffre-magie', 'tente-fete', 'orgue-fete'],
    ['roulotte', 'lampadaire-fete', 'miroir', 'coffre-magie'],
    ['tente-fete', 'roulotte', 'lampadaire-fete', 'horloge-fete', 'coffre-magie'],
    ['roulotte', 'coffre-magie', 'lampadaire-fete', '-roulotte'],
  ],
  [
    ['tente-loin', 'maison-monstre', 'tente-loin', 'toboggan'],
    ['stands-loin2', 'rail-loin'],
  ],
  [
    [50, 130, 120, 0.18],
    [100, 60, 160, 0.18],
    [40, 110, 130, 0.2],
  ],
  { chauvesSouris: true },
);

export const THEME_CHAPITEAU = fete(
  CHAPITEAU,
  [
    ['rideau-fete', 'podium', 'cercle-feu', 'mat-echelle', 'coffre-magie'],
    ['mat-echelle', 'cercle-feu', 'podium', 'rideau-fete'],
    ['cercle-feu', 'mat-echelle', 'orgue-fete', 'podium', 'rideau-fete', 'coffre-magie'],
    ['rideau-fete', 'podium', 'mat-echelle', 'coffre-magie'],
  ],
  [['tente-loin'], ['rail-loin']],
  [
    [255, 160, 60, 0.12],
    [220, 80, 70, 0.14],
    [255, 120, 40, 0.12],
  ],
  { ...DEDANS, fete: 'cirque', milieu: [] },
);
