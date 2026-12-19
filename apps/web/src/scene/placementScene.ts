/**
 * Placement libre des objets de la ferme vu par la scène (J3, décision de Fabio du
 * 12 décembre 2026). Module pur (pas de Three.js) : testé seul.
 *
 * Repère des poses (GRILLE et `bornesGrille` dans @foliii/content) : la grille 8 × 8 d'origine
 * reste au milieu de toutes les fermes. Dans une ferme de côté T (TAILLES_FERME : 8, 10, 12, 14),
 * avec d = (T − 8) / 2, les cases vont de −d à 7 + d (indices négatifs permis sur l'anneau
 * extérieur), et le centre de la case (i, j) est toujours x = i − 3,5, z = j − 3,5, quelle que
 * soit T. Seules `centreCase`, `caseSousPointLibre` et `caseSousPoint` font cette conversion. La case
 * d'un objet est son coin aux plus petits i et j ; sa rotation (0 à 3 quarts de tour horaires vus
 * de dessus) fait tourner son emprise (`casesDe` de game-core, seule source des cases) et le
 * modèle autour du centre de l'emprise : en Three.js, rotation.y = −rotation × π/2.
 */
import {
  GRILLE,
  OBJETS_DEPLACABLES,
  bornesGrille,
  estPlante,
  type AchatId,
  type ObjetId,
  type Rotation,
} from '@foliii/content';
import {
  casesDe,
  cheminCabane,
  dispositionDepart,
  objetsPresents,
  porteCabane,
  type CaseFerme,
  type Disposition,
  type Pose,
  type RectangleCases,
} from '@foliii/game-core';
import { SANS_BANDES, fermeDeForme, type BandesScene } from './formeScene';
import { marcheDe } from './marchePlan';
import type { AchatEmplacement, EtatEmplacement } from './marcheScene';
import { TAILLE_DEPART, planDe } from './plan';

export type { ObjetId, Rotation };
export type { CaseFerme, Disposition, Pose };

/** Où sont les objets déplaçables, et lesquels sont dans la scène maintenant. */
export interface PlacementEnScene {
  disposition: Readonly<Disposition>;
  /** Objets présents (`objetsPresents(ferme)`), dans l'ordre de OBJETS_DEPLACABLES. */
  presents: readonly ObjetId[];
  /**
   * Pavés du chemin, de la case devant la porte de la cabane au portillon (`cheminCabane(ferme)`).
   * Absent : la scène le recalcule depuis la disposition (`cheminEnScene`).
   */
  chemin?: readonly CaseFerme[] | undefined;
}

/**
 * Déplacement en cours (l'interface s'occupe des gestes ; la scène ne fait que montrer) :
 * l'objet levé, sa rotation pendant le déplacement (bouton « Tourner »), la case de coin visée
 * sous le doigt (`null` : hors de l'île), si elle est acceptée
 * (`verifierPose(ferme, objet, coin, rotation).ok`, quelle que soit la raison d'un refus), et
 * toutes les cases de coin possibles avec cette rotation (`casesPossibles(ferme, objet, rotation)`).
 */
export interface DeplacementEnScene {
  objet: ObjetId;
  rotation: Rotation;
  coin: CaseFerme | null;
  valide: boolean;
  possibles: readonly CaseFerme[];
  /**
   * Facultatif : le chemin tel qu'il serait si l'objet était posé là (`cheminCabane` de la ferme
   * avec cette pose). Absent : la scène le calcule elle-même quand la pose est acceptée.
   */
  chemin?: readonly CaseFerme[] | undefined;
  /**
   * Appui long : l'objet est soulevé sur place avec son anneau de boutons (Bouger, Vendre,
   * Ranger) ; pas de cases vertes, un anneau lumineux au sol sous lui.
   */
  anneau?: boolean | undefined;
}

/** Hauteur à laquelle l'objet déplacé flotte au-dessus de l'herbe. */
export const HAUTEUR_LEVE = 0.25;

/** Taille d'un objet en cases à la rotation 0 (largeur selon i, profondeur selon j). */
export function tailleObjet(objet: ObjetId): { largeur: number; profondeur: number } {
  return OBJETS_DEPLACABLES.find((o) => o.id === objet)?.taille ?? { largeur: 1, profondeur: 1 };
}

/** Angle Three.js (autour de y) d'une rotation : un quart de tour horaire vu de dessus = −π/2. */
export const angleRotation = (rotation: Rotation): number => 0 - (rotation * Math.PI) / 2;

/**
 * Décalage (en cases) de la grille des poses dans une ferme de côté `taille` : la grille
 * GRILLE.colonnes × GRILLE.rangees est au milieu de la ferme.
 */
export function decalageGrille(taille: number = TAILLE_DEPART): { di: number; dj: number } {
  return { di: (taille - GRILLE.colonnes) / 2, dj: (taille - GRILLE.rangees) / 2 };
}

/** Coin (x, z) le plus au fond à gauche de la case (i, j) d'une ferme de côté `taille`. */
function coinCase(i: number, j: number, taille: number): [number, number] {
  const { di, dj } = decalageGrille(taille);
  return [i + di - taille / 2, j + dj - taille / 2];
}

/** Centre d'une case (x, z) dans une ferme de côté `taille` (8 par défaut). */
export function centreCase(c: CaseFerme, taille: number = TAILLE_DEPART): [number, number] {
  const [x, z] = coinCase(c.i, c.j, taille);
  return [x + 0.5, z + 0.5];
}

/** La case (indices de la grille des poses, sans bornes) sous le point (x, z). */
export function caseSousPointLibre(
  x: number,
  z: number,
  taille: number = TAILLE_DEPART,
): CaseFerme {
  const [x0, z0] = coinCase(0, 0, taille);
  return { i: Math.floor(x - x0), j: Math.floor(z - z0) };
}

/**
 * L'emprise d'un objet ainsi posé, dans la scène : centre (x, z) et demi-côtés (dx selon x, dz
 * selon z). Calculée sur les cases de `casesDe` (la mangeoire tournée d'un quart de tour est
 * longue selon z).
 */
export function empriseObjet(
  objet: ObjetId,
  pose: Pose,
  taille: number = TAILLE_DEPART,
): { x: number; z: number; dx: number; dz: number } {
  const cases = casesDe(objet, pose, pose.rotation, taille);
  const is = cases.map((c) => c.i);
  const js = cases.map((c) => c.j);
  const i0 = Math.min(...is);
  const i1 = Math.max(...is) + 1;
  const j0 = Math.min(...js);
  const j1 = Math.max(...js) + 1;
  const [x0, z0] = coinCase(i0, j0, taille);
  return {
    x: x0 + (i1 - i0) / 2,
    z: z0 + (j1 - j0) / 2,
    dx: (i1 - i0) / 2,
    dz: (j1 - j0) / 2,
  };
}

/** Centre de l'emprise d'un objet ainsi posé (x, z) : l'objet tourne autour de ce point. */
export function centreObjet(
  objet: ObjetId,
  pose: Pose,
  taille: number = TAILLE_DEPART,
): [number, number] {
  const { x, z } = empriseObjet(objet, pose, taille);
  return [x, z];
}

/**
 * La case sous un point du sol (x, z), ou `null` hors de la ferme : hors du rectangle `cases`
 * (game-core `rectangleFerme`, extensions comprises) s'il est donné, sinon hors de la ferme de
 * côté `taille` (cases de `bornesGrille(taille)`, de −d à 7 + d). Pour le doigt : intersecter le
 * rayon de la caméra avec le plan y = 0 (le dessus de l'herbe), puis appeler cette fonction.
 */
export function caseSousPoint(
  x: number,
  z: number,
  taille: number = TAILLE_DEPART,
  cases?: RectangleCases,
): CaseFerme | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const { i, j } = caseSousPointLibre(x, z, taille);
  const { min, max } = bornesGrille(taille);
  const r = cases ?? { iMin: min, iMax: max, jMin: min, jMax: max };
  if (i < r.iMin || j < r.jMin || i > r.iMax || j > r.jMax) return null;
  return { i, j };
}

/**
 * Les cases couvertes par l'objet ainsi posé dans une ferme de côté `taille` (`casesDe` de
 * game-core : celles de la cabane dépendent de la taille).
 */
export function casesObjet(
  objet: ObjetId,
  pose: Pose,
  taille: number = TAILLE_DEPART,
): CaseFerme[] {
  return casesDe(objet, pose, pose.rotation, taille);
}

/** Clé d'une case (« i,j »). */
export const cleCase = (c: CaseFerme): string => `${c.i},${c.j}`;

/**
 * Les cases prises par les objets présents (clés « i,j »), la cabane comprise ; sans les petites
 * plantes avec `sansPlantes` (elles ne cachent pas l'herbe autour d'elles).
 */
export function casesOccupees(
  p: PlacementEnScene,
  taille: number = TAILLE_DEPART,
  sansPlantes = false,
): Set<string> {
  const prises = new Set<string>();
  for (const id of p.presents) {
    if (sansPlantes && estPlante(id)) continue;
    for (const c of casesObjet(id, p.disposition[id], taille)) prises.add(cleCase(c));
  }
  return prises;
}

/**
 * Vrai si le point (x, z) tombe sur une case prise, agrandie de `marge` de chaque côté (le corps
 * d'un cochon d'Inde : son centre reste à `marge` du bord de l'objet).
 */
export function surCaseOccupee(
  prises: ReadonlySet<string>,
  x: number,
  z: number,
  marge = 0,
  taille: number = TAILLE_DEPART,
): boolean {
  if (prises.size === 0) return false;
  const { i: i0, j: j0 } = caseSousPointLibre(x - marge, z - marge, taille);
  const { i: i1, j: j1 } = caseSousPointLibre(x + marge, z + marge, taille);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) if (prises.has(`${i},${j}`)) return true;
  }
  return false;
}

/** Objet de départ que remplace chaque achat (l'emplacement le suit avant l'achat). */
export const REMPLACE_PAR: Readonly<Record<AchatEmplacement, ObjetId>> = {
  mangeoire: 'foin',
  abreuvoir: 'biberon',
};

/**
 * Décalage du petit panneau d'achat par rapport au centre de sa case : dans le coin de la case à
 * droite de l'écran (la caméra regarde depuis +x, +z : la droite de l'écran est (+x, −z)), à côté
 * de l'objet sans le cacher.
 */
const PANNEAU = { d: 0.4, demiLargeur: 0.25 } as const;
/** Le panneau reste en deçà de la clôture (`planDe(taille, bandes).cloture`), même sur une case du bord. */
const RETRAIT_PANNEAU = 0.05;
/** Coins de la case essayés dans l'ordre : droite de l'écran, gauche, fond, devant. */
const COINS_PANNEAU: ReadonlyArray<readonly [number, number]> = [
  [1, -1],
  [-1, 1],
  [-1, -1],
  [1, 1],
];

/**
 * Où planter le petit panneau en bois d'un emplacement d'achat sur la case de centre (x, z) :
 * à droite de l'objet vu de la caméra ; sur une case du bord, dans un autre coin de la case, pour
 * rester dans la clôture.
 */
export function panneauSur(
  x: number,
  z: number,
  taille: number = TAILLE_DEPART,
  bandes: BandesScene = SANS_BANDES,
): [number, number] {
  const c = planDe(taille, bandes).cloture;
  const m = RETRAIT_PANNEAU + PANNEAU.demiLargeur;
  for (const [sx, sz] of COINS_PANNEAU) {
    const px = x + sx * PANNEAU.d;
    const pz = z + sz * PANNEAU.d;
    if (px > c.xMin + m && px < c.xMax - m && pz > c.zMin + m && pz < c.zMax - m) return [px, pz];
  }
  return [x, z];
}

/**
 * Placement quand l'interface n'en donne pas : chaque objet sur sa case de départ dans une ferme
 * de côté `taille` (la cabane au coin du fond à gauche), présents selon les achats faits
 * (`emplacements` du marché, ou aucun achat), et le chemin de départ.
 */
export function placementDepart(
  emplacements?: Readonly<Record<AchatEmplacement, EtatEmplacement>>,
  taille: number = TAILLE_DEPART,
  bandes: BandesScene = SANS_BANDES,
): PlacementEnScene {
  const achetes = (Object.keys(emplacements ?? {}) as AchatEmplacement[]).filter(
    (a) => emplacements?.[a] === 'achete',
  );
  const ferme = fermeDeForme(taille, bandes, achetes, dispositionDepart(taille));
  return {
    disposition: ferme.disposition,
    presents: objetsPresents(ferme),
    chemin: cheminCabane(ferme),
  };
}

/** Achats d'emplacement qui font apparaître ces objets (la mangeoire, l'abreuvoir). */
function achatsDesPresents(presents: readonly ObjetId[]): AchatId[] {
  return OBJETS_DEPLACABLES.filter((o) => o.achat !== undefined && presents.includes(o.id)).map(
    (o) => o.achat!,
  );
}

/**
 * Les pavés du chemin à dessiner (repère des poses) : la case de la porte de la cabane (sous le
 * seuil, pour que le chemin touche la porte), puis le chemin de game-core, de la case devant la
 * porte au portillon. Pendant un déplacement accepté, le chemin tel qu'il serait avec cette pose
 * (`deplacement.chemin`, sinon recalculé) ; sinon `placement.chemin` (`cheminCabane(ferme)`), ou,
 * s'il manque, recalculé depuis la disposition (même règle : `cheminCabane`). Vide si aucun chemin.
 */
export function cheminEnScene(
  placement: PlacementEnScene,
  deplacement: DeplacementEnScene | null | undefined,
  taille: number = TAILLE_DEPART,
  bandes: BandesScene = SANS_BANDES,
): readonly CaseFerme[] {
  const achats = achatsDesPresents(placement.presents);
  let disposition: Readonly<Disposition> = placement.disposition;
  let chemin: readonly CaseFerme[] | undefined = placement.chemin;
  if (deplacement?.valide && deplacement.coin) {
    const { objet, coin, rotation } = deplacement;
    disposition = { ...disposition, [objet]: { i: coin.i, j: coin.j, rotation } };
    chemin = deplacement.chemin;
  }
  chemin ??= cheminCabane(fermeDeForme(taille, bandes, achats, disposition));
  if (chemin.length === 0 || !placement.presents.includes('cabane')) return chemin;
  const cabane = disposition.cabane;
  return [porteCabane(cabane, cabane.rotation, taille).porte, ...chemin];
}

/**
 * Les pavés du chemin en tuiles du sol (colonne a et rangée b, de 0 à T − 1, comme `Sol` et
 * `genreDeCase` : x = a − T/2 + 0,5).
 */
export function tuilesDuChemin(
  chemin: readonly CaseFerme[],
  taille: number = TAILLE_DEPART,
): Array<readonly [number, number]> {
  const { di, dj } = decalageGrille(taille);
  return chemin.map((c) => [c.i + di, c.j + dj] as const);
}

/**
 * Où dessiner un objet présent : à sa pose, posé ; ou, s'il est en train d'être déplacé, à la
 * case visée avec la rotation du déplacement (à sa case si le doigt est hors de l'île), soulevé.
 * `angle` : rotation Three.js autour de y, autour du centre (x, z) de l'emprise.
 */
export function poseObjet(
  objet: ObjetId,
  placement: PlacementEnScene,
  deplacement: DeplacementEnScene | null | undefined,
  taille: number = TAILLE_DEPART,
): { x: number; z: number; angle: number; leve: boolean } {
  const ici = placement.disposition[objet];
  if (deplacement?.objet !== objet) {
    const [x, z] = centreObjet(objet, ici, taille);
    return { x, z, angle: angleRotation(ici.rotation), leve: false };
  }
  const coin = deplacement.coin ?? ici;
  const [x, z] = centreObjet(
    objet,
    { i: coin.i, j: coin.j, rotation: deplacement.rotation },
    taille,
  );
  return { x, z, angle: angleRotation(deplacement.rotation), leve: true };
}

/**
 * Ce que la scène pose elle-même sur la ferme et qui ne bouge jamais, en cases de la grille des
 * poses : le portillon, au milieu de la clôture de devant (dernière rangée). La cabane, le chemin
 * (calculé par game-core, `cheminCabane`) et tous les autres objets se déplacent (étape B,
 * 12 décembre 2026).
 */
export interface CasesDuDecor {
  portillon: CaseFerme;
}

/**
 * Le décor fixe d'une ferme de côté `taille`, dans le repère des poses : la case juste derrière
 * l'ouverture du portillon que dessine la scène (`marcheDe(taille).portillon`). Sert à vérifier
 * DECOR_PAR_TAILLE de content.
 */
export function casesDuDecor(taille: number = TAILLE_DEPART): CasesDuDecor {
  const { portillon } = marcheDe(taille);
  const demi = planDe(taille).taille / 2;
  return { portillon: caseSousPointLibre((portillon.x0 + portillon.x1) / 2, demi - 0.5, taille) };
}
