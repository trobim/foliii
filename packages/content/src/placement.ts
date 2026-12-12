/**
 * Placement libre des objets de la ferme (décision de Fabio, 12 décembre 2026).
 * Règle pour un enfant : « Appuie longtemps sur un objet, glisse-le sur une case libre,
 * lâche : il reste là. »
 *
 * Repère (le même que CHEMIN dans apps/web/src/scene/plan.ts) : l'île fait 8 × 8 cases d'une
 * unité ; colonne i et rangée j de 0 à 7, centre de case x = i − 3,5, z = j − 3,5. La case
 * (0, 0) est au fond à gauche (cabane), la case (7, 7) devant à droite.
 */
import type { AchatId } from './marche';

export const GRILLE = { colonnes: 8, rangees: 8 } as const;

/** Une case de la grille : [i, j]. */
export type CaseGrille = readonly [number, number];

/**
 * Cases où l'on ne pose jamais rien. Calculées une fois (12 décembre 2026) à partir de
 * apps/web/src/scene/plan.ts et marchePlan.ts : une case est interdite dès que l'élément
 * déborde dessus (bord contre bord ne compte pas). Si la scène bouge ces éléments, recalculer.
 */
export const CASES_INTERDITES: readonly CaseGrille[] = [
  // Cabane : RECT_CABANE = x de −3,95 à −1,05, z de −4,1 à −1,6 → i 0 à 2, j 0 à 2.
  // L'annexe (ANNEXE, x de −1,6 à −1,0, z de −3,76 à −2,84) tombe en (2, 0) et (2, 1) : déjà pris.
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  // Nid : NID = cercle de centre (−0,15 ; −2,35), rayon 0,95 → i 3 et 4, j 0 à 2
  // (il touche aussi (2, 1) et (2, 2), déjà pris par la cabane ; pas (2, 0)).
  [3, 0],
  [4, 0],
  [3, 1],
  [4, 1],
  [3, 2],
  [4, 2],
  // Chemin : CHEMIN, tel quel. Son dernier pavé (4, 7) est aussi la case devant le portillon
  // (PORTILLON, x de 0 à 0,96 sur la clôture z = 3,85). Le parvis des villageois (PARVIS,
  // z ≥ 3,85) est hors de la clôture : aucune autre case de la grille. Le premier pavé, (1, 2),
  // est déjà sous la cabane.
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [1, 7],
  [2, 7],
  [3, 7],
  [4, 7],
  // Piquou le cactus : CACTUS = (−3,15 ; 0,75), rayon 0,6 (OBSTACLES) → (0, 4), (1, 4), (0, 5),
  // (1, 5) ; les cases (1, 4) et (1, 5) sont déjà sur le chemin.
  [0, 4],
  [0, 5],
];

export type ObjetId = 'foin' | 'gamelle' | 'biberon' | 'mangeoire' | 'abreuvoir';

export interface ObjetDeplacable {
  id: ObjetId;
  /** Taille en cases : largeur selon i (x), profondeur selon j (z). */
  taille: { largeur: number; profondeur: number };
  /** Case de départ du coin haut-gauche de l'objet (plus petits i et j qu'il occupe). */
  caseDepart: { i: number; j: number };
  /** Objets de départ que cet achat remplace (ils disparaissent à l'achat). */
  remplace?: readonly ObjetId[];
  /** Achat (id d'ACHATS) qui fait apparaître l'objet ; sans achat, l'objet est là dès le début. */
  achat?: AchatId;
  /** Consigne visuelle courte (style « jouet en feutrine », skill style-foliii). */
  visuel: string;
}

/**
 * Les objets qu'on peut déplacer (J3). Ils partent au coin repas, au fond à droite :
 * foin (6, 1) et gamelle (5, 2) à côté ; biberon (5, 0) contre la clôture du fond.
 * La mangeoire prend la case du foin et sa voisine de gauche, (5, 1) et (6, 1) ; l'abreuvoir
 * prend la case du biberon. Le nid et la cabane ne bougent pas dans cette version ; les futures
 * cachettes et jouets (J6) s'ajouteront ici.
 */
export const OBJETS_DEPLACABLES: readonly ObjetDeplacable[] = [
  {
    id: 'foin',
    taille: { largeur: 1, profondeur: 1 },
    // Ancienne position FOIN (x 2,6 ; z −2,05).
    caseDepart: { i: 6, j: 1 },
    visuel:
      'Petite botte de foin basse, tient dans une case : feutre vert-jaune, une ficelle rouge.',
  },
  {
    id: 'gamelle',
    taille: { largeur: 1, profondeur: 1 },
    // Ancienne position GAMELLE (x 1,65 ; z −1,85).
    caseDepart: { i: 5, j: 2 },
    visuel: 'Gamelle ronde en feutre terracotta, granulés et un bout de carotte dedans.',
  },
  {
    id: 'biberon',
    taille: { largeur: 1, profondeur: 1 },
    // Ancienne position BIBERON (x 1,5 ; z −3,72), contre la clôture du fond.
    caseDepart: { i: 5, j: 0 },
    visuel: 'Petit biberon bleu ciel sur un poteau en bois, goutte d’eau au bout de la tétine.',
  },
  {
    id: 'mangeoire',
    taille: { largeur: 2, profondeur: 1 },
    // Cases (5, 1) et (6, 1) : celle du foin et sa voisine libre (ancienne MANGEOIRE x 2,15).
    caseDepart: { i: 5, j: 1 },
    remplace: ['foin', 'gamelle'],
    achat: 'mangeoire',
    visuel:
      'Auge longue en bois clair (deux cases), pleine de foin vert tendre, carottes qui dépassent.',
  },
  {
    id: 'abreuvoir',
    taille: { largeur: 1, profondeur: 1 },
    // Case du biberon.
    caseDepart: { i: 5, j: 0 },
    remplace: ['biberon'],
    achat: 'abreuvoir',
    visuel: 'Bouteille d’eau bleu ciel retournée sur un socle en bois rond, bol en dessous.',
  },
];

/** Réglages du geste de déplacement. */
export const PLACEMENT = {
  /** Durée de l'appui long qui soulève un objet (millisecondes). */
  appuiLongMs: 450,
} as const;

/** Textes du placement (70 caractères au plus, sans émoji). */
export const TEXTES_PLACEMENT = {
  /** Bulle de Piquou, une seule fois, au premier essai. */
  astuce: 'Appui long pour déplacer.',
  /** L'objet est posé sur sa nouvelle case. */
  pose: 'Hop, posé ! Ça te plaît comme ça ?',
  /** Lâché sur une case prise : l'objet revient à sa place. */
  refuse: 'Pas de place ici ! Essaie une case verte.',
} as const;
