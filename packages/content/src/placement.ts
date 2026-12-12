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
  // Cabane : rectCabanes() (tous les niveaux, scene/cabaneScene.ts) reste dans i 0 à 2, j 0 à 2.
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [1, 1],
  [2, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  // Devant la porte des cabanes de niveau 2 à 4 (porte devant à gauche, x ≈ −3,3) : (0, 3).
  // On n'y pose rien, pour que la porte ne soit jamais bouchée (voir ACCES_FIXES).
  [0, 3],
  // Boîte aux lettres (J5) : BOITE = (3,4 ; 1,25), rayon 0,42 → i 7, j 4 et 5.
  [7, 4],
  [7, 5],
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

/**
 * Orientation d'un objet : nombre de quarts de tour dans le sens des aiguilles d'une montre, vu
 * de dessus (fond de la ferme en haut, caméra en bas). Aux rotations 1 et 3, largeur et
 * profondeur s'échangent (la mangeoire 2 × 1 devient 1 × 2). En Three.js (axe y vers le haut),
 * c'est rotation.y = −rotation × π/2.
 */
export type Rotation = 0 | 1 | 2 | 3;

/**
 * Côté d'un objet à la rotation 0 : 'avant' = +j (vers la caméra), 'arriere' = −j (vers le fond),
 * 'gauche' = −i, 'droite' = +i. Un quart de tour horaire fait passer avant → gauche → arriere →
 * droite → avant. La case d'accès d'un côté est la case voisine de l'emprise de ce côté-là (une
 * par case de bord : la mangeoire a deux cases d'accès devant et deux derrière).
 */
export type CoteAcces = 'avant' | 'arriere' | 'gauche' | 'droite';

export interface ObjetDeplacable {
  id: ObjetId;
  /** Taille en cases : largeur selon i (x), profondeur selon j (z). */
  taille: { largeur: number; profondeur: number };
  /** Case de départ du coin haut-gauche de l'objet (plus petits i et j qu'il occupe). */
  caseDepart: { i: number; j: number };
  /** Orientation de départ. */
  rotationDepart: Rotation;
  /**
   * Côtés par où un cochon d'Inde mange ou boit, à la rotation 0 (ils tournent avec l'objet).
   * Il suffit d'une case d'accès libre et atteignable.
   */
  acces: readonly CoteAcces[];
  /** Objets de départ que cet achat remplace (ils disparaissent à l'achat). */
  remplace?: readonly ObjetId[];
  /** Achat (id d'ACHATS) qui fait apparaître l'objet ; sans achat, l'objet est là dès le début. */
  achat?: AchatId;
  /** Consigne visuelle courte (style « jouet en feutrine », skill style-foliii). */
  visuel: string;
}

/**
 * Les objets qu'on peut déplacer (J3). Ils partent au coin repas, au fond à droite :
 * gamelle (5, 2) et foin (6, 2) côte à côte ; biberon (5, 0) contre la clôture du fond, bec vers
 * la caméra. La mangeoire prend la case du foin et sa voisine de gauche, (5, 2) et (6, 2) ;
 * l'abreuvoir prend la case du biberon.
 *
 * Pourquoi le foin est en (6, 2) et pas en (6, 1) (rotation et « physique », 12 décembre 2026) :
 * en (6, 1), la case devant le biberon, (5, 1), était enfermée entre le nid, le foin, la gamelle
 * et le biberon, et la mangeoire (5, 1)-(6, 1) la bouchait. Avec la rangée 2, les cases (5, 1),
 * (6, 0), (6, 1), (7, 0), (7, 1) restent reliées au reste de l'enclos par (7, 2) : aucun recoin
 * fermé, et chaque objet garde un accès atteignable avant et après chaque achat.
 *
 * Le nid et la cabane ne bougent pas dans cette version ; les futures cachettes et jouets (J6)
 * s'ajouteront ici.
 */
export const OBJETS_DEPLACABLES: readonly ObjetDeplacable[] = [
  {
    id: 'foin',
    taille: { largeur: 1, profondeur: 1 },
    // Près de l'ancienne position FOIN (x 2,6 ; z −2,05), une rangée plus bas (voir plus haut).
    caseDepart: { i: 6, j: 2 },
    rotationDepart: 0,
    // Le foin se grignote de tous les côtés.
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    visuel:
      'Petite botte de foin basse, tient dans une case : feutre vert-jaune, une ficelle rouge.',
  },
  {
    id: 'gamelle',
    taille: { largeur: 1, profondeur: 1 },
    // Ancienne position GAMELLE (x 1,65 ; z −1,85).
    caseDepart: { i: 5, j: 2 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    visuel: 'Gamelle ronde en feutre terracotta, granulés et un bout de carotte dedans.',
  },
  {
    id: 'biberon',
    taille: { largeur: 1, profondeur: 1 },
    // Ancienne position BIBERON (x 1,5 ; z −3,72), contre la clôture du fond.
    caseDepart: { i: 5, j: 0 },
    rotationDepart: 0,
    // Le bec est devant : la case (5, 1) doit rester libre.
    acces: ['avant'],
    visuel: 'Petit biberon bleu ciel sur un poteau en bois, goutte d’eau au bout de la tétine.',
  },
  {
    id: 'mangeoire',
    taille: { largeur: 2, profondeur: 1 },
    // Cases (5, 2) et (6, 2) : celle du foin et celle de la gamelle (ancienne MANGEOIRE x 2,15).
    caseDepart: { i: 5, j: 2 },
    rotationDepart: 0,
    // Les deux longs côtés.
    acces: ['avant', 'arriere'],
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
    rotationDepart: 0,
    // Le bol est devant.
    acces: ['avant'],
    remplace: ['biberon'],
    achat: 'abreuvoir',
    visuel: 'Bouteille d’eau bleu ciel retournée sur un socle en bois rond, bol en dessous.',
  },
];

/**
 * Points fixes qui doivent rester atteignables par les cochons d'Inde, quoi qu'on pose
 * (« physique » du placement, 12 décembre 2026). Écrits en dur à partir de la scène
 * (apps/web/src/scene/plan.ts, Decor.tsx, DecorModeles.tsx) : si elle bouge, recalculer.
 *
 * Pour savoir si une case est atteignable : remplissage par voisinage 4 directions depuis
 * les cases libres de l'enclos, en traitant comme murs la cabane, le nid, Piquou et tous les
 * objets posés. Les cases du chemin et du portillon sont interdites à la pose mais on y marche.
 */
export const ACCES_FIXES: ReadonlyArray<{
  id: 'porte-cabane' | 'nid' | 'portillon' | 'chemin';
  case: CaseGrille;
}> = [
  // Porte de la cabane : sur la façade +z (vers l'enclos et la caméra), au milieu, x = CABANE.x
  // = −2,5 → i = 1 ; la façade est à z = −1,6 (case j = 2), donc la case devant est (1, 3),
  // premier pavé visible du chemin. Le modèle Meshy est tourné d'un quart de tour (π/2) pour que
  // sa porte regarde l'enclos ; le modèle de secours en code a sa porte en +z ; les captures J3
  // montrent la porte au bout des pavés.
  { id: 'porte-cabane', case: [1, 3] },
  // Cabanes de niveau 2 à 4 (sans rotation) : la porte est devant à gauche, case devant (0, 3).
  { id: 'porte-cabane', case: [0, 3] },
  // Nid : centre (−0,15 ; −2,35) → i 3,35, j 1,15. Case libre voisine la plus proche du centre,
  // côté caméra (là où les parents s'installent) : (3, 3). Loin du coin repas.
  { id: 'nid', case: [3, 3] },
  // Portillon de la barrière du village (x de 0 à 0,96 sur la clôture de devant) : dernier pavé.
  { id: 'portillon', case: [4, 7] },
  // Le chemin, de la porte de la cabane au portillon (le pavé (1, 2) est sous la cabane).
  { id: 'chemin', case: [1, 4] },
  { id: 'chemin', case: [1, 5] },
  { id: 'chemin', case: [1, 6] },
  { id: 'chemin', case: [1, 7] },
  { id: 'chemin', case: [2, 7] },
  { id: 'chemin', case: [3, 7] },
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
  /** Pose ou rotation qui boucherait un accès (objet, porte, nid, chemin) : l'objet revient. */
  bloque: 'Les cochons ne pourraient plus y accéder !',
  /** Bouton pendant que l'objet est soulevé : un quart de tour. */
  tourner: 'Tourner',
  /** Bouton qui valide la pose et sort du mode déplacement. */
  ok: 'OK',
  /** Jeton clavier caché (lecteur d'écran) : ouvre le mode déplacement de l'objet. */
  deplacer: 'Déplacer {nom}',
  /** Noms courts des objets déplaçables. */
  objets: {
    foin: 'Foin',
    gamelle: 'Gamelle',
    biberon: 'Biberon',
    mangeoire: 'Mangeoire',
    abreuvoir: 'Abreuvoir',
  },
} as const;
