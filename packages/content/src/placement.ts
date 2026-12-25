/**
 * Placement libre des objets de la ferme (décision de Fabio, 12 décembre 2026).
 * Règle pour un enfant : « Appuie longtemps sur un objet, glisse-le sur une case libre,
 * lâche : il reste là. »
 *
 * Repère des poses : la ferme de départ fait 8 × 8 cases d'une unité (GRILLE) ; colonne i et
 * rangée j de 0 à 7, centre de case x = i − 3,5, z = j − 3,5. La case (0, 0) est au fond à gauche
 * (cabane), la case (7, 7) devant à droite. Quand la ferme grandit (cabane, section 9.1 de
 * docs/game-design.md), ce repère ne bouge pas : la ferme de côté T va de −d à 7 + d, avec
 * d = (T − 8) / 2 (`bornesGrille`). Le décor et les points fixes dépendent du côté
 * (DECOR_PAR_TAILLE, CASES_INTERDITES_PAR_TAILLE, ACCES_FIXES_PAR_TAILLE).
 */
import { traduire } from '@foliii/langues';
import { CABANE_NIVEAUX, FERME_GRILLE, type AchatId } from './marche';

/** La grille de la ferme de départ (8 × 8), au milieu de toutes les fermes plus grandes. */
export const GRILLE = { colonnes: 8, rangees: 8 } as const;

/** Une case de la grille : [i, j]. */
export type CaseGrille = readonly [number, number];

/**
 * Côtés possibles de la ferme : un anneau de cases de plus à chaque achat « Agrandir le terrain »
 * (FERME_GRILLE, CABANE_NIVEAUX : 8, 10, 12, 14). `tailleGrille(ferme)` de game-core donne celui
 * d'une ferme.
 */
export const TAILLES_FERME: readonly number[] = Array.from(
  { length: CABANE_NIVEAUX.length + 1 },
  (_, n) => FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * n,
);

/**
 * Bornes des indices i et j d'une ferme de côté `taille`, dans le repère des poses (décision du
 * 12 décembre 2026, sans migration des poses) : la grille 8 × 8 d'origine (GRILLE) reste au
 * milieu, et chaque anneau ajoute une case de chaque côté. Avec d = (taille − 8) / 2, les cases
 * vont de −d à 7 + d (indices négatifs permis). Une vieille sauvegarde 8 × 8 reste valable telle
 * quelle, et le centre de la case (i, j) est toujours x = i − 3,5, z = j − 3,5.
 */
export function bornesGrille(taille: number): { min: number; max: number } {
  const d = (taille - GRILLE.colonnes) / 2;
  return { min: 0 - d, max: GRILLE.colonnes - 1 + d };
}

/** Bornes de la plus grande ferme : toute case lue dans une sauvegarde doit y tenir (−3 à 10). */
export const BORNES_GRILLE_MAX = bornesGrille(Math.max(...TAILLES_FERME));

/**
 * Le décor fixe d'une ferme, en cases du repère des poses : seul le portillon reste fixe. La
 * cabane se déplace (étape B du placement, 12 décembre 2026 : voir CABANE_PAR_NIVEAU), et le
 * chemin n'est plus du décor : game-core le calcule (`cheminCabane`), de la case devant la porte
 * de la cabane jusqu'au portillon. Le nid, Piquou et la boîte aux lettres se déplacent aussi
 * (« tout se déplace », Fabio, 12 décembre 2026 ; voir OBJETS_DEPLACABLES).
 */
export interface DecorFerme {
  /** Le portillon, au milieu de la clôture de devant : le dernier pavé du chemin. */
  portillon: CaseGrille;
}

/**
 * Décor fixe pour chaque côté de ferme : le portillon en (4, 7 + d), d = (T − 8) / 2. Ces cases
 * viennent du dernier pavé du chemin que posait la scène (`casesDuDecor` de
 * apps/web/src/scene/placementScene.ts, 12 décembre 2026).
 */
export const DECOR_PAR_TAILLE: Readonly<Record<number, DecorFerme>> = {
  8: { portillon: [4, 7] },
  10: { portillon: [4, 8] },
  12: { portillon: [4, 9] },
  14: { portillon: [4, 10] },
};

/** Le décor d'une ferme de côté `taille` (erreur si ce côté n'existe pas). */
export function decorDeTaille(taille: number): DecorFerme {
  const d = DECOR_PAR_TAILLE[taille];
  if (!d) throw new Error(`Taille de ferme inconnue : ${taille}`);
  return d;
}

/**
 * Un point fixe qui doit rester libre et atteignable par les cochons d'Inde : le portillon. La case
 * devant la porte de la cabane n'en est plus un : elle suit la cabane (game-core).
 */
export interface AccesFixe {
  id: 'portillon';
  case: CaseGrille;
}

/**
 * Cases interdites à la pose, pour chaque côté de ferme : le portillon, et rien d'autre de fixe.
 * La cabane (un objet comme les autres) et la case devant sa porte sont vérifiées par game-core.
 */
export const CASES_INTERDITES_PAR_TAILLE: Readonly<Record<number, readonly CaseGrille[]>> =
  Object.fromEntries(TAILLES_FERME.map((t) => [t, [decorDeTaille(t).portillon]]));

/**
 * Points fixes pour chaque côté de ferme : le portillon. Pour savoir si une case est atteignable :
 * remplissage par voisinage 4 directions depuis le portillon, en traitant comme murs tous les
 * objets posés (la cabane, le nid, Piquou et la boîte compris). On marche sur le portillon, on
 * n'y pose rien.
 */
export const ACCES_FIXES_PAR_TAILLE: Readonly<Record<number, readonly AccesFixe[]>> =
  Object.fromEntries(
    TAILLES_FERME.map((t) => [t, [{ id: 'portillon' as const, case: decorDeTaille(t).portillon }]]),
  );

/** Cases interdites de la ferme de départ (8 × 8) : le portillon. */
export const CASES_INTERDITES: readonly CaseGrille[] = CASES_INTERDITES_PAR_TAILLE[8]!;

/**
 * La cabane d'un niveau de terrain (1 à 4 : 1 + nombre d'achats « Agrandir le terrain » faits,
 * CABANE_NIVEAUX), vue par le placement, à la rotation 0 : son emprise en cases (largeur selon i,
 * profondeur selon j) et la case de sa porte, comptée depuis le coin aux plus petits i et j. La
 * porte est sur la façade avant (dernière rangée, dj = profondeur − 1). La case devant la porte
 * (dj + 1, hors de l'emprise) doit rester libre et atteignable ; elle tourne avec la cabane.
 */
export interface CabaneDeNiveau {
  largeur: number;
  profondeur: number;
  porte: { di: number; dj: number };
}

/**
 * Maison en modules (décision de Fabio, 19 décembre 2026, voir maison.ts) : la cabane est la
 * cabane de base, un module 2 × 2 à tous les niveaux. Ce n'est plus elle qui grandit, c'est le
 * terrain ; on lui colle des modules (MODULES_MAISON). Porte ronde au milieu de la façade avant,
 * sur sa case de droite (di = 1, du côté du milieu de la ferme et du portillon, comme l'ancienne
 * porte) : le chemin part vers le portillon sans longer la cabane. On garde une entrée par niveau
 * pour game-core (qui lit encore CABANE_PAR_NIVEAU[niveau − 1]). Avant le 19 décembre : 3 × 3,
 * 4 × 4, 5 × 5, 7 × 6 ; une cabane qui rétrécit libère des cases, rien ne se bouche.
 */
export const CABANE_PAR_NIVEAU: readonly CabaneDeNiveau[] = [
  { largeur: 2, profondeur: 2, porte: { di: 1, dj: 1 } },
  { largeur: 2, profondeur: 2, porte: { di: 1, dj: 1 } },
  { largeur: 2, profondeur: 2, porte: { di: 1, dj: 1 } },
  { largeur: 2, profondeur: 2, porte: { di: 1, dj: 1 } },
];

/**
 * Pose de départ de la cabane dans une ferme de côté `taille` : collée au coin du fond à gauche
 * (coin aux plus petits i et j de la ferme), porte vers la caméra. C'est là qu'était la cabane fixe.
 */
export const CABANE_DEPART_PAR_TAILLE: Readonly<
  Record<number, { i: number; j: number; rotation: Rotation }>
> = Object.fromEntries(
  TAILLES_FERME.map((t) => {
    const { min } = bornesGrille(t);
    return [t, { i: min, j: min, rotation: 0 as Rotation }];
  }),
);

export type ObjetId =
  | 'cabane'
  | 'foin'
  | 'gamelle'
  | 'biberon'
  | 'mangeoire'
  | 'abreuvoir'
  // J6 : les constructions (un objet par achat, même id que l'achat).
  | 'cachetteMaison'
  | 'cachetteFoin'
  | 'jouets'
  | 'tunnel'
  | 'solDoux'
  | 'aireJeu'
  | 'fontaine'
  | 'grandeRoue'
  | 'serre'
  // Nid, Piquou, boîte aux lettres : toujours là, déplaçables.
  | 'nid'
  // Extensions : un nid de plus par extension (jardin des copains, potager, verger).
  | 'nid2'
  | 'nid3'
  | 'nid4'
  // Verger : les arbres, chacun dans son grand pot (Fabio, 19 décembre 2026).
  | ArbrePotId
  // Potager : les bacs, déplaçables (Fabio, 19 décembre 2026).
  | ParcelleId
  // Plantations payantes (19 décembre 2026) : les petits pots et le garde-manger.
  | PotId
  | 'gardeManger'
  | 'piquou'
  | 'boite'
  // Mini-jeu : l'arche de départ de la course.
  | 'course'
  // Petites plantes du décor (« tout se déplace », Fabio, 19 décembre 2026).
  | PlanteId;

/**
 * Les petites plantes du décor de la ferme, déplaçables comme le reste (Fabio, 19 décembre 2026) :
 * fleurs, buissons ronds, familles de champignons. Des objets « légers » (`ObjetDeplacable.plante`) :
 * pas des murs (les cochons d'Inde passent à côté, rien n'est jamais bouché par une plante), on ne
 * pose pas une plante sur un objet, et un objet posé sur une plante la pousse sur la case libre la
 * plus proche (game-core). Dans une ferme plus grande, une plante de la lisière (colonnes et rangées
 * 0, 1, 6 et 7 de la ferme de départ) suit son bord tant que le joueur ne l'a pas déplacée.
 */
export type PlanteId =
  | 'fleur1'
  | 'fleur2'
  | 'fleur3'
  | 'fleur4'
  | 'fleur5'
  | 'fleur6'
  | 'buisson1'
  | 'buisson2'
  | 'buisson3'
  | 'buisson4'
  | 'champignons1'
  | 'champignons2'
  | 'champignons3'
  | 'champignons4';

/**
 * Les arbres du verger, chacun dans un grand pot de 2 × 2 cases (Fabio, 19 décembre 2026 : « les
 * arbres peuvent être déplacés aussi, dans un pot plus large »). L'arbre n° n de la sauvegarde
 * (`ferme.verger[n]`) est `ARBRES_POTS[n]` : il se déplace avec son état et ses fruits. On le pose
 * n'importe où dans la ferme, comme un objet (c'est un mur pour les cochons d'Inde). La liste peut
 * grandir plus tard (plus de grands pots) sans changer de forme.
 */
export type ArbrePotId = 'arbre1' | 'arbre2' | 'arbre3';
export const ARBRES_POTS = ['arbre1', 'arbre2', 'arbre3'] as const satisfies readonly ArbrePotId[];
export const estArbrePot = (id: string): id is ArbrePotId =>
  (ARBRES_POTS as readonly string[]).includes(id);

/**
 * Les petits pots (19 décembre 2026) : 1 × 1 case, à la taille d'un cochon d'Inde. Une plante à la
 * fois, mêmes graines (LEGUMES), mêmes prix et mêmes temps que le potager ; une récolte donne
 * CULTURES.recolteParPot légumes. `pot1` et `pot2` sont offerts dès le départ (POTS_OFFERTS), devant
 * le garde-manger ; `pot3` à `pot6` s'achètent (POTS_ACHETABLES, marche.ts), un par un. Ce sont des
 * murs pour les cochons d'Inde, sans accès exigé (seul le joueur les touche). L'état d'un pot vit
 * dans la sauvegarde sous son id (game-core).
 */
export type PotId = 'pot1' | 'pot2' | 'pot3' | 'pot4' | 'pot5' | 'pot6';
export const POTS = [
  'pot1',
  'pot2',
  'pot3',
  'pot4',
  'pot5',
  'pot6',
] as const satisfies readonly PotId[];
/** Les pots là dès le départ, sans achat (et donnés aux joueurs qui avaient déjà une ferme). */
export const POTS_OFFERTS = ['pot1', 'pot2'] as const satisfies readonly PotId[];
export const estPot = (id: string): id is PotId => (POTS as readonly string[]).includes(id);

/**
 * Les 6 bacs du potager (1 × 1), déplaçables (Fabio, 19 décembre 2026 : « pourquoi je ne peux pas
 * déplacer le potager ? »). Le bac n° n de la sauvegarde (`ferme.potager[n]`) est `PARCELLES[n]` :
 * il se déplace avec ce qui y pousse. À l'achat du potager, il se pose dans la bande à son repère
 * (PARCELLES_POTAGER, cultures.ts) ; on le pose ensuite n'importe où dans la ferme. Un mur pour les
 * cochons d'Inde, sans accès exigé (seul le joueur le touche).
 */
export type ParcelleId =
  'parcelle1' | 'parcelle2' | 'parcelle3' | 'parcelle4' | 'parcelle5' | 'parcelle6';
export const PARCELLES = [
  'parcelle1',
  'parcelle2',
  'parcelle3',
  'parcelle4',
  'parcelle5',
  'parcelle6',
] as const satisfies readonly ParcelleId[];
export const estParcelle = (id: string): id is ParcelleId =>
  (PARCELLES as readonly string[]).includes(id);

/** Genre d'une petite plante : son dessin dans la scène. */
export type GenrePlante = 'fleur' | 'buisson' | 'champignons';

/** Ce qui fait d'un objet déplaçable une petite plante du décor. */
export interface Plante {
  genre: GenrePlante;
  /**
   * Décalage du dessin depuis le centre de sa case, à la rotation 0 (unités de case, |x|, |z| ≤ 0,5) :
   * la plante n'est pas plantée pile au milieu, comme dans le décor d'avant.
   */
  decalage: { x: number; z: number };
  /** Taille relative du dessin (1 = normale). */
  taille: number;
  /** Petit numéro fixe : teinte et nombre de champignons de la famille. */
  graine: number;
}

/**
 * Les nids douillets, dans l'ordre : le nid de départ (`ferme.nid`), puis un nid par extension qui
 * en donne un (ACHATS[].effet.nidsEnPlus ; objet déplaçable dont `achat` est cette extension).
 * Chaque nid se prépare, accueille son duo et fait naître séparément.
 */
export const NIDS = ['nid', 'nid2', 'nid3', 'nid4'] as const satisfies readonly ObjetId[];
export type NidId = (typeof NIDS)[number];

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
  /**
   * Taille en cases : largeur selon i (x), profondeur selon j (z). Pour la cabane : la cabane de
   * base 2 × 2 (CABANE_PAR_NIVEAU), sans les modules qu'on lui colle (maison.ts).
   */
  taille: { largeur: number; profondeur: number };
  /**
   * Case de départ du coin haut-gauche de l'objet (plus petits i et j qu'il occupe), dans la
   * ferme de départ (8 × 8). Pour la cabane, voir aussi CABANE_DEPART_PAR_TAILLE.
   */
  caseDepart: { i: number; j: number };
  /** Orientation de départ. */
  rotationDepart: Rotation;
  /**
   * Côtés par où un cochon d'Inde mange ou boit, à la rotation 0 (ils tournent avec l'objet).
   * Il suffit d'une case d'accès libre et atteignable. Vide : aucun accès exigé (Piquou, la boîte
   * aux lettres) ; l'objet compte quand même comme un mur. La cabane n'en a pas : sa porte
   * (CABANE_PAR_NIVEAU) suit une règle plus stricte (case devant la porte libre et atteignable).
   */
  acces: readonly CoteAcces[];
  /** Objets de départ que cet achat remplace (ils disparaissent à l'achat). */
  remplace?: readonly ObjetId[];
  /**
   * Posé hors de l'enclos (coin des aventures de l'île, choix de Fabio du 19 décembre 2026) : il
   * n'occupe aucune case de la ferme et la scène le pose elle-même.
   */
  horsFerme?: true;
  /** Achat (id d'ACHATS) qui fait apparaître l'objet ; sans achat, l'objet est là dès le début. */
  achat?: AchatId;
  /** Consigne visuelle courte (style « jouet en feutrine », skill style-foliii). */
  visuel: string;
  /** Petite plante du décor : objet léger (voir PlanteId). */
  plante?: Plante;
}

/**
 * Les objets qu'on peut déplacer (J3). Ils partent au coin repas, au fond à droite :
 * gamelle (5, 2) et foin (6, 2) côte à côte ; biberon (5, 0) contre la clôture du fond, bec vers
 * la caméra. La mangeoire prend la case du foin et sa voisine de gauche, (5, 2) et (6, 2) ;
 * l'abreuvoir prend la case du biberon.
 *
 * Pourquoi le foin est en (6, 2) et pas en (6, 1) (rotation et « physique », 12 décembre 2026) :
 * en (6, 1), la case devant le biberon, (5, 1), était enfermée entre l'ancien nid, le foin, la
 * gamelle et le biberon, et la mangeoire (5, 1)-(6, 1) la bouchait. Avec la rangée 2, les cases
 * (5, 1), (6, 0), (6, 1), (7, 0), (7, 1) restent reliées au reste de l'enclos par (7, 2) : aucun
 * recoin fermé, et chaque objet garde un accès atteignable avant et après chaque achat.
 *
 * Le nid, Piquou et la boîte aux lettres (« tout se déplace », Fabio, 12 décembre 2026) sont
 * toujours là, sans achat. Leurs poses de départ vont dans les fermes de toutes les tailles
 * (8 à 14 ; la cabane de base 2 × 2 ne les recouvre jamais) et avec tous les achats :
 * - nid 2 × 2 en (4, 3)-(5, 4), au milieu de la ferme, devant le coin repas : son ancienne place,
 *   (3, 0)-(4, 2) à droite de la cabane, était sous l'ancienne grande cabane (ferme de 14) ; au fond à
 *   droite, il serait coupé au bord de l'écran. La colonne 3 reste libre devant la cabane : le
 *   fond de la ferme reste relié au devant des deux côtés du nid ;
 * - Piquou en (2, 6), à droite du coude du chemin, au même endroit de l'écran (à gauche) que son
 *   ancienne place, (0, 4) contre la clôture de gauche, qui est sur le chemin de la ferme de 10 ;
 * - boîte en (7, 5) : ancienne BOITE (3,4 ; 1,25), j ≈ 4,75, contre la clôture de droite.
 * Ils restent en fin de liste : en relisant une ancienne sauvegarde, les objets déjà déplacés par
 * le joueur gardent leur place et ce sont eux qui s'écartent si besoin.
 *
 * La cabane (étape B, 12 décembre 2026) est un objet déplaçable toujours présent, en tête de liste :
 * en relisant une sauvegarde, c'est elle qui garde sa place et les autres objets qui s'écartent.
 * Son emprise et sa porte : CABANE_PAR_NIVEAU (2 × 2 depuis le 19 décembre 2026), sa pose de
 * départ suit la taille de la ferme (CABANE_DEPART_PAR_TAILLE). Les modules de la maison
 * (maison.ts) ne sont pas des objets déplaçables : ils suivent la cabane quand on la déplace.
 * J6 : les constructions (une par achat, id = id de l'achat) viennent avant le nid, Piquou et la
 * boîte : ce sont des objets posés par le joueur.
 */
export const OBJETS_DEPLACABLES: readonly ObjetDeplacable[] = [
  {
    id: 'cabane',
    taille: {
      largeur: CABANE_PAR_NIVEAU[0]!.largeur,
      profondeur: CABANE_PAR_NIVEAU[0]!.profondeur,
    },
    caseDepart: { i: CABANE_DEPART_PAR_TAILLE[8]!.i, j: CABANE_DEPART_PAR_TAILLE[8]!.j },
    rotationDepart: 0,
    // Pas de côté d'accès : la case devant la porte suit sa propre règle (game-core).
    acces: [],
    visuel:
      'Cabane de base 2 × 2 en bois feutré, grande porte ronde devant, toit plat épais au bord brun.',
  },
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
  /*
   * J6 : les constructions (rendus Gemini J6-*, modèles Meshy du même nom). Leur case de départ
   * n'est qu'un repère : à l'achat, l'objet prend la pose valide la plus proche
   * (`caseApparition`), et l'achat est refusé s'il n'y a plus de place (« Plus de place ! »).
   * Ensuite l'interface ouvre le déplacement pour que l'enfant choisisse sa place.
   */
  {
    id: 'cachetteMaison',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 5, j: 5 },
    rotationDepart: 0,
    // Deux cases sur deux : plus grande qu'un cochon d'Inde, qui en sort la tête (rendu J6-FERME).
    // Une porte devant et une derrière.
    acces: ['avant', 'arriere'],
    achat: 'cachetteMaison',
    visuel: 'Maisonnette en bois miel (2 × 2), une grande porte ronde devant, toit de mousse.',
  },
  {
    id: 'cachetteFoin',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 2, j: 5 },
    rotationDepart: 0,
    acces: ['avant'],
    achat: 'cachetteFoin',
    visuel: 'Dôme de foin tressé, grande entrée ronde devant, nœud corail sur le dessus.',
  },
  {
    id: 'jouets',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 6, j: 0 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'jouets',
    visuel:
      'Support en bois : balle en rotin, anneau de saule, fraise et bâtonnets à hauteur de bouche.',
  },
  {
    id: 'tunnel',
    // Deux cases de long, ouvert aux deux bouts (gauche et droite à la rotation 0).
    taille: { largeur: 2, profondeur: 1 },
    caseDepart: { i: 5, j: 6 },
    rotationDepart: 0,
    acces: ['gauche', 'droite'],
    achat: 'tunnel',
    visuel: 'Gros tube de feutre lilas à étoiles crème, ouvert aux deux bouts, un cochon y tient.',
  },
  {
    id: 'solDoux',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 2, j: 4 },
    rotationDepart: 0,
    // On s'y couche par n'importe quel bord.
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'solDoux',
    visuel: 'Tapis matelassé en damier rose et crème, creusé au milieu, un petit coussin.',
  },
  {
    id: 'aireJeu',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 5, j: 4 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'aireJeu',
    visuel: 'Rampe large à taquets vers une plateforme ronde basse, arche de feutre.',
  },
  /*
   * Les grands objets (25 décembre 2026), à la taille des cochons d'Inde (≈ 1,6 case de long) : on
   * se baigne dans la fontaine, on court dans la roue.
   */
  {
    id: 'fontaine',
    taille: { largeur: 3, profondeur: 3 },
    caseDepart: { i: 4, j: 3 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'fontaine',
    visuel:
      'Bassin rond en pierre crème à bord dodu, eau turquoise, carotte de pierre à quatre jets.',
  },
  {
    id: 'grandeRoue',
    taille: { largeur: 3, profondeur: 2 },
    caseDepart: { i: 3, j: 4 },
    rotationDepart: 0,
    // Le tambour est fermé derrière : on y monte par devant.
    acces: ['avant'],
    achat: 'grandeRoue',
    visuel: 'Gros tambour en bois miel ouvert devant, socle arrondi, trois fanions sur le bord.',
  },
  {
    id: 'serre',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 4, j: 4 },
    rotationDepart: 0,
    acces: ['avant'],
    achat: 'serre',
    visuel: 'Serre en berceau, arches de bois miel, vitres laiteuses, porte ronde, champignons.',
  },
  {
    // Le garde-manger (19 décembre 2026) : là dès le départ, à gauche du nid, à deux rangées de la
    // case devant la porte de la cabane. Loin des côtés de la cabane (les modules de la maison s'y
    // collent, y compris la 2e rangée sous un module de droite), hors du chemin de la cabane (sa
    // colonne et la rangée du portillon, à toutes les tailles de ferme) et hors de la rangée de
    // devant (rien ne masque la vue). Il ne touche aucun accès : le nid garde ses autres côtés.
    // 2 × 1 : un buffet bas aussi long qu'un cochon d'Inde (≈ 1,6 case), assez large pour que ses
    // étagères montrent ce qu'il range. Seul le joueur le touche (sa carte).
    id: 'gardeManger',
    taille: { largeur: 2, profondeur: 1 },
    caseDepart: { i: 2, j: 4 },
    rotationDepart: 0,
    acces: [],
    visuel:
      'Petit buffet en bois miel, étagères ouvertes vers l’avant : botte, sac de granulés, légumes, fruits.',
  },
  {
    // Offert : devant la moitié gauche du garde-manger (les petits pots ne le cachent pas), à côté
    // de Piquou.
    id: 'pot1',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 2, j: 5 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    // Offert : devant la moitié droite du garde-manger, à côté du premier pot.
    id: 'pot2',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 3, j: 5 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    // Acheté : posé à l'achat sur une case libre (`caseApparition`) ; ce n'est qu'un repère.
    id: 'pot3',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 3, j: 1 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    achat: 'pot3',
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    // Acheté : posé à l'achat sur une case libre (`caseApparition`) ; ce n'est qu'un repère.
    id: 'pot4',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 3, j: 2 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    achat: 'pot4',
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    // Acheté : posé à l'achat sur une case libre (`caseApparition`) ; ce n'est qu'un repère.
    id: 'pot5',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 2, j: 3 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    achat: 'pot5',
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    // Acheté : posé à l'achat sur une case libre (`caseApparition`) ; ce n'est qu'un repère.
    id: 'pot6',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 3, j: 3 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, récolter) : aucun accès cochon exigé.
    acces: [],
    achat: 'pot6',
    visuel: 'Petit pot rond en terre cuite feutrine, bord roulé plus clair, terre brune dedans.',
  },
  {
    id: 'nid',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 4, j: 3 },
    rotationDepart: 0,
    // Les parents y entrent par n'importe quel côté.
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    visuel: 'Nid rond et douillet en feutre paille, bord épais, petit coussin crème au fond.',
  },
  {
    // Le 2e nid (jardin des copains) : comme le nid. À l'achat, game-core le pose dans la bande
    // achetée (`caseApparition`) ; sa case de départ n'est qu'un repère de secours.
    id: 'nid2',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 1, j: 4 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'enclos',
    visuel: 'Le même nid douillet en feutre paille, coussin rose pâle au fond.',
  },
  {
    // Le bac n° 0 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[0]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle1',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le bac n° 1 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[1]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle2',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 1, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le bac n° 2 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[2]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle3',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 2, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le bac n° 3 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[3]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle4',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 5, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le bac n° 4 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[4]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle5',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 6, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le bac n° 5 du potager : posé dans la bande du potager à l'achat (`caseApparition`,
    // repère PARCELLES_POTAGER[5]) ; sa case de départ n'est qu'un repère de secours.
    id: 'parcelle6',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 7 },
    rotationDepart: 0,
    acces: [],
    achat: 'potager',
    visuel: 'Bac en bois surélevé plein de terre, le légume planté dedans.',
  },
  {
    // Le 3e nid (potager), posé dans sa bande à l'achat comme le 2e.
    id: 'nid3',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 5, j: 5 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'potager',
    visuel: 'Le même nid douillet en feutre paille, coussin vert tendre au fond.',
  },
  {
    // L'arbre n° 0 du verger dans son grand pot : posé dans la bande du verger à l'achat
    // (`caseApparition`, repère EMPLACEMENTS_VERGER[0]) ; sa case de départ n'est qu'un repère de secours.
    id: 'arbre1',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 0, j: 5 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, cueillir) : aucun accès cochon exigé.
    acces: [],
    achat: 'verger',
    visuel:
      'Grand pot rond en terre cuite, bord roulé, terre brune ; l’arbre du verger planté dedans.',
  },
  {
    // L'arbre n° 1 du verger dans son grand pot : posé dans la bande du verger à l'achat
    // (`caseApparition`, repère EMPLACEMENTS_VERGER[1]) ; sa case de départ n'est qu'un repère de secours.
    id: 'arbre2',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 2, j: 5 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, cueillir) : aucun accès cochon exigé.
    acces: [],
    achat: 'verger',
    visuel:
      'Grand pot rond en terre cuite, bord roulé, terre brune ; l’arbre du verger planté dedans.',
  },
  {
    // L'arbre n° 2 du verger dans son grand pot : posé dans la bande du verger à l'achat
    // (`caseApparition`, repère EMPLACEMENTS_VERGER[2]) ; sa case de départ n'est qu'un repère de secours.
    id: 'arbre3',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 4, j: 5 },
    rotationDepart: 0,
    // Seul le joueur le touche (planter, cueillir) : aucun accès cochon exigé.
    acces: [],
    achat: 'verger',
    visuel:
      'Grand pot rond en terre cuite, bord roulé, terre brune ; l’arbre du verger planté dedans.',
  },
  {
    // Le 4e nid (verger), posé dans sa bande à l'achat comme le 2e.
    id: 'nid4',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 0, j: 5 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'verger',
    visuel: 'Le même nid douillet en feutre paille, coussin jaune soleil au fond.',
  },
  {
    id: 'piquou',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 2, j: 6 },
    rotationDepart: 0,
    // Aucun accès cochon exigé : il ne doit juste rien boucher.
    acces: [],
    visuel: 'Piquou, petit cactus kawaii en feutre vert, joues roses, dans un pot terracotta.',
  },
  {
    id: 'boite',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 5 },
    rotationDepart: 0,
    // Seul le joueur la touche : aucun accès cochon exigé.
    acces: [],
    visuel: 'Boîte aux lettres en bois sur un piquet, toit arrondi rouge, petit drapeau jaune.',
  },
  {
    // La course (mini-jeu) : on la lance en touchant l'arche. Depuis le 19 décembre 2026, elle vit
    // au coin des aventures, hors de l'enclos (choix de Fabio) : plus de case dans la ferme.
    id: 'course',
    horsFerme: true,
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 4 },
    rotationDepart: 0,
    // Seul le joueur la touche : aucun accès cochon exigé.
    acces: [],
    visuel: 'Arche de départ : deux poteaux ronds, des fanions en feutre, un damier au sol.',
  },
  {
    id: 'fleur1',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 6 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.35, z: -0.45 }, taille: 1, graine: 0 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'fleur2',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 3 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.1, z: -0.1 }, taille: 1, graine: 1 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'fleur3',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 5, j: 7 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.1, z: -0.05 }, taille: 1, graine: 2 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'fleur4',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 5 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.05, z: 0.1 }, taille: 1, graine: 3 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'fleur5',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 7 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.2, z: -0.2 }, taille: 1, graine: 4 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'fleur6',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 1 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'fleur', decalage: { x: -0.05, z: -0.3 }, taille: 1, graine: 5 },
    visuel: 'Petite fleur en feutre sur un coussin de mousse ronde, cœur jaune.',
  },
  {
    id: 'buisson1',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 7 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'buisson', decalage: { x: 0.15, z: -0.05 }, taille: 0.8, graine: 0 },
    visuel: 'Buisson rond en pompons de feutre vert, tout doux.',
  },
  {
    id: 'buisson2',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 3 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'buisson', decalage: { x: 0.15, z: -0.1 }, taille: 0.85, graine: 1 },
    visuel: 'Buisson rond en pompons de feutre vert, tout doux.',
  },
  {
    id: 'buisson3',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 0 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'buisson', decalage: { x: -0.15, z: 0.15 }, taille: 0.9, graine: 2 },
    visuel: 'Buisson rond en pompons de feutre vert, tout doux.',
  },
  {
    id: 'buisson4',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 7, j: 2 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'buisson', decalage: { x: -0.15, z: 0.2 }, taille: 0.7, graine: 3 },
    visuel: 'Buisson rond en pompons de feutre vert, tout doux.',
  },
  {
    id: 'champignons1',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 6 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'champignons', decalage: { x: 0, z: 0.05 }, taille: 1, graine: 0 },
    visuel: 'Famille de petits champignons dodus, chapeau rouge à pois blancs.',
  },
  {
    id: 'champignons2',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 6, j: 0 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'champignons', decalage: { x: 0.2, z: 0.2 }, taille: 1, graine: 1 },
    visuel: 'Famille de petits champignons dodus, chapeau rouge à pois blancs.',
  },
  {
    id: 'champignons3',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 6, j: 7 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'champignons', decalage: { x: -0.15, z: -0.05 }, taille: 1, graine: 3 },
    visuel: 'Famille de petits champignons dodus, chapeau rouge à pois blancs.',
  },
  {
    id: 'champignons4',
    taille: { largeur: 1, profondeur: 1 },
    caseDepart: { i: 0, j: 4 },
    rotationDepart: 0,
    acces: [],
    plante: { genre: 'champignons', decalage: { x: 0, z: 0 }, taille: 1, graine: 4 },
    visuel: 'Famille de petits champignons dodus, chapeau rouge à pois blancs.',
  },
];

/** Les petites plantes du décor (objets légers), dans l'ordre de OBJETS_DEPLACABLES. */
export const PLANTES: readonly PlanteId[] = OBJETS_DEPLACABLES.filter((o) => o.plante).map(
  (o) => o.id as PlanteId,
);

/** Cet objet est-il une petite plante du décor ? */
export const estPlante = (id: ObjetId): id is PlanteId =>
  (PLANTES as readonly ObjetId[]).includes(id);

/** Points fixes de la ferme de départ (8 × 8) : le portillon (4, 7). */
export const ACCES_FIXES: readonly AccesFixe[] = ACCES_FIXES_PAR_TAILLE[8]!;

/** Réglages du geste de déplacement. */
export const PLACEMENT = {
  /** Durée de l'appui long qui soulève un objet (millisecondes). */
  appuiLongMs: 450,
} as const;

/** Textes du placement (70 caractères au plus, sans émoji). */
export const TEXTES_PLACEMENT = traduire({
  /** Bulle de Piquou, une seule fois, au premier essai. */
  astuce: 'Appui long : bouger, vendre ou ranger.',
  /** L'objet est posé sur sa nouvelle case. */
  pose: 'Hop, posé ! Ça te plaît comme ça ?',
  /** Lâché sur une case prise : l'objet revient à sa place. */
  refuse: 'Pas de place ici ! Essaie une case verte.',
  /**
   * Pose ou rotation qui boucherait un accès (objet, nid, porte de la cabane, chemin jusqu'au
   * portillon) : l'objet revient.
   */
  bloque: 'Les cochons ne pourraient plus y accéder !',
  /** On essaie de déplacer le nid pendant la sieste (naissance en cours) : il reste là. */
  nidOccupe: 'Chut, le nid est occupé !',
  /** Coin des aventures : la place des cristaux et la course se chevaucheraient (AVENTURES). */
  aventureTouche: 'Pas la place : les cristaux et la course ne se touchent pas.',
  /** Bouton pendant que l'objet est soulevé : un quart de tour. */
  tourner: 'Tourner',
  /** Bouton qui valide la pose et sort du mode déplacement. */
  ok: 'OK',
  /** Jeton clavier caché (lecteur d'écran) : ouvre le mode déplacement de l'objet. */
  deplacer: 'Déplacer {nom}',
  /** Noms courts des objets déplaçables. */
  objets: {
    cabane: 'Cabane',
    foin: 'Foin',
    gamelle: 'Gamelle',
    biberon: 'Biberon',
    mangeoire: 'Mangeoire',
    abreuvoir: 'Abreuvoir',
    cachetteMaison: 'Cachette',
    cachetteFoin: 'Hutte de foin',
    jouets: 'Jouets à ronger',
    tunnel: 'Tunnel étoilé',
    solDoux: 'Sol tout doux',
    aireJeu: 'Aire de jeu',
    fontaine: 'Fontaine',
    grandeRoue: 'Grande roue',
    serre: 'Serre',
    nid: 'Nid',
    nid2: 'Nid du jardin',
    nid3: 'Nid du potager',
    nid4: 'Nid du verger',
    arbre1: 'Arbre',
    arbre2: 'Arbre',
    arbre3: 'Arbre',
    parcelle1: 'Bac',
    parcelle2: 'Bac',
    parcelle3: 'Bac',
    parcelle4: 'Bac',
    parcelle5: 'Bac',
    parcelle6: 'Bac',
    gardeManger: 'Garde-manger',
    pot1: 'Petit pot',
    pot2: 'Petit pot',
    pot3: 'Petit pot',
    pot4: 'Petit pot',
    pot5: 'Petit pot',
    pot6: 'Petit pot',
    piquou: 'Piquou',
    boite: 'Boîte',
    course: 'Course',
    fleur1: 'Fleur',
    fleur2: 'Fleur',
    fleur3: 'Fleur',
    fleur4: 'Fleur',
    fleur5: 'Fleur',
    fleur6: 'Fleur',
    buisson1: 'Buisson',
    buisson2: 'Buisson',
    buisson3: 'Buisson',
    buisson4: 'Buisson',
    champignons1: 'Champignons',
    champignons2: 'Champignons',
    champignons3: 'Champignons',
    champignons4: 'Champignons',
  },
});
