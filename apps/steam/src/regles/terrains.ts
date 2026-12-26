import { MONDE } from './reglages';
import { Route, type Point } from './route';

export type NomMonde = 'village' | 'ciel' | 'serre';
export type NomTerrain = NomMonde | `${NomMonde}-${'boucle' | 'deux'}`;
/** Un dessin de niveau : sa route (ou ses deux routes), et les carrés où l'on construit. */
export interface Terrain {
  readonly nom: NomTerrain;
  readonly routes: readonly Route[];
  readonly depart: Point;
  readonly places: readonly Point[];
  /** Deux routes à garder : la colonne y est un peu moins forte. De 0 à 1. */
  readonly force: number;
}
type Plan = Omit<Terrain, 'nom' | 'routes' | 'force'> & {
  readonly force?: number;
  readonly routes: readonly (readonly Point[])[];
};
const p = (x: number, y: number): Point => ({ x, y });
const retourner = (q: Point): Point => p(MONDE.largeur - q.x, q.y);
const miroir = (l: readonly Point[]): readonly Point[] => l.map(retourner);
const enMiroir = ({ routes, depart, places }: Plan): Plan => ({
  routes: routes.map(miroir),
  depart: retourner(depart),
  places: miroir(places),
});

// Les plans donnés à Gemini : la route est peinte exactement dessus.
const LACETS: Plan = {
  routes: [
    [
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
    ],
  ],
  depart: p(1376, 1000),
  places: [p(1350, 505), p(1405, 960), p(1570, 500), p(1140, 900), p(1105, 1190)],
};
const LACETS_SERRE: Plan = {
  routes: [
    [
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
    ],
  ],
  depart: p(1400, 1040),
  places: [p(1480, 712), p(1180, 725), p(1350, 345), p(1620, 1030), p(1650, 1235)],
};
/** La route fait le tour d'une grande place. */
const BOUCLE: Plan = {
  routes: [
    [
      p(1690, -80),
      p(1680, 110),
      p(1500, 235),
      p(1230, 265),
      p(1080, 390),
      p(1050, 600),
      p(1060, 840),
      p(1130, 1030),
      p(1260, 1140),
      p(1376, 1190),
    ],
  ],
  depart: p(1450, 1040),
  places: [p(1250, 470), p(1230, 690), p(1450, 440), p(1290, 905), p(1430, 690)],
};
/** Deux routes, qui se rejoignent tôt puis descendent ensemble. */
const GAUCHE_HAUT = [
  p(1080, -80),
  p(1070, 150),
  p(1070, 400),
  p(1160, 610),
  p(1340, 735),
  p(1376, 860),
  p(1376, 1190),
];
const DEUX_HAUT: Plan = {
  force: 0.88,
  routes: [GAUCHE_HAUT, miroir(GAUCHE_HAUT)],
  depart: p(1376, 1000),
  places: [p(1376, 525), p(1180, 880), p(1572, 880), p(1376, 300), p(1175, 1110)],
};
/** Deux routes, qui ne se rejoignent que devant l'usine. */
const GAUCHE_BAS = [
  p(1080, -80),
  p(1065, 200),
  p(1055, 500),
  p(1075, 800),
  p(1200, 1000),
  p(1350, 1080),
  p(1376, 1190),
];
const DEUX_BAS: Plan = {
  force: 0.72,
  routes: [GAUCHE_BAS, miroir(GAUCHE_BAS)],
  depart: p(1376, 950),
  places: [p(1376, 780), p(1272, 540), p(1480, 540), p(1272, 300), p(1480, 300)],
};

/** Là où la route peinte au-dessus du départ (tools/steam/bords.py) ne va pas tout droit. */
const APPROCHES: { readonly [nom in NomTerrain]?: readonly Point[] } = {
  village: [p(1590, -900), p(1590, -440), p(1615, -280)],
  ciel: [p(1620, -900), p(1610, -440), p(1530, -345), p(1350, -260), p(1180, -170)],
};
const terrain = (nom: NomTerrain, plan: Plan): Terrain => ({
  force: 1,
  ...plan,
  nom,
  routes: plan.routes.map((r) => new Route(r, APPROCHES[nom])),
});
/** Dans l'ordre du voyage ; après le dernier, on recommence. */
export const MONDES: readonly NomMonde[] = ['village', 'ciel', 'serre'];
/** Trois dessins par monde, dans l'ordre des mondes. */
export const TERRAINS: readonly Terrain[] = [
  terrain('village', LACETS),
  terrain('village-boucle', BOUCLE),
  terrain('village-deux', DEUX_HAUT),
  terrain('ciel', enMiroir(LACETS)),
  terrain('ciel-boucle', enMiroir(BOUCLE)),
  terrain('ciel-deux', DEUX_BAS),
  terrain('serre', LACETS_SERRE),
  terrain('serre-boucle', BOUCLE),
  terrain('serre-deux', DEUX_HAUT),
];
export const PAR_MONDE = 5;
export const NB_MONDES = MONDES.length;
const DESSINS = TERRAINS.length / NB_MONDES;
/** Le numéro du monde d'un niveau, en comptant tous les tours. */
export const mondeDe = (niveau: number): number => Math.floor((niveau - 1) / PAR_MONDE);
/** Jamais deux fois de suite le même dessin, et un autre départ à chaque tour du voyage. */
export function terrainDe(niveau: number): Terrain {
  const monde = mondeDe(niveau);
  const dessin = (((niveau - 1) % PAR_MONDE) + Math.floor(monde / NB_MONDES)) % DESSINS;
  return TERRAINS[(monde % NB_MONDES) * DESSINS + dessin]!;
}
