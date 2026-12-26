import { ARBRES, FETE, MAISONS, PETITS, PORT, type NomImage } from '../images';

/** Ce qui se pose d'un côté de la route, et sur quel sol. */
interface Cote {
  readonly sol: NomImage;
  readonly maisons: readonly NomImage[];
  readonly arbres: readonly NomImage[];
  readonly petits: readonly NomImage[];
  /** Plus grand que 1 : les dessins s'espacent (des bateaux, pas une forêt de bateaux). */
  readonly espace?: number;
}
export interface Style {
  readonly gauche: Cote;
  readonly droite: Cote;
  readonly route: NomImage;
  /** Ombre du bord de la route, et son liseré. */
  readonly bord: string;
  readonly lisere: string;
  /** Un client de ce côté a besoin d'un ponton. */
  readonly ponton?: -1 | 1;
}

const deuxCotes = (cote: Cote): Pick<Style, 'gauche' | 'droite'> => ({
  gauche: cote,
  droite: cote,
});
/** La neige et la nuit : le village, dessin pour dessin. */
const comme = (monde: 'neige' | 'nuit'): Cote => ({
  sol: `${monde}-sol`,
  maisons: MAISONS.map((n) => `${monde}-${n}` as const),
  arbres: ARBRES.map((n) => `${monde}-${n}` as const),
  petits: PETITS.filter((n) => monde !== 'nuit' || n !== 'herbes').map(
    (n) => `${monde}-${n}` as const,
  ),
});
const fete: Omit<Cote, 'sol'> = {
  maisons: FETE.maisons.map((n) => `fete-${n}` as const),
  arbres: FETE.arbres.map((n) => `fete-${n}` as const),
  petits: FETE.petits.map((n) => `fete-${n}` as const),
};
const eau = PORT.eau.map((n) => `port-${n}` as const);

/** Les mondes, dans l'ordre du voyage : après le dernier, on revient au premier. */
const STYLES: readonly Style[] = [
  {
    ...deuxCotes({ sol: 'herbe', maisons: MAISONS, arbres: ARBRES, petits: PETITS }),
    route: 'route',
    bord: '66, 84, 24',
    lisere: 'rgba(255, 246, 222, 0.5)',
  },
  {
    gauche: { sol: 'port-eau', maisons: eau, arbres: eau, petits: eau, espace: 2.1 },
    droite: {
      sol: 'port-sol',
      maisons: PORT.maisons.map((n) => `port-${n}` as const),
      arbres: PORT.arbres.map((n) => `port-${n}` as const),
      petits: PORT.petits.map((n) => `port-${n}` as const),
    },
    route: 'port-route',
    bord: '70, 48, 24',
    lisere: 'rgba(255, 214, 160, 0.45)',
    ponton: -1,
  },
  {
    ...deuxCotes(comme('neige')),
    route: 'neige-route',
    bord: '70, 100, 140',
    lisere: 'rgba(255, 255, 255, 0.9)',
  },
  {
    ...deuxCotes(comme('nuit')),
    route: 'nuit-route',
    bord: '6, 14, 44',
    lisere: 'rgba(214, 196, 255, 0.45)',
  },
  {
    gauche: { ...fete, sol: 'fete-sol' },
    droite: { ...fete, sol: 'fete-menthe' },
    route: 'fete-route',
    bord: '150, 60, 110',
    lisere: 'rgba(120, 160, 236, 0.95)',
  },
];
/** Autant de niveaux dans chaque monde. */
export const PAR_MONDE = 5;
export const NB_MONDES = STYLES.length;
export const styleDe = (monde: number): Style =>
  STYLES[((monde % NB_MONDES) + NB_MONDES) % NB_MONDES]!;
/** Le monde d'un niveau, sans jamais redescendre : 0, puis 1 après cinq niveaux, et ainsi de suite. */
export const mondeDe = (niveau: number): number => Math.floor((niveau - 1) / PAR_MONDE);
