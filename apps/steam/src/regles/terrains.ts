import { MONDE } from './reglages';
import { Route, type Point } from './route';
import type { GenreMachine } from './types';

export type NomTerrain = 'village' | 'ciel' | 'serre';
/** Un monde : sa route, lue sur le dessin, et où se construit chaque machine. */
export interface Terrain {
  readonly nom: NomTerrain;
  readonly route: Route;
  readonly depart: Point;
  /** La tour d'abord : les autres se montrent quand elle est debout. */
  readonly machines: readonly (Point & { readonly genre: GenreMachine })[];
}
const p = (x: number, y: number): Point => ({ x, y });

const ROUTE_VILLAGE = [
  p(1660, -80),
  p(1640, 90),
  p(1450, 235),
  p(1190, 335),
  p(1075, 480),
  p(1170, 630),
  p(1420, 715),
  p(1630, 820),
  p(1660, 985),
  p(1530, 1110),
  p(1376, 1180),
];
const MACHINES_VILLAGE = [
  { genre: 'tour', x: 1350, y: 505 },
  { genre: 'theiere', x: 1405, y: 960 },
  { genre: 'atelier', x: 1105, y: 1190 },
  { genre: 'eclair', x: 1140, y: 900 },
] as const;
/** Le dessin du ciel a la même voie que le village, retournée. */
const retourner = <T extends Point>(q: T): T => ({ ...q, x: MONDE.largeur - q.x });

/** Dans l'ordre du voyage ; après le dernier, on recommence. */
export const TERRAINS: readonly Terrain[] = [
  {
    nom: 'village',
    route: new Route(ROUTE_VILLAGE),
    depart: p(1376, 1000),
    machines: MACHINES_VILLAGE,
  },
  {
    nom: 'ciel',
    route: new Route(ROUTE_VILLAGE.map(retourner)),
    depart: p(1376, 1000),
    machines: MACHINES_VILLAGE.map(retourner),
  },
  {
    nom: 'serre',
    route: new Route([
      p(1376, -80),
      p(1360, 90),
      p(1155, 200),
      p(1075, 360),
      p(1180, 500),
      p(1450, 540),
      p(1660, 630),
      p(1680, 790),
      p(1500, 890),
      p(1245, 930),
      p(1120, 1040),
      p(1210, 1150),
      p(1376, 1190),
    ]),
    depart: p(1400, 1040),
    machines: [
      { genre: 'tour', x: 1480, y: 712 },
      { genre: 'theiere', x: 1180, y: 725 },
      { genre: 'atelier', x: 1650, y: 1235 },
      { genre: 'eclair', x: 1620, y: 1030 },
    ],
  },
];
export const PAR_MONDE = 5;
export const NB_MONDES = TERRAINS.length;
/** Le numéro du monde d'un niveau, en comptant tous les tours. */
export const mondeDe = (niveau: number): number => Math.floor((niveau - 1) / PAR_MONDE);
export const terrainDe = (niveau: number): Terrain => TERRAINS[mondeDe(niveau) % NB_MONDES]!;
