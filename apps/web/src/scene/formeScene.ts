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
  type ExtensionId,
} from '@foliii/content';
import {
  bandesFerme,
  creerFerme,
  portillonDe,
  rectangleFerme,
  type BandeFerme,
  type BandesParCote,
  type CaseFerme,
  type ExtensionsFerme,
  type Ferme,
  type RectangleCases,
} from '@foliii/game-core';
import { niveauDeTaille } from './cabaneScene';

/**
 * Nombre de bandes achetées de chaque côté (game-core `bandesParCote`), et, pour une vraie ferme,
 * le côté de chaque extension achetée (`extensions`, comme `ferme.extensions`). Sans
 * `extensions`, les extensions sont prises dans l'ordre de EXTENSIONS_ACHETABLES et rangées sur
 * les côtés dans l'ordre de COTES_FERME (`extensionsDesBandes`) : bon pour la forme, mais le
 * genre de chaque bande (jardin, potager, verger) n'est alors pas le vrai.
 */
export type BandesScene = Readonly<BandesParCote> & {
  readonly extensions?: Readonly<ExtensionsFerme> | undefined;
};

/** Aucune bande : la ferme de la cabane seule. */
export const SANS_BANDES: BandesScene = { gauche: 0, arriere: 0, droite: 0, avant: 0 };

/** Clé courte d'un jeu d'extensions (« enclos:gauche;potager:arriere »), vide sans. */
export const cleExtensions = (e: Readonly<ExtensionsFerme> | undefined): string =>
  EXTENSIONS_ACHETABLES.filter((x) => e?.[x.id])
    .map((x) => `${x.id}:${e![x.id]!.cote}`)
    .join(';');

/** Clé courte d'un jeu de bandes (« g,a,d,av » puis les extensions), pour les caches et les clés React. */
export const cleBandes = (b: BandesScene): string => {
  const ext = cleExtensions(b.extensions);
  return `${b.gauche},${b.arriere},${b.droite},${b.avant}${ext === '' ? '' : `|${ext}`}`;
};

/** Le jeu de bandes d'une clé (`cleBandes`) : l'inverse exact. */
export function bandesDeCle(cle: string): BandesScene {
  const [nombres = '', ext = ''] = cle.split('|');
  const [gauche = 0, arriere = 0, droite = 0, avant = 0] = nombres.split(',').map(Number);
  const b: BandesScene = { gauche, arriere, droite, avant };
  if (ext === '') return b;
  const extensions: ExtensionsFerme = {};
  for (const morceau of ext.split(';')) {
    const [id, cote] = morceau.split(':') as [ExtensionId, CoteFerme];
    extensions[id] = { cote };
  }
  return { ...b, extensions };
}

/**
 * Les bandes d'une vraie ferme : le nombre de chaque côté (`bandesParCote`) et le vrai côté de
 * chaque extension achetée. Pour l'interface (`marcheEnScene`) et la vitrine.
 */
export function bandesDeFerme(ferme: Ferme): BandesScene {
  const b = { ...SANS_BANDES };
  const extensions: ExtensionsFerme = {};
  for (const e of bandesFerme(ferme)) {
    b[e.cote] += 1;
    extensions[e.id] = { cote: e.cote };
  }
  return Object.keys(extensions).length === 0 ? b : { ...b, extensions };
}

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
 * Les achats d'extension et leurs côtés pour ces bandes : les vraies extensions si `bandes` les
 * donne (et qu'elles collent aux nombres de bandes), sinon dans l'ordre de EXTENSIONS_ACHETABLES
 * et de COTES_FERME. Au plus une bande par extension existante : une bande de trop est oubliée,
 * comme le ferait game-core.
 */
export function extensionsDesBandes(bandes: BandesScene): {
  achats: AchatId[];
  extensions: Ferme['extensions'];
} {
  const vraies = extensionsCoherentes(bandes);
  if (vraies) return vraies;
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

/**
 * Les vraies extensions de `bandes` (achats et côtés, ordre de EXTENSIONS_ACHETABLES), si elles
 * donnent exactement ces nombres de bandes par côté ; sinon `null` (on revient à l'ordre).
 */
function extensionsCoherentes(
  bandes: BandesScene,
): { achats: AchatId[]; extensions: Ferme['extensions'] } | null {
  const ext = bandes.extensions;
  if (!ext) return null;
  const achats: AchatId[] = [];
  const extensions: Ferme['extensions'] = {};
  const n = { ...SANS_BANDES };
  for (const e of EXTENSIONS_ACHETABLES) {
    const cote = ext[e.id]?.cote;
    if (!cote || !COTES_FERME.includes(cote)) continue;
    n[cote] += 1;
    achats.push(e.id);
    extensions[e.id] = { cote };
  }
  return COTES_FERME.every((c) => n[c] === bandes[c]) ? { achats, extensions } : null;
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
  /** Clé (« taille|g,a,d,av|extensions ») : même clé, même forme. */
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
