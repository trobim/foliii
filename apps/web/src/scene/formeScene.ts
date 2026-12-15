/**
 * Forme de la ferme vue par la scène (extensions du 13 décembre 2026, décision de Fabio) : la
 * ferme de la cabane (`taille` : 8, 10, 12 ou 14 cases) plus des bandes de terrain de
 * EXTENSIONS.largeur cases collées sur TOUTE la longueur d'un côté. La ferme reste un rectangle,
 * entouré d'une seule clôture. Module pur (pas de Three.js) : testé seul.
 *
 * Seules les règles de game-core disent où vont les choses (`rectangleFerme`, `portillonDe`,
 * `bandesFerme`) : la scène fabrique une petite ferme qui a cette forme (`fermeDeForme`) et les
 * leur demande. Repère des poses : le centre de la case (i, j) est x = i − 3,5, z = j − 3,5.
 */
import {
  CABANE_NIVEAUX,
  COTES_FERME,
  EXTENSIONS_ACHETABLES,
  type AchatId,
  type CoteFerme,
} from '@foliii/content';
import {
  bandesFerme,
  creerFerme,
  portillonDe,
  rectangleFerme,
  type BandeFerme,
  type BandesParCote,
  type CaseFerme,
  type Ferme,
  type RectangleCases,
} from '@foliii/game-core';
import { niveauDeTaille } from './cabaneScene';

/** Nombre de bandes achetées de chaque côté (game-core `bandesParCote`). */
export type BandesScene = Readonly<BandesParCote>;

/** Aucune bande : la ferme de la cabane seule. */
export const SANS_BANDES: BandesScene = { gauche: 0, arriere: 0, droite: 0, avant: 0 };

/** Clé courte d'un jeu de bandes (« g,a,d,av »), pour les caches et les clés React. */
export const cleBandes = (b: BandesScene): string =>
  `${b.gauche},${b.arriere},${b.droite},${b.avant}`;

/** Vrai si aucune bande n'est achetée. */
export const sansBande = (b: BandesScene): boolean =>
  b.gauche + b.arriere + b.droite + b.avant === 0;

/** Les bandes d'une liste de côtés (un côté cité deux fois : deux bandes). */
export function bandesDesCotes(cotes: readonly CoteFerme[]): BandesScene {
  const b = { ...SANS_BANDES };
  for (const c of cotes) if (COTES_FERME.includes(c)) b[c] += 1;
  return b;
}

/** Un rectangle au sol (unités de la scène). */
export interface Rect {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Le rectangle au sol d'un rectangle de cases (bornes comprises) : x de iMin − 4 à iMax − 3. */
export function rectDeCases(c: RectangleCases): Rect {
  return { xMin: c.iMin - 4, xMax: c.iMax - 3, zMin: c.jMin - 4, zMax: c.jMax - 3 };
}

/**
 * Les achats d'extension et leurs côtés pour ces bandes, dans l'ordre de EXTENSIONS_ACHETABLES
 * et de COTES_FERME. Au plus une bande par extension existante (le contenu en a une : le Jardin
 * des copains) : une bande de trop est oubliée, comme le ferait game-core.
 */
export function extensionsDesBandes(bandes: BandesScene): {
  achats: AchatId[];
  extensions: Ferme['extensions'];
} {
  const achats: AchatId[] = [];
  const extensions: Ferme['extensions'] = {};
  const reste = { ...bandes };
  for (const e of EXTENSIONS_ACHETABLES) {
    const cote = COTES_FERME.find((c) => reste[c] > 0);
    if (!cote) break;
    reste[cote] -= 1;
    achats.push(e.id);
    extensions[e.id] = { cote };
  }
  return { achats, extensions };
}

let fermeVide: Ferme | null = null;

/**
 * Une ferme qui suffit aux règles de forme et de placement de game-core : les évolutions de
 * cabane de la taille `taille`, les extensions de `bandes`, puis `achats` (mangeoire…) et la
 * `disposition` donnée (sinon celle d'une ferme neuve).
 */
export function fermeDeForme(
  taille: number,
  bandes: BandesScene = SANS_BANDES,
  achats: readonly AchatId[] = [],
  disposition?: Ferme['disposition'],
): Ferme {
  fermeVide ??= creerFerme(0);
  const ext = extensionsDesBandes(bandes);
  return {
    ...fermeVide,
    achats: [...CABANE_NIVEAUX.slice(0, niveauDeTaille(taille) - 1), ...ext.achats, ...achats],
    extensions: ext.extensions,
    disposition: { ...(disposition ?? fermeVide.disposition) },
  };
}

/** Ce que la scène doit savoir de la forme de la ferme. */
export interface FormeScene {
  taille: number;
  bandes: BandesScene;
  /** Clé (« taille|g,a,d,av ») : même clé, même forme. */
  cle: string;
  /** Rectangle des cases de pose (game-core `rectangleFerme`), bornes comprises. */
  cases: RectangleCases;
  /** Le même au sol : là où va la clôture (unités de la scène). */
  rect: Rect;
  /** Case du portillon (game-core `portillonDe`) : il suit le bord avant. */
  portillon: CaseFerme;
  /** Les bandes achetées, avec leurs cases (game-core `bandesFerme`). */
  bandesAchetees: readonly BandeFerme[];
}

const FORMES = new Map<string, FormeScene>();

/** La forme d'une ferme de côté `taille` avec ces bandes, calculée une seule fois. */
export function formeDe(taille: number, bandes: BandesScene = SANS_BANDES): FormeScene {
  const cle = `${taille}|${cleBandes(bandes)}`;
  let f = FORMES.get(cle);
  if (!f) {
    const ferme = fermeDeForme(taille, bandes);
    const cases = rectangleFerme(ferme);
    f = {
      taille,
      bandes: { ...bandes },
      cle,
      cases,
      rect: rectDeCases(cases),
      portillon: portillonDe(ferme),
      bandesAchetees: bandesFerme(ferme),
    };
    FORMES.set(cle, f);
  }
  return f;
}
