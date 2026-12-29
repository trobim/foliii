import { CAVE, CUISINE, GRANGE, SKI, SOL, WESTERN, type Niveau } from '../regles';
import { remplir, semer, type Theme } from './decor';
import type { NomSprite } from './sprites';

type Nom = NomSprite | `-${NomSprite}`;
type Couleur = Theme['ambiances'][number]['c'];

/**
 * Les niveaux ajoutés aux deux premiers mondes. `quartiers` : ce qu'on longe entre deux arènes ;
 * devant une arène, c'est la scène.
 */
function detour(
  n: Niveau,
  ou: NonNullable<Theme['detour']>,
  noms: Pick<Theme, 'barricade' | 'flaque'> &
    Partial<Pick<Theme, 'pendu'>> & { sol: NomSprite; dessus: number },
  scene: Nom[],
  quartiers: Nom[][],
  loin: NomSprite[],
  couleurs: Couleur[],
  o: Partial<Theme> = {},
): Theme {
  const pieges = [...(n.ressorts ?? []), ...(n.flammes ?? []).map((b) => b.x)];
  const trous = [...n.boue, ...pieges.map((x) => ({ x: x - 18, l: 36 }))];
  const part = n.longueur / couleurs.length;
  const arenes = n.arenes.map((a) => a.x);
  const { sol, dessus, ...reste } = noms;
  return {
    lointains: [],
    sol: { nom: sol, dessus },
    // Les planches ont leur dessin à elles (`dessinerPlanche`).
    passerelle: { nom: reste.barricade, dessus: 2, coupe: 12 },
    wagon: reste.barricade,
    pendu: reste.barricade,
    ...reste,
    neige: false,
    chauvesSouris: false,
    detour: ou,
    ambiances: couleurs.flatMap((c, i) => [
      { x: i * part, c },
      { x: (i + 0.7) * part, c },
    ]),
    milieu: semer(loin, 210, SOL - 14, n.longueur * 0.55, 60),
    proche: quartiers.flatMap((liste, i) => [
      ...remplir(trous, i === 0 ? 80 : arenes[i - 1]! + 640, arenes[i] ?? n.longueur, 98, ...liste),
      ...(i < arenes.length
        ? remplir(trous, arenes[i]! + 20, arenes[i]! + 640, 112, ...scene)
        : []),
    ]),
    avant: [],
    ...o,
  };
}

export const THEME_GRANGE = detour(
  GRANGE,
  'grange',
  {
    sol: 'sol-grange',
    dessus: 14,
    barricade: 'barrage-foin',
    flaque: ['#2a1810', '#7a4a26', '#e0a860'],
  },
  [
    'amplis-foin',
    'poutre-lanterne',
    'batterie-foin',
    'foin-poule',
    'amplis-foin',
    'poutre-lanterne',
  ],
  [
    [
      'foin-poule',
      'echelle',
      'brouette-foin',
      'poutre-lanterne',
      'bidon-lait',
      'eolienne',
      'seaux',
    ],
    ['poutre-lanterne', 'brouette-foin', 'foin-poule', 'seaux', 'echelle'],
    [
      'eolienne',
      'bidon-lait',
      'foin-poule',
      'poutre-lanterne',
      '-brouette-foin',
      'echelle',
      'seaux',
    ],
  ],
  ['foin-poule', 'eolienne', 'echelle'],
  [
    [255, 190, 80, 0.1],
    [255, 140, 60, 0.12],
    [180, 80, 60, 0.14],
  ],
);

export const THEME_CAVE = detour(
  CAVE,
  'cave',
  {
    sol: 'sol-cave',
    dessus: 5,
    barricade: 'barrage-cave',
    flaque: ['#1a2a10', '#4a7a1e', '#a6ec3a'],
    pendu: 'racine-pendue',
  },
  ['amplis-cave', 'chaudiere-cave', 'batterie-cave', 'champis-cave', 'amplis-cave', 'bocaux'],
  [
    ['tonneaux-cave', 'champis-cave', 'bocaux', 'caisses-cave', 'chaudiere-cave', '-champis-cave'],
    ['caisses-cave', 'champis-cave', 'tonneaux-cave', 'bocaux', 'chaudiere-cave'],
    ['bocaux', 'champis-cave', '-tonneaux-cave', 'chaudiere-cave', 'caisses-cave', 'champis-cave'],
  ],
  ['tonneaux-cave', 'caisses-cave', 'champis-cave'],
  [
    [90, 120, 60, 0.12],
    [160, 90, 40, 0.12],
    [60, 130, 70, 0.16],
  ],
  { nuits: [{ x: 3560, l: 2500 }] },
);

export const THEME_CUISINE = detour(
  CUISINE,
  'cuisine',
  {
    sol: 'sol-cuisine',
    dessus: 6,
    barricade: 'barrage-cuisine',
    flaque: ['#7a2a0c', '#e87a24', '#ffc85e'],
  },
  ['amplis-cuisine', 'poivrier', 'batterie-cuisine', 'assiettes', 'amplis-cuisine'],
  [
    ['assiettes', 'robinet', 'grille-pain', 'poivrier', 'cuilleres', 'poele'],
    ['poele', 'grille-pain', 'cuilleres', 'robinet', 'poivrier'],
    ['cuilleres', '-robinet', 'assiettes', 'grille-pain', 'poele', 'poivrier'],
  ],
  ['assiettes', 'cuilleres', 'poivrier'],
  [
    [80, 110, 190, 0.12],
    [60, 90, 170, 0.14],
    [120, 100, 190, 0.14],
  ],
);

export const THEME_WESTERN = detour(
  WESTERN,
  'ouest',
  {
    sol: 'sol-ouest',
    dessus: 5,
    barricade: 'barrage-ouest',
    flaque: ['#6a1c0a', '#e8601a', '#ffb84a'],
  },
  ['amplis-ouest', 'chateau-eau', 'batterie-ouest', 'cactus-ouest', 'amplis-ouest'],
  [
    ['cactus-ouest', 'chariot-ouest', 'chapelle', 'abreuvoir', 'chateau-eau'],
    ['chapelle', 'abreuvoir', 'cactus-ouest', 'chariot-ouest'],
    ['chateau-eau', 'chariot-ouest', 'cactus-ouest', 'chapelle', 'abreuvoir', '-cactus-ouest'],
  ],
  ['saloon', 'chapelle', 'saloon', 'chateau-eau'],
  [
    [255, 150, 60, 0.1],
    [255, 100, 50, 0.12],
    [170, 60, 80, 0.14],
  ],
);

export const THEME_SKI = detour(
  SKI,
  'ski',
  {
    sol: 'sol-ski',
    dessus: 9,
    barricade: 'barrage-ski',
    flaque: ['#123a56', '#3f9cc4', '#e8f8ff'],
    pendu: 'pointe-glace',
  },
  ['amplis-ski', 'sapin', 'batterie-ski', 'statue-glace', 'amplis-ski'],
  [
    ['sapin', 'chalet', 'skis', 'telesiege', 'luge', '-sapin'],
    ['sapin', 'telesiege', 'luge', 'statue-glace', 'sapin', 'skis', 'chalet', '-sapin'],
    ['sapin', 'skis', 'telesiege', 'luge', 'chalet'],
  ],
  ['sapin', 'telesiege', 'sapin', 'chalet'],
  [
    [60, 170, 160, 0.1],
    [70, 110, 190, 0.14],
    [60, 190, 140, 0.12],
  ],
  { neige: true },
);
