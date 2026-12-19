import {
  COTES_FERME,
  EXTENSIONS,
  EMPLACEMENTS_VERGER,
  EXTENSIONS_ACHETABLES,
  bornesGrille,
  type CoteFerme,
  type EmplacementBande,
  type ExtensionId,
  type GenreExtension,
} from '@foliii/content';
import { tailleGrille } from './achats';
import type { CaseFerme, ExtensionsFerme, Ferme } from './types';

/*
 * Extensions de la ferme (Fabio, 13 décembre 2026) : une extension est une bande de terrain
 * ajoutée sur TOUTE la longueur d'un côté (EXTENSIONS de packages/content). La ferme reste un
 * rectangle : la ferme de la cabane (`tailleGrille`, carré de −d à 7 + d) plus les bandes
 * achetées. Une seule clôture autour de l'ensemble, et le placement libre vaut partout dedans.
 *
 * Une extension existe dès que son achat est fait (`ferme.achats`, que même un ancien jeu
 * garde) ; son côté est dans `ferme.extensions`. Relu perdu ou abîmé, il reprend un côté libre
 * (`reparerExtensions`). Sur un même côté, les bandes s'empilent vers l'extérieur dans l'ordre
 * de EXTENSIONS_ACHETABLES (`rang` 0, 1…), EXTENSIONS.parCote au plus.
 */

/** Un rectangle de cases, bornes comprises (repère des poses : i vers la droite, j vers la caméra). */
export interface RectangleCases {
  iMin: number;
  iMax: number;
  jMin: number;
  jMax: number;
}

/** Une bande achetée, avec ses cases. */
export interface BandeFerme extends RectangleCases {
  id: ExtensionId;
  genre: GenreExtension;
  cote: CoteFerme;
  /** 0 : collée à la ferme de la cabane ; 1 : derrière la première, etc. */
  rang: number;
}

/** Nombre de bandes de chaque côté. */
export type BandesParCote = Record<CoteFerme, number>;

/** Vrai si c'est un des 4 côtés de la ferme. */
export const estCoteFerme = (x: unknown): x is CoteFerme =>
  typeof x === 'string' && (COTES_FERME as readonly string[]).includes(x);

/** Vrai si cet id d'achat est une extension (EXTENSIONS_ACHETABLES). */
export function estExtension(id: string): id is ExtensionId {
  return EXTENSIONS_ACHETABLES.some((e) => e.id === id);
}

/**
 * Les extensions achetées et leur côté, dans l'ordre de EXTENSIONS_ACHETABLES, avec leur rang
 * sur leur côté. Une extension achetée sans côté lisible n'est pas comptée (voir
 * `reparerExtensions`, appelé à la lecture et à l'achat).
 */
export function extensionsDe(
  ferme: Ferme,
): { id: ExtensionId; genre: GenreExtension; cote: CoteFerme; rang: number }[] {
  const parCote: BandesParCote = { gauche: 0, arriere: 0, droite: 0, avant: 0 };
  const res: { id: ExtensionId; genre: GenreExtension; cote: CoteFerme; rang: number }[] = [];
  for (const e of EXTENSIONS_ACHETABLES) {
    const cote = ferme.extensions[e.id]?.cote;
    if (!ferme.achats.includes(e.id) || !estCoteFerme(cote)) continue;
    res.push({ id: e.id, genre: e.genre, cote, rang: parCote[cote]++ });
  }
  return res;
}

/** Nombre de bandes achetées de chaque côté. */
export function bandesParCote(ferme: Ferme): BandesParCote {
  const n: BandesParCote = { gauche: 0, arriere: 0, droite: 0, avant: 0 };
  for (const e of extensionsDe(ferme)) n[e.cote] += 1;
  return n;
}

/**
 * Le rectangle d'une ferme de la cabane de côté `taille` avec ces bandes : de `min − largeur ×
 * bandes à gauche` à `max + largeur × bandes à droite` en i, pareil en j (arrière, avant).
 */
export function rectangleAvec(taille: number, bandes: BandesParCote): RectangleCases {
  const { min, max } = bornesGrille(taille);
  const L = EXTENSIONS.largeur;
  return {
    iMin: min - L * bandes.gauche,
    iMax: max + L * bandes.droite,
    jMin: min - L * bandes.arriere,
    jMax: max + L * bandes.avant,
  };
}

/**
 * Le rectangle de la ferme (cases de pose, bornes comprises) : la ferme de la cabane et toutes
 * les bandes achetées. Pour la scène : le sol, la clôture (autour), l'île et la route.
 */
export function rectangleFerme(ferme: Ferme): RectangleCases {
  return rectangleAvec(tailleGrille(ferme), bandesParCote(ferme));
}

/**
 * Les bandes achetées, avec leurs cases (dans l'ordre de EXTENSIONS_ACHETABLES). Une bande prend
 * toute la longueur de son côté du rectangle (coins compris) : une bande à gauche va de `jMin` à
 * `jMax` du rectangle, une bande devant de `iMin` à `iMax`. Pour la scène (herbe du jardin,
 * panneau, décor par genre) et l'interface.
 */
export function bandesFerme(ferme: Ferme): BandeFerme[] {
  const { min, max } = bornesGrille(tailleGrille(ferme));
  const r = rectangleFerme(ferme);
  const L = EXTENSIONS.largeur;
  return extensionsDe(ferme).map((e) => {
    const loin = L * e.rang;
    switch (e.cote) {
      case 'gauche':
        return { ...e, iMin: min - loin - L, iMax: min - loin - 1, jMin: r.jMin, jMax: r.jMax };
      case 'droite':
        return { ...e, iMin: max + loin + 1, iMax: max + loin + L, jMin: r.jMin, jMax: r.jMax };
      case 'arriere':
        return { ...e, iMin: r.iMin, iMax: r.iMax, jMin: min - loin - L, jMax: min - loin - 1 };
      case 'avant':
        return { ...e, iMin: r.iMin, iMax: r.iMax, jMin: max + loin + 1, jMax: max + loin + L };
    }
  });
}

/**
 * Les côtés où une nouvelle extension peut aller (un panneau par côté), dans l'ordre de
 * COTES_FERME : ceux qui ont moins de EXTENSIONS.parCote bandes.
 */
export function cotesLibres(ferme: Ferme): CoteFerme[] {
  const n = bandesParCote(ferme);
  return COTES_FERME.filter((c) => n[c] < EXTENSIONS.parCote);
}

/**
 * Remet chaque extension achetée sur un côté valide, dans l'ordre de EXTENSIONS_ACHETABLES : un
 * côté lisible et pas plein (EXTENSIONS.parCote) est gardé ; sinon, le premier côté libre,
 * `coteDepart` d'abord. Les extensions pas achetées sont oubliées. Ferme rendue telle quelle si
 * rien ne change.
 */
export function reparerExtensions(ferme: Ferme): Ferme {
  const extensions: ExtensionsFerme = {};
  const n: BandesParCote = { gauche: 0, arriere: 0, droite: 0, avant: 0 };
  for (const e of EXTENSIONS_ACHETABLES) {
    if (!ferme.achats.includes(e.id)) continue;
    const lu = ferme.extensions[e.id]?.cote;
    const libre = (c: CoteFerme) => n[c] < EXTENSIONS.parCote;
    const cote = estCoteFerme(lu) && libre(lu) ? lu : [e.coteDepart, ...COTES_FERME].find(libre);
    // Plus aucun côté libre (impossible avec le contenu actuel) : l'extension attend un côté.
    if (!cote) continue;
    n[cote] += 1;
    extensions[e.id] = { cote };
  }
  const memes = EXTENSIONS_ACHETABLES.every(
    (e) => ferme.extensions[e.id]?.cote === extensions[e.id]?.cote,
  );
  return memes ? ferme : { ...ferme, extensions };
}

/** Les extensions qui ont des cultures (cases réservées dans leur bande). */
export type ExtensionCultivee = Extract<ExtensionId, 'potager' | 'verger'>;

/** Une case réservée aux cultures : la parcelle ou l'arbre n° `index` de cette extension. */
export interface CaseCulture extends CaseFerme {
  extension: ExtensionCultivee;
  index: number;
}

/**
 * La case de la ferme d'un emplacement de bande (cultures.ts de packages/content) : `travers`
 * part du bord collé à la ferme de la cabane vers la clôture, `long` part de la première case du
 * côté de la ferme de la cabane (`bornesGrille`), vers les grands i ou j.
 */
function caseDeBande(
  e: { cote: CoteFerme; rang: number },
  { travers, long }: EmplacementBande,
  min: number,
  max: number,
): CaseFerme {
  const pres = EXTENSIONS.largeur * e.rang + 1 + travers;
  switch (e.cote) {
    case 'gauche':
      return { i: min - pres, j: min + long };
    case 'droite':
      return { i: max + pres, j: min + long };
    case 'arriere':
      return { i: min + long, j: min - pres };
    case 'avant':
      return { i: min + long, j: max + pres };
  }
}

/**
 * Les cases réservées aux parcelles du potager, dans l'ordre de PARCELLES_POTAGER. Seulement si le
 * potager est acheté, avec un côté. Ce sont des murs : on n'y pose aucun objet et on n'y marche pas
 * (placement.ts). Elles suivent leur bande quand la cabane grandit. Pour la scène (où dessiner
 * chaque parcelle) et l'interface (où toucher). Les arbres du verger, eux, sont des objets
 * déplaçables dans leur grand pot (`ARBRES_POTS`, 19 décembre 2026) : leur case est dans la
 * disposition.
 */
export function casesCultures(ferme: Ferme): CaseCulture[] {
  const { min, max } = bornesGrille(tailleGrille(ferme));
  const res: CaseCulture[] = [];
  for (const e of extensionsDe(ferme)) {
    if (e.id !== 'potager') continue;
    const def = EXTENSIONS_ACHETABLES.find((x) => x.id === e.id)!;
    def.emplacements.forEach((emp, index) => {
      res.push({ extension: e.id as ExtensionCultivee, index, ...caseDeBande(e, emp, min, max) });
    });
  }
  return res;
}

/**
 * Le repère de l'arbre n° `n` du verger (coin de son grand pot, EMPLACEMENTS_VERGER[n]) dans la
 * bande du verger, là où il se pose à l'achat (`caseApparition`), dans la ferme de la cabane de
 * côté `taille` (celle de la ferme par défaut) ; `null` sans verger acheté.
 */
export function repereArbre(
  ferme: Ferme,
  n: number,
  taille: number = tailleGrille(ferme),
): CaseFerme | null {
  const { min, max } = bornesGrille(taille);
  const e = extensionsDe(ferme).find((x) => x.id === 'verger');
  const emp = EMPLACEMENTS_VERGER[n];
  if (!e || !emp) return null;
  // Le coin du pot est sa case aux plus petits i et j : à gauche et au fond, la case de bande la
  // plus loin de la ferme (le pot couvre les rangées `travers` et `travers` + 1 de tous les côtés).
  const loin = e.cote === 'gauche' || e.cote === 'arriere' ? 1 : 0;
  return caseDeBande(e, { travers: emp.travers + loin, long: emp.long }, min, max);
}
