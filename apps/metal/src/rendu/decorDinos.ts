import {
  CASCADE,
  CAVALCADE,
  CRATERE,
  FALAISE,
  FOUGERES,
  GEYSERS,
  GOUDRON,
  NIDS,
  SOL,
  type Niveau,
} from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';
import { taille } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
/** Une partie du niveau : d'où, jusqu'où, un objet tous les combien de pixels, et lesquels. */
type Partie = [de: number, a: number, pas: number, ...noms: Nom[]];

/** Tous les niveaux des dinosaures partagent leurs dessins ; chacun a ses lieux et ses lumières. */
function prehistoire(
  n: Niveau,
  parties: Partie[],
  loin: [grands: NomSprite[], petits: NomSprite[]],
  ambiances: Theme['ambiances'],
  o: Partial<Theme> = {},
): Theme {
  // Rien au-dessus d'un trou ni devant un geyser : ils doivent sauter aux yeux.
  const jets = [...(n.souffles ?? []), ...(n.flammes ?? []).map((f) => f.x)];
  const trous = [...n.boue, ...jets.map((x) => ({ x: x - 16, l: 32 }))];
  return {
    lointains: [
      {
        nom: 'jungle-loin',
        vitesse: 0.2,
        y: SOL + 4 - taille('jungle-loin').h,
        decalage: n.longueur % 500,
      },
    ],
    sol: { nom: 'sol-dinos', dessus: 33 },
    passerelle: { nom: 'dalle-lianes', dessus: 72, coupe: 60, suspendue: true },
    barricade: 'barricade-os',
    flaque: ['#4a3a10', '#8a7a28', '#d8cc6a'],
    wagon: 'ile-mousse',
    pendu: 'oeuf-tombe',
    neige: false,
    chauvesSouris: false,
    prehistoire: true,
    ambiances,
    milieu: [
      ...semer(loin[0], 128, SOL - 20, n.longueur * 0.55, 40),
      ...semer(loin[1], 92, SOL - 8, n.longueur * 0.55, 96),
    ],
    proche: parties.flatMap(([de, a, pas, ...noms]) => remplir(trous, de, a, pas, ...noms)),
    avant: semer(['avant-palme', 'avant-lianes'], 700, 0, n.longueur * 1.6, 260),
    ...o,
  };
}
/** De la vraie lave, comme au volcan. */
const LAVE: Theme['flaque'] = ['#8a2410', '#ff7a1c', '#fff0a8'];
const CENDRE: Theme['sol'] = { nom: 'sol-cendre', dessus: 33 };

export const THEME_FOUGERES = prehistoire(
  FOUGERES,
  [
    [80, 1400, 74, 'fougere-geante', 'fleurs', 'palmier', '-petites-fougeres', 'rochers-mousse'],
    [1420, 2060, 86, 'amplis', 'fougere-geante', 'batterie-os', '-palmier'],
    [2080, 3060, 70, 'champignon', 'fleurs', '-fougere-geante', 'tronc', 'petites-fougeres'],
    [3080, 3720, 86, 'totem-carotte', 'amplis-jungle', 'fleurs', '-fougere-geante'],
    [3740, 5600, 74, 'palmier', 'coquille-cassee', 'fougere-geante', '-champignon', 'fleurs'],
    [5620, FOUGERES.longueur, 84, 'amplis', 'torche-os', 'totem-carotte', '-palmier'],
  ],
  [
    ['palmeraie', 'arche-roche', 'palmeraie', 'champignon', 'palmeraie'],
    ['diplo-poireau', 'petites-fougeres', 'rochers-mousse', 'petites-fougeres'],
  ],
  [
    { x: 0, c: [60, 140, 60, 0.2] },
    { x: 1900, c: [60, 140, 60, 0.2] },
    { x: 2400, c: [230, 110, 40, 0.2] },
    { x: 3000, c: [230, 110, 40, 0.2] },
    { x: 3700, c: [20, 110, 90, 0.28] },
    { x: 5000, c: [20, 110, 90, 0.28] },
    { x: 5600, c: [150, 40, 90, 0.26] },
  ],
);

export const THEME_NIDS = prehistoire(
  NIDS,
  [
    [80, 1440, 74, 'nid', 'fougere-geante', 'coquille-cassee', 'palmier', '-nid', 'fleurs'],
    [1460, 2060, 84, 'nid', 'amplis-jungle', 'arche-cotes', 'coquille-cassee'],
    [2080, 3300, 72, 'nid', 'nid', 'roche-fossile', '-coquille-cassee', 'fougere-geante', 'fleurs'],
    [3340, 3960, 84, 'arche-cotes', 'nid', 'amplis', 'tour-guet'],
    [3980, 5860, 74, 'coquille-cassee', 'nid', 'palmier', '-arche-cotes', 'nid', 'roche-fossile'],
    [5900, NIDS.longueur, 84, 'amplis-jungle', 'nid', 'totem-carotte', 'torche-os'],
  ],
  [
    ['palmeraie', 'diplo-poireau', 'arche-roche', 'palmeraie', 'hutte-feuilles'],
    ['nid', 'petites-fougeres', 'ammonite', 'coquille-cassee'],
  ],
  [
    { x: 0, c: [255, 190, 90, 0.18] },
    { x: 1900, c: [255, 190, 90, 0.18] },
    { x: 2500, c: [90, 130, 50, 0.24] },
    { x: 3300, c: [90, 130, 50, 0.24] },
    { x: 4100, c: [220, 90, 90, 0.2] },
    { x: 5300, c: [220, 90, 90, 0.2] },
    { x: 5900, c: [90, 50, 130, 0.3] },
  ],
);

export const THEME_CASCADE = prehistoire(
  CASCADE,
  [
    [80, 1440, 82, 'chute-eau', 'fougere-geante', 'rochers-mousse', '-palmier', 'fleurs'],
    [1460, 2060, 88, 'amplis', 'chute-eau', 'batterie-os', 'fougere-geante'],
    [2080, 3140, 80, 'chute-eau', 'rochers-mousse', '-fougere-geante', 'mare-roseaux', 'fleurs'],
    [3160, 3860, 88, 'roche-fossile', 'amplis-jungle', 'chute-eau', '-palmier'],
    [3880, 6200, 80, 'fougere-geante', 'chute-eau', 'fleurs', 'rochers-mousse', '-roche-fossile'],
    [6220, CASCADE.longueur, 86, 'chute-eau', 'amplis', 'torche-os', 'chute-eau'],
  ],
  [
    ['chute-eau', 'arche-roche', 'chute-eau', 'palmeraie', 'chute-eau'],
    ['mare-roseaux', 'petites-fougeres', 'diplo-poireau', 'rochers-mousse'],
  ],
  [
    { x: 0, c: [40, 130, 160, 0.26] },
    { x: 1900, c: [40, 130, 160, 0.26] },
    { x: 2400, c: [40, 160, 110, 0.22] },
    { x: 3300, c: [40, 160, 110, 0.22] },
    { x: 4300, c: [90, 90, 190, 0.26] },
    { x: 5500, c: [90, 90, 190, 0.26] },
    { x: 6200, c: [20, 60, 110, 0.38] },
  ],
);

export const THEME_GEYSERS = prehistoire(
  GEYSERS,
  [
    [80, 1480, 80, 'butte-fumante', 'ambre', 'palmier', '-butte-fumante', 'roche-fossile'],
    [1500, 2120, 86, 'amplis-jungle', 'butte-fumante', 'ambre', 'batterie-os'],
    [2140, 3300, 78, 'butte-fumante', 'petit-ambre', 'arbre-brule', '-butte-fumante', 'ambre'],
    [3350, 4020, 86, 'totem-carotte', 'butte-fumante', 'amplis', 'petit-ambre'],
    [4040, 6060, 78, 'butte-fumante', '-palmier', 'ambre', 'butte-fumante', 'roche-fossile'],
    [6100, GEYSERS.longueur, 84, 'amplis-jungle', 'ambre', 'butte-fumante', 'torche-os'],
  ],
  [
    ['arche-roche', 'butte-fumante', 'palmeraie', 'arche-roche', 'butte-fumante'],
    ['mare-roseaux', 'butte-fumante', 'ammonite', 'petit-ambre'],
  ],
  [
    { x: 0, c: [230, 170, 30, 0.22] },
    { x: 1900, c: [230, 170, 30, 0.22] },
    { x: 2400, c: [30, 140, 150, 0.26] },
    { x: 3400, c: [30, 140, 150, 0.26] },
    { x: 4200, c: [230, 90, 130, 0.22] },
    { x: 5500, c: [230, 90, 130, 0.22] },
    { x: 6100, c: [150, 80, 10, 0.32] },
  ],
  // Des sources de soufre : jaunes, pour ne pas les confondre avec l'eau bleue qui aide.
  { flaque: ['#6a5210', '#d8b428', '#fff4a8'] },
);

export const THEME_CAVALCADE = prehistoire(
  CAVALCADE,
  [
    [80, 1300, 80, 'palmier', 'arche-cotes', 'tour-guet', '-fleurs', 'chariot-mais'],
    [1320, 2260, 86, 'amplis', 'hutte-feuilles', 'torche-os', 'chariot-mais', 'tour-guet'],
    // Au galop, tout défile : de grands objets, bien espacés.
    [2340, 4300, 150, 'arche-cotes', 'palmier', 'totem-carotte', '-palmier', 'roche-fossile'],
    [4320, 5800, 150, 'pic-lave', 'arche-cotes', 'arbre-brule', 'ambre'],
    [5820, 7160, 150, 'arche-cotes', 'palmier', 'pic-lave', 'tour-guet'],
    [7280, 8100, 82, 'hutte-feuilles', 'torche-os', 'chariot-mais', 'palmier'],
    [8120, CAVALCADE.longueur, 84, 'amplis-jungle', 'totem-carotte', 'torche-os', 'batterie-os'],
  ],
  [
    ['arche-roche', 'palmeraie', 'diplo-poireau', 'arche-roche', 'palmeraie'],
    ['diplo-poireau', 'rochers-mousse', 'petites-fougeres'],
  ],
  [
    { x: 0, c: [255, 150, 50, 0.2] },
    { x: 2100, c: [255, 150, 50, 0.2] },
    { x: 3200, c: [255, 210, 90, 0.18] },
    { x: 4100, c: [255, 210, 90, 0.18] },
    { x: 4600, c: [170, 40, 40, 0.3] },
    { x: 5700, c: [170, 40, 40, 0.3] },
    { x: 6600, c: [110, 60, 150, 0.28] },
    { x: 8000, c: [110, 60, 150, 0.28] },
  ],
  { flaque: LAVE },
);

export const THEME_FALAISE = prehistoire(
  FALAISE,
  [
    [80, 1320, 80, 'roche-fossile', 'nid', 'tour-guet', '-palmier', 'ammonite'],
    [1350, 2040, 86, 'amplis', 'nid', 'arche-cotes', 'roche-fossile'],
    [2060, 3180, 78, 'nid', 'tour-guet', '-roche-fossile', 'coquille-cassee', 'palmier'],
    [3200, 3920, 86, 'arche-cotes', 'amplis-jungle', 'nid', 'tour-guet'],
    [3940, 6600, 80, 'roche-fossile', 'coquille-cassee', 'tour-guet', 'nid', '-arche-cotes'],
    [6620, FALAISE.longueur, 84, 'nid', 'amplis', 'torche-os', '-nid'],
  ],
  [
    ['arche-roche', 'chute-eau', 'arche-roche', 'palmeraie'],
    ['nid', 'ammonite', 'petites-fougeres', 'rochers-mousse'],
  ],
  [
    { x: 0, c: [240, 120, 60, 0.22] },
    { x: 1900, c: [240, 120, 60, 0.22] },
    { x: 2400, c: [120, 150, 220, 0.24] },
    { x: 3400, c: [120, 150, 220, 0.24] },
    { x: 4300, c: [240, 170, 190, 0.2] },
    { x: 5600, c: [240, 170, 190, 0.2] },
    { x: 6500, c: [90, 20, 90, 0.36] },
  ],
  { wagon: 'os-pont' },
);

export const THEME_GOUDRON = prehistoire(
  GOUDRON,
  [
    [80, 1380, 78, 'petit-ambre', 'arbre-brule', 'flaque-goudron', 'ambre', '-arche-cotes'],
    [1410, 2060, 84, 'amplis-jungle', 'ambre', 'batterie-os', 'torche-os'],
    [2080, 3300, 76, 'ambre', 'flaque-goudron', '-arbre-brule', 'petit-ambre', 'champignon'],
    [3340, 3980, 84, 'arche-cotes', 'torche-os', 'amplis', 'ambre'],
    [4000, 6260, 78, 'arbre-brule', 'petit-ambre', 'champignon', '-flaque-goudron', 'ambre'],
    [6300, GOUDRON.longueur, 82, 'amplis-jungle', 'ambre', 'totem-carotte', 'torche-os'],
  ],
  [
    ['palmeraie', 'champignon', 'arche-roche', 'palmeraie'],
    ['petit-ambre', 'rochers-mousse', 'petites-fougeres', 'ammonite'],
  ],
  [
    { x: 0, c: [20, 30, 70, 0.3] },
    { x: 1900, c: [20, 30, 70, 0.3] },
    { x: 2400, c: [150, 80, 0, 0.26] },
    { x: 3400, c: [150, 80, 0, 0.26] },
    { x: 4300, c: [60, 20, 90, 0.34] },
    { x: 5600, c: [60, 20, 90, 0.34] },
    { x: 6300, c: [110, 50, 10, 0.32] },
  ],
  { flaque: ['#0a0810', '#241c30', '#8a7ab0'], sol: CENDRE },
);

export const THEME_CRATERE = prehistoire(
  CRATERE,
  [
    [80, 1420, 80, 'arbre-brule', 'pic-lave', 'arche-cotes', '-arbre-brule', 'petit-ambre'],
    [1450, 2060, 86, 'amplis', 'pic-lave', 'torche-os', 'batterie-os'],
    [2080, 3220, 78, 'pic-lave', 'arbre-brule', 'ambre', '-pic-lave', 'roche-fossile'],
    [3260, 3960, 86, 'totem-carotte', 'amplis-jungle', 'pic-lave', 'torche-os'],
    [3980, 5460, 82, 'pic-lave', '-arbre-brule', 'arche-cotes', 'arbre-brule'],
    [5480, 7680, 80, 'arche-cotes', 'pic-lave', 'arbre-brule', 'torche-os', '-arche-cotes'],
    [7720, CRATERE.longueur, 84, 'pic-lave', 'amplis', 'arche-cotes', '-amplis-jungle'],
  ],
  [
    ['pic-lave', 'arche-roche', 'arbre-brule', 'pic-lave'],
    ['rochers-mousse', 'ammonite', 'petit-ambre'],
  ],
  [
    { x: 0, c: [120, 30, 20, 0.28] },
    { x: 1900, c: [120, 30, 20, 0.28] },
    { x: 2400, c: [40, 30, 110, 0.32] },
    { x: 3500, c: [40, 30, 110, 0.32] },
    { x: 4100, c: [190, 70, 10, 0.32] },
    { x: 5300, c: [190, 70, 10, 0.32] },
    { x: 6000, c: [70, 20, 80, 0.36] },
    { x: 7300, c: [70, 20, 80, 0.36] },
    { x: 7800, c: [130, 40, 10, 0.32] },
  ],
  { flaque: LAVE, wagon: 'os-pont', sol: CENDRE },
);
