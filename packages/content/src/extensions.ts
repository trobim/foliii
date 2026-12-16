/**
 * Extensions de la ferme (décision de Fabio, 13 décembre 2026). Une extension est un terrain
 * ajouté sur TOUTE la longueur d'un côté de la ferme : une bande. La ferme reste un rectangle,
 * avec une seule clôture autour de l'ensemble, et on pose ses objets partout dedans (placement
 * libre). Le joueur choisit le côté en touchant un panneau.
 *
 * Toutes les extensions suivent ce modèle (décision de Fabio) : chacune a un `genre` et ajoute un
 * nid. Dans l'ordre : le jardin des copains (genre 'copains', niveau 5), le potager ('potager',
 * niveau 6) et le verger ('verger', niveau 8). Le potager et le verger ont des cases réservées
 * à leurs cultures (`emplacements`, voir cultures.ts).
 *
 * Repère : celui des poses (placement.ts). La ferme de la cabane va de `min` à `max` en i et en j
 * (`bornesGrille`) ; une bande à gauche ajoute `largeur` colonnes en −i, à droite en +i, à
 * l'arrière (le fond) `largeur` rangées en −j, à l'avant (vers la caméra et le village) en +j.
 * Sur un même côté, les bandes s'empilent vers l'extérieur dans l'ordre de EXTENSIONS_ACHETABLES
 * (`parCote` au plus). Les points fixes posés sur un bord de la ferme (le portillon, sur le bord
 * avant) suivent ce bord quand on l'agrandit.
 */
import type { AchatId } from './marche';
import { EMPLACEMENTS_VERGER, PARCELLES_POTAGER, type EmplacementBande } from './cultures';
import { BORNES_GRILLE_MAX } from './placement';

/** Un côté de la ferme, vu de dessus (fond en haut, caméra en bas). */
export type CoteFerme = 'gauche' | 'arriere' | 'droite' | 'avant';

/** Les 4 côtés, dans l'ordre des panneaux proposés (sens des aiguilles d'une montre). */
export const COTES_FERME: readonly CoteFerme[] = ['gauche', 'arriere', 'droite', 'avant'];

/** Le genre d'une extension (ce qu'on y fait). */
export type GenreExtension = 'copains' | 'potager' | 'verger';

/**
 * Les bandes de terrain.
 * - `largeur` : 4 cases. Assez pour un nid 2 × 2 avec une case de passage tout autour (le 2e nid
 *   y est posé à l'achat), et 4 places de plus ; la ferme reste lisible sur un téléphone (la plus
 *   grande, 14 cases, passe à 18 de ce côté, pas 20).
 * - `parCote` : une seule extension par côté pour l'instant. Les règles savent déjà empiler
 *   (rang 0, 1… vers l'extérieur) : il suffira d'augmenter ce nombre.
 */
export const EXTENSIONS = {
  largeur: 4,
  parCote: 1,
} as const;

/**
 * Terrain à vendre (rendu choisi par Fabio le 13 décembre 2026) : un seul à la fois, sur le
 * premier côté libre (ordre de COTES_FERME). On le montre déjà `TERRAINS_AVANT_NIVEAU` niveaux
 * avant celui de l'achat (cadenas et « Niveau 5 » sur la pancarte), puis avec la pièce et le prix.
 */
export const TERRAINS_AVANT_NIVEAU = 1;

/**
 * Ce qui est écrit sur la pancarte du terrain à vendre (rendu A validé par Fabio le 13 décembre
 * 2026). C'est le TERRAIN qui est à vendre, jamais un cochon d'Inde : la règle « on confie, on ne
 * vend pas » des textes du marché (TEXTES_MARCHE) vise les cochons d'Inde, d'où ce texte à part.
 */
export const PANCARTE_TERRAIN = { titre: 'À VENDRE' } as const;

/** Les achats qui sont des extensions (ACHATS dont `ou` vaut 'extension'). */
export type ExtensionId = Extract<AchatId, 'enclos' | 'potager' | 'verger'>;

/** Ce que la scène et l'interface savent d'une extension achetable. */
export interface ExtensionAchetable {
  /** Id de l'achat (ACHATS) : l'extension existe dès qu'il est fait. */
  id: ExtensionId;
  genre: GenreExtension;
  /** Pastille du panneau. */
  emoji: string;
  /**
   * Côté pris si le joueur n'en choisit pas (ancien jeu) ou si une sauvegarde l'a perdu : à
   * gauche, à l'opposé du village.
   */
  coteDepart: CoteFerme;
  /**
   * Cases réservées aux cultures dans la bande (parcelles du potager, arbres du verger), en
   * coordonnées de bande (cultures.ts). Vide pour le jardin des copains.
   */
  emplacements: readonly EmplacementBande[];
}

/**
 * Les extensions achetables, dans l'ordre où le terrain à vendre les propose (un seul terrain à
 * la fois, sur le premier côté libre). L'id `enclos` est gardé pour les sauvegardes (achat
 * « 2e enclos », puis « pré des copains » de la PR 93, déjà en production).
 */
export const EXTENSIONS_ACHETABLES: readonly ExtensionAchetable[] = [
  { id: 'enclos', genre: 'copains', emoji: '🐹', coteDepart: 'gauche', emplacements: [] },
  {
    id: 'potager',
    genre: 'potager',
    emoji: '🥕',
    coteDepart: 'arriere',
    emplacements: PARCELLES_POTAGER,
  },
  {
    id: 'verger',
    genre: 'verger',
    emoji: '🍎',
    coteDepart: 'droite',
    emplacements: EMPLACEMENTS_VERGER,
  },
];

/** Bandes au plus sur un même côté : `parCote`, sans dépasser le nombre d'extensions. */
const BANDES_MAX_PAR_COTE = Math.min(EXTENSIONS.parCote, EXTENSIONS_ACHETABLES.length);

/**
 * Bornes de toute case de pose lisible dans une sauvegarde : la plus grande ferme (−3 à 10) et
 * toutes ses bandes possibles de chaque côté (−7 à 14 aujourd'hui). packages/protocol
 * (`CaseFermeSchema`) recopie ces nombres ; un test les compare.
 */
export const BORNES_POSES_MAX = {
  min: BORNES_GRILLE_MAX.min - EXTENSIONS.largeur * BANDES_MAX_PAR_COTE,
  max: BORNES_GRILLE_MAX.max + EXTENSIONS.largeur * BANDES_MAX_PAR_COTE,
} as const;
