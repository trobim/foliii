/**
 * Géométrie pure de l'écran : points sur un arc (menu en cercle, éventail du « + ») et
 * recalage d'une boîte dans l'écran. Aucune règle de jeu ici, seulement de la mise en page.
 *
 * Angles en degrés, mesurés dans le sens des aiguilles d'une montre depuis le haut :
 * 0 = en haut, 90 = à droite, 180 = en bas, 270 = à gauche (axe y de l'écran vers le bas).
 */

export interface Point {
  x: number;
  y: number;
}

/** Point à `rayon` du centre, dans la direction `angle` (degrés, 0 = en haut). */
export function pointSurCercle(angle: number, rayon: number): Point {
  const a = (angle * Math.PI) / 180;
  // Arrondi au centième : pas de « -0 » ni de 1e-15 dans les styles.
  const r = (v: number) => Math.round(v * 100) / 100 + 0;
  return { x: r(Math.sin(a) * rayon), y: r(-Math.cos(a) * rayon) };
}

/** Angles de `n` points répartis de `debut` à `fin` (bornes comprises ; un seul point : au milieu). */
export function anglesSurArc(n: number, debut: number, fin: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [(debut + fin) / 2];
  const pas = (fin - debut) / (n - 1);
  return Array.from({ length: n }, (_, i) => debut + i * pas);
}

/** `n` points répartis sur un arc de cercle, de l'angle `debut` à l'angle `fin`. */
export function pointsSurArc(n: number, rayon: number, debut: number, fin: number): Point[] {
  return anglesSurArc(n, debut, fin).map((a) => pointSurCercle(a, rayon));
}

/** Encombrement autour d'un centre : distances (positives) jusqu'à chaque bord. */
export interface Boite {
  gauche: number;
  droite: number;
  haut: number;
  bas: number;
}

export interface Ecran {
  largeur: number;
  hauteur: number;
}

/**
 * Déplace le centre d'une boîte le moins possible pour qu'elle tienne dans l'écran, à `marge`
 * des bords. Si la boîte est plus grande que l'écran, elle est centrée sur cet axe.
 */
export function recalerDansEcran(centre: Point, boite: Boite, ecran: Ecran, marge = 8): Point {
  const axe = (v: number, avant: number, apres: number, taille: number) => {
    const min = marge + avant;
    const max = taille - marge - apres;
    if (min > max) return (taille - apres + avant) / 2;
    return Math.min(max, Math.max(min, v));
  };
  return {
    x: axe(centre.x, boite.gauche, boite.droite, ecran.largeur),
    y: axe(centre.y, boite.haut, boite.bas, ecran.hauteur),
  };
}

/** Rectangle à l'écran (px), bords compris. */
export interface Rect {
  gauche: number;
  haut: number;
  droite: number;
  bas: number;
}

/** Deux rectangles se chevauchent-ils (un bord commun ne compte pas) ? */
export function chevauche(a: Rect, b: Rect): boolean {
  return a.gauche < b.droite && b.gauche < a.droite && a.haut < b.bas && b.haut < a.bas;
}

/**
 * Dans le menu en cercle, le libellé va sous le bouton en bas du cercle, et au-dessus partout
 * ailleurs : sinon il tomberait sur le bouton voisin, plus bas sur le cercle.
 */
export function libelleAuDessus(angle: number): boolean {
  const a = ((angle % 360) + 360) % 360;
  return a < 135 || a > 225;
}

/** Disque et libellé d'un bouton rond centré en `p`. */
export function rectsBoutonRond(
  p: Point,
  largeurLibelle: number,
  dessus: boolean,
  bouton: number,
  hauteurLibelle: number,
): { disque: Rect; libelle: Rect } {
  const r = bouton / 2;
  const disque = { gauche: p.x - r, droite: p.x + r, haut: p.y - r, bas: p.y + r };
  const libelle = dessus
    ? { haut: p.y - r - hauteurLibelle, bas: p.y - r }
    : { haut: p.y + r, bas: p.y + r + hauteurLibelle };
  return {
    disque,
    libelle: { gauche: p.x - largeurLibelle / 2, droite: p.x + largeurLibelle / 2, ...libelle },
  };
}

/** Mesures du menu en cercle (px CSS). */
export interface MesuresMenu {
  rayon: number;
  /** Diamètre d'un bouton rond. */
  bouton: number;
  /** Largeur maximale d'un libellé sous un bouton. */
  largeurLibelle: number;
  /** Hauteur du libellé sous un bouton. */
  hauteurLibelle: number;
  /** Fiche du cochon d'Inde posée au-dessus du cercle. */
  carte: { largeur: number; hauteur: number };
  /** Espace entre la fiche et les boutons du haut. */
  ecart: number;
}

/** Rectangles de tous les boutons du menu (disques et libellés), autour du centre. */
export function rectsMenu(angles: readonly number[], m: MesuresMenu, largeurs?: readonly number[]) {
  return angles.map((a, i) =>
    rectsBoutonRond(
      pointSurCercle(a, m.rayon),
      largeurs?.[i] ?? m.largeurLibelle,
      libelleAuDessus(a),
      m.bouton,
      m.hauteurLibelle,
    ),
  );
}

/** Distance du centre au haut du bouton (ou du libellé) le plus haut. */
function hautDesBoutons(angles: readonly number[], m: MesuresMenu): number {
  return Math.max(
    m.bouton / 2,
    ...rectsMenu(angles, m).flatMap((r) => [-r.disque.haut, -r.libelle.haut]),
  );
}

/**
 * Encombrement du menu en cercle autour de son centre : boutons et libellés aux angles
 * donnés, et la fiche posée au-dessus du plus haut, centrée.
 */
export function boiteMenu(angles: readonly number[], m: MesuresMenu): Boite {
  const rects = rectsMenu(angles, m).flatMap((r) => [r.disque, r.libelle]);
  return {
    gauche: Math.max(m.carte.largeur / 2, ...rects.map((r) => -r.gauche)),
    droite: Math.max(m.carte.largeur / 2, ...rects.map((r) => r.droite)),
    haut: hautDesBoutons(angles, m) + m.ecart + m.carte.hauteur,
    bas: Math.max(m.bouton / 2, ...rects.map((r) => r.bas)),
  };
}

/** Bas de la fiche, mesuré depuis le centre du cercle (au-dessus, donc négatif). */
export function basDeLaCarte(angles: readonly number[], m: MesuresMenu): number {
  return -(hautDesBoutons(angles, m) + m.ecart);
}
