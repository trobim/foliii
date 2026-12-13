import {
  COTES_FERME,
  EXTENSIONS,
  EXTENSIONS_ACHETABLES,
  bornesGrille,
  type CoteFerme,
  type ExtensionId,
  type GenreExtension,
} from '@foliii/content';
import { tailleGrille } from './achats';
import type { ExtensionsFerme, Ferme } from './types';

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
