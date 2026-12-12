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
import { CABANE_NIVEAUX, FERME_GRILLE, type AchatId } from './marche';

/** La grille de la ferme de départ (8 × 8), au milieu de toutes les fermes plus grandes. */
export const GRILLE = { colonnes: 8, rangees: 8 } as const;

/** Une case de la grille : [i, j]. */
export type CaseGrille = readonly [number, number];

/**
 * Côtés possibles de la ferme : un anneau de cases de plus à chaque évolution de la cabane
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
 * Le décor fixe d'une ferme, en cases du repère des poses : la cabane et le chemin. Le nid, Piquou
 * et la boîte aux lettres n'en font plus partie : ils se déplacent (« tout se déplace », Fabio,
 * 12 décembre 2026 ; voir OBJETS_DEPLACABLES).
 */
export interface DecorFerme {
  /** La cabane de ce niveau, zone d'appui comprise. */
  cabane: readonly CaseGrille[];
  /**
   * Le chemin intérieur, dans l'ordre : de la porte de la cabane (les premiers paves peuvent être
   * sous la cabane) jusqu'au portillon (le dernier pavé). On y marche, on n'y pose rien.
   */
  chemin: readonly CaseGrille[];
}

/**
 * Décor fixe pour chaque côté de ferme. GÉNÉRÉ (12 décembre 2026) à partir de
 * `casesDuDecor(taille)` de apps/web/src/scene/placementScene.ts (même règle que la scène : une
 * case est prise dès qu'un élément déborde dessus de plus de 5 cm ; bord contre bord ne compte
 * pas). Ne pas taper à la main : si la scène bouge un élément, régénérer (script : esbuild de
 * casesDuDecor, puis copie), et le test de la scène qui compare `casesDuDecor(taille)` à
 * DECOR_PAR_TAILLE passera de nouveau.
 */
export const DECOR_PAR_TAILLE: Readonly<Record<number, DecorFerme>> = {
  8: {
    cabane: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
    chemin: [
      [1, 2],
      [1, 3],
      [1, 4],
      [1, 5],
      [1, 6],
      [1, 7],
      [2, 7],
      [3, 7],
      [4, 7],
    ],
  },
  10: {
    cabane: [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [-1, 2],
      [0, -1],
      [0, 0],
      [0, 1],
      [0, 2],
      [1, -1],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, -1],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
    chemin: [
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [0, 6],
      [0, 7],
      [0, 8],
      [1, 8],
      [2, 8],
      [3, 8],
      [4, 8],
    ],
  },
  12: {
    cabane: [
      [-2, -2],
      [-2, -1],
      [-2, 0],
      [-2, 1],
      [-2, 2],
      [-1, -2],
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [-1, 2],
      [0, -2],
      [0, -1],
      [0, 0],
      [0, 1],
      [0, 2],
      [1, -2],
      [1, -1],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, -2],
      [2, -1],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
    chemin: [
      [-1, 2],
      [-1, 3],
      [-1, 4],
      [-1, 5],
      [-1, 6],
      [-1, 7],
      [-1, 8],
      [-1, 9],
      [0, 9],
      [1, 9],
      [2, 9],
      [3, 9],
      [4, 9],
    ],
  },
  14: {
    cabane: [
      [-3, -3],
      [-3, -2],
      [-3, -1],
      [-3, 0],
      [-3, 1],
      [-3, 2],
      [-2, -3],
      [-2, -2],
      [-2, -1],
      [-2, 0],
      [-2, 1],
      [-2, 2],
      [-1, -3],
      [-1, -2],
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [-1, 2],
      [0, -3],
      [0, -2],
      [0, -1],
      [0, 0],
      [0, 1],
      [0, 2],
      [1, -3],
      [1, -2],
      [1, -1],
      [1, 0],
      [1, 1],
      [1, 2],
      [2, -3],
      [2, -2],
      [2, -1],
      [2, 0],
      [2, 1],
      [2, 2],
      [3, -3],
      [3, -2],
      [3, -1],
      [3, 0],
      [3, 1],
      [3, 2],
    ],
    chemin: [
      [-2, 3],
      [-2, 4],
      [-2, 5],
      [-2, 6],
      [-2, 7],
      [-2, 8],
      [-2, 9],
      [-2, 10],
      [-1, 10],
      [0, 10],
      [1, 10],
      [2, 10],
      [3, 10],
      [4, 10],
    ],
  },
};

/** Le décor d'une ferme de côté `taille` (erreur si ce côté n'existe pas). */
export function decorDeTaille(taille: number): DecorFerme {
  const d = DECOR_PAR_TAILLE[taille];
  if (!d) throw new Error(`Taille de ferme inconnue : ${taille}`);
  return d;
}

const memeCase = (a: CaseGrille, b: CaseGrille) => a[0] === b[0] && a[1] === b[1];

/** Cases où l'on ne pose jamais rien : tout le décor fixe, sans doublon (cabane, chemin). */
function interditesDe(d: DecorFerme): CaseGrille[] {
  const cases: CaseGrille[] = [];
  for (const c of [...d.cabane, ...d.chemin]) {
    if (!cases.some((k) => memeCase(k, c))) cases.push(c);
  }
  return cases;
}

/** Un point fixe qui doit rester libre et atteignable par les cochons d'Inde. */
export interface AccesFixe {
  id: 'porte-cabane' | 'portillon' | 'chemin';
  case: CaseGrille;
}

/**
 * Points fixes d'un décor : la porte de la cabane (premier pavé du chemin hors de la cabane), le
 * portillon (dernier pavé), et les autres paves hors de la cabane. Le nid n'est plus un point
 * fixe : c'est un objet déplaçable, son accès se vérifie comme celui des autres objets.
 */
function accesFixesDe(d: DecorFerme): AccesFixe[] {
  const sousCabane = (c: CaseGrille) => d.cabane.some((k) => memeCase(k, c));
  const paves = d.chemin.filter((c) => !sousCabane(c));
  const porte = paves[0];
  const portillon = d.chemin[d.chemin.length - 1];
  if (!porte || !portillon) throw new Error('Chemin sans porte ni portillon');
  return [
    { id: 'porte-cabane', case: porte },
    { id: 'portillon', case: portillon },
    ...paves.slice(1, -1).map((c) => ({ id: 'chemin' as const, case: c })),
  ];
}

/** Cases interdites à la pose, pour chaque côté de ferme (voir DECOR_PAR_TAILLE). */
export const CASES_INTERDITES_PAR_TAILLE: Readonly<Record<number, readonly CaseGrille[]>> =
  Object.fromEntries(TAILLES_FERME.map((t) => [t, interditesDe(decorDeTaille(t))]));

/**
 * Points fixes (porte de la cabane, portillon, chemin) pour chaque côté de ferme. Pour savoir si
 * une case est atteignable : remplissage par voisinage 4 directions depuis le portillon, en
 * traitant comme murs la cabane et tous les objets posés (dont le nid, Piquou et la boîte). Les
 * cases du chemin et du portillon sont interdites à la pose mais on y marche.
 */
export const ACCES_FIXES_PAR_TAILLE: Readonly<Record<number, readonly AccesFixe[]>> =
  Object.fromEntries(TAILLES_FERME.map((t) => [t, accesFixesDe(decorDeTaille(t))]));

/** Cases interdites de la ferme de départ (8 × 8). */
export const CASES_INTERDITES: readonly CaseGrille[] = CASES_INTERDITES_PAR_TAILLE[8]!;

export type ObjetId =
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
  | 'enclos'
  // Nid, Piquou, boîte aux lettres : toujours là, déplaçables.
  | 'nid'
  | 'piquou'
  | 'boite';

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
   * Il suffit d'une case d'accès libre et atteignable. Vide : aucun accès exigé (Piquou, la boîte
   * aux lettres) ; l'objet compte quand même comme un mur.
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
 * en (6, 1), la case devant le biberon, (5, 1), était enfermée entre l'ancien nid, le foin, la
 * gamelle et le biberon, et la mangeoire (5, 1)-(6, 1) la bouchait. Avec la rangée 2, les cases
 * (5, 1), (6, 0), (6, 1), (7, 0), (7, 1) restent reliées au reste de l'enclos par (7, 2) : aucun
 * recoin fermé, et chaque objet garde un accès atteignable avant et après chaque achat.
 *
 * Le nid, Piquou et la boîte aux lettres (« tout se déplace », Fabio, 12 décembre 2026) sont
 * toujours là, sans achat. Leurs poses de départ vont dans les fermes de toutes les tailles
 * (8 à 14, la cabane qui grandit ne les recouvre jamais) et avec tous les achats :
 * - nid 2 × 2 en (4, 3)-(5, 4), au milieu de la ferme, devant le coin repas : son ancienne place,
 *   (3, 0)-(4, 2) à droite de la cabane, est sous la cabane du manoir (ferme de 14) ; au fond à
 *   droite, il serait coupé au bord de l'écran. La colonne 3 reste libre devant la cabane : le
 *   fond de la ferme reste relié au devant des deux côtés du nid ;
 * - Piquou en (2, 6), à droite du coude du chemin, au même endroit de l'écran (à gauche) que son
 *   ancienne place, (0, 4) contre la clôture de gauche, qui est sur le chemin de la ferme de 10 ;
 * - boîte en (7, 5) : ancienne BOITE (3,4 ; 1,25), j ≈ 4,75, contre la clôture de droite.
 * Ils restent en fin de liste : en relisant une ancienne sauvegarde, les objets déjà déplacés par
 * le joueur gardent leur place et ce sont eux qui s'écartent si besoin.
 *
 * J6 : les constructions (une par achat, id = id de l'achat) viennent avant eux : ce sont des
 * objets posés par le joueur. La cabane ne bouge pas encore.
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
    visuel: 'Maisonnette en bois miel (2 × 2), porte ronde devant et derrière, toit de mousse.',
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
    visuel: 'Caisse basse en bois clair : balle en rotin, anneau de saule, fraise en bois.',
  },
  {
    id: 'tunnel',
    // Deux cases de long, ouvert aux deux bouts (gauche et droite à la rotation 0).
    taille: { largeur: 2, profondeur: 1 },
    caseDepart: { i: 5, j: 6 },
    rotationDepart: 0,
    acces: ['gauche', 'droite'],
    achat: 'tunnel',
    visuel: 'Tube de feutre lilas à étoiles crème, ouvert aux deux bouts, un peu courbé.',
  },
  {
    id: 'solDoux',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 2, j: 4 },
    rotationDepart: 0,
    // On s'y couche par n'importe quel bord.
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'solDoux',
    visuel: 'Tapis matelassé en damier rose et crème, deux coussins ronds, petit sac douillet.',
  },
  {
    id: 'aireJeu',
    taille: { largeur: 2, profondeur: 2 },
    caseDepart: { i: 5, j: 4 },
    rotationDepart: 0,
    acces: ['avant', 'arriere', 'gauche', 'droite'],
    achat: 'aireJeu',
    visuel: 'Pont arqué, tunnel menthe, rampe à taquets vers une plateforme ronde basse.',
  },
  {
    id: 'enclos',
    // 3 × 3 cases, portillon au milieu du côté avant.
    taille: { largeur: 3, profondeur: 3 },
    caseDepart: { i: 4, j: 3 },
    rotationDepart: 0,
    acces: ['avant'],
    achat: 'enclos',
    visuel: 'Clôture basse en bois clair, poteaux à boules pastel, portillon, herbe en damier.',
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
];

/** Points fixes de la ferme de départ (8 × 8) : porte (1, 3), portillon (4, 7), chemin. */
export const ACCES_FIXES: readonly AccesFixe[] = ACCES_FIXES_PAR_TAILLE[8]!;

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
  /** Pose ou rotation qui boucherait un accès (objet, nid, porte, chemin) : l'objet revient. */
  bloque: 'Les cochons ne pourraient plus y accéder !',
  /** On essaie de déplacer le nid pendant la sieste (naissance en cours) : il reste là. */
  nidOccupe: 'Chut, le nid est occupé !',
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
    cachetteMaison: 'Cachette',
    cachetteFoin: 'Hutte de foin',
    jouets: 'Jouets à ronger',
    tunnel: 'Tunnel étoilé',
    solDoux: 'Sol tout doux',
    aireJeu: 'Aire de jeu',
    enclos: 'Deuxième enclos',
    nid: 'Nid',
    piquou: 'Piquou',
    boite: 'Boîte',
  },
} as const;
