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
  /**
   * Rayon horizontal, si l'anneau est resserré en largeur (petit téléphone) : l'anneau devient
   * une ellipse, les hauteurs (et donc la fiche) ne bougent pas. Par défaut, `rayon`.
   */
  rayonX?: number;
  /** Diamètre d'un bouton rond. */
  bouton: number;
  /** Largeur maximale d'un libellé sous un bouton. */
  largeurLibelle: number;
  /** Hauteur du libellé sous un bouton. */
  hauteurLibelle: number;
  /** Tous les libellés sous leur bouton (menu du cochon d'Inde), sinon selon `libelleAuDessus`. */
  libellesDessous?: boolean;
  /** Fiche du cochon d'Inde posée au-dessus du cercle. */
  carte: { largeur: number; hauteur: number };
  /** Espace entre la fiche et les boutons du haut. */
  ecart: number;
}

/** Point de l'anneau du menu à l'angle donné (ellipse si `rayonX` est donné). */
export function pointSurAnneau(angle: number, m: MesuresMenu): Point {
  const p = pointSurCercle(angle, m.rayon);
  const rx = m.rayonX ?? m.rayon;
  return rx === m.rayon ? p : { x: pointSurCercle(angle, rx).x, y: p.y };
}

/** Rectangles de tous les boutons du menu (disques et libellés), autour du centre. */
export function rectsMenu(angles: readonly number[], m: MesuresMenu, largeurs?: readonly number[]) {
  return angles.map((a, i) =>
    rectsBoutonRond(
      pointSurAnneau(a, m),
      largeurs?.[i] ?? m.largeurLibelle,
      !m.libellesDessous && libelleAuDessus(a),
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
 * donnés (largeurs réelles des libellés si connues), et la fiche posée au-dessus du plus haut.
 */
export function boiteMenu(
  angles: readonly number[],
  m: MesuresMenu,
  largeurs?: readonly number[],
): Boite {
  const rects = rectsMenu(angles, m, largeurs).flatMap((r) => [r.disque, r.libelle]);
  return {
    gauche: Math.max(m.carte.largeur / 2, ...rects.map((r) => -r.gauche)),
    droite: Math.max(m.carte.largeur / 2, ...rects.map((r) => r.droite)),
    haut: hautDesBoutons(angles, m) + m.ecart + m.carte.hauteur,
    bas: Math.max(m.bouton / 2, ...rects.map((r) => r.bas)),
  };
}

/**
 * Rayon horizontal du menu en cercle pour un écran de `largeurEcran` px : le rayon prévu
 * (`m.rayon`) s'il tient, sinon le plus grand (par pas de 2 px, jamais sous `rayonMin`) pour
 * lequel disques et libellés tiennent en largeur à `marge` des bords. Les petits téléphones
 * (360 px) resserrent ainsi l'anneau en largeur au lieu de couper « Foin » ou « Eau » au bord ;
 * les écarts verticaux entre boutons voisins ne changent pas.
 */
export function rayonXPourLargeur(
  angles: readonly number[],
  m: MesuresMenu,
  largeurEcran: number,
  rayonMin: number,
  largeurs?: readonly number[],
  marge = 8,
): number {
  for (let rayonX = m.rayon; rayonX > rayonMin; rayonX -= 2) {
    const b = boiteMenu(angles, { ...m, rayonX }, largeurs);
    if (b.gauche + b.droite <= largeurEcran - 2 * marge) return rayonX;
  }
  return Math.min(m.rayon, rayonMin);
}

/** Bas de la fiche, mesuré depuis le centre du cercle (au-dessus, donc négatif). */
export function basDeLaCarte(angles: readonly number[], m: MesuresMenu): number {
  return -(hautDesBoutons(angles, m) + m.ecart);
}

/** Rectangle décalé de `p`. */
export function decaler(r: Rect, p: Point): Rect {
  return { gauche: r.gauche + p.x, droite: r.droite + p.x, haut: r.haut + p.y, bas: r.bas + p.y };
}

/** Rectangle agrandi de `marge` de chaque côté. */
export function agrandir(r: Rect, marge: number): Rect {
  return {
    gauche: r.gauche - marge,
    droite: r.droite + marge,
    haut: r.haut - marge,
    bas: r.bas + marge,
  };
}

/** Rectangle d'une boîte, autour de son centre posé en (0, 0). */
export function rectDeBoite(b: Boite): Rect {
  return { gauche: -b.gauche, droite: b.droite, haut: -b.haut, bas: b.bas };
}

/**
 * Les parties touchables du menu en cercle, autour de son centre (0, 0) : la fiche, puis chaque
 * bouton entier (disque et libellé, sur toute la largeur du libellé : c'est la taille du bouton).
 * `largeurs` : largeur réelle de chaque libellé (mesurée à l'écran), sinon `m.largeurLibelle`.
 */
export function piecesMenu(
  angles: readonly number[],
  m: MesuresMenu,
  largeurs?: readonly number[],
): Rect[] {
  const basCarte = basDeLaCarte(angles, m);
  const carte: Rect = {
    gauche: -m.carte.largeur / 2,
    droite: m.carte.largeur / 2,
    haut: basCarte - m.carte.hauteur,
    bas: basCarte,
  };
  const boutons = rectsMenu(angles, m, largeurs).map(({ disque, libelle }) => ({
    gauche: Math.min(disque.gauche, libelle.gauche),
    droite: Math.max(disque.droite, libelle.droite),
    haut: Math.min(disque.haut, libelle.haut),
    bas: Math.max(disque.bas, libelle.bas),
  }));
  return [carte, ...boutons];
}

/** Valeurs de `min` à `max` tous les `pas`, `max` et `depart` compris (seul `depart` si min > max). */
function valeursEntre(min: number, max: number, pas: number, depart: number): number[] {
  if (min >= max) return [depart];
  const res = [depart, max];
  for (let v = min; v < max; v += pas) res.push(v);
  return res;
}

/**
 * Pose une boîte (le menu en cercle) au plus près du point voulu, dans l'écran, sans recouvrir
 * les contrôles fixes (`obstacles`, en px d'écran) :
 * 1. d'abord avec toute la boîte à l'écart des contrôles (le plus lisible) ;
 * 2. sinon en gardant seulement chaque partie touchable (`pieces`) à l'écart ;
 * 3. sinon (écran trop petit), simplement recalée dans l'écran.
 * `pieces` sont données autour du centre (0, 0) ; `marge` sépare aussi des contrôles.
 */
export function placerEnEvitant(
  voulu: Point,
  boite: Boite,
  pieces: readonly Rect[],
  ecran: Ecran,
  obstacles: readonly Rect[],
  marge = 8,
  pas = 8,
): Point {
  const base = recalerDansEcran(voulu, boite, ecran, marge);
  if (obstacles.length === 0) return base;
  const libre = (c: Point, rects: readonly Rect[]) =>
    rects.every((r) => {
      const ici = agrandir(decaler(r, c), marge);
      return obstacles.every((o) => !chevauche(ici, o));
    });
  const xs = valeursEntre(marge + boite.gauche, ecran.largeur - marge - boite.droite, pas, base.x);
  const ys = valeursEntre(marge + boite.haut, ecran.hauteur - marge - boite.bas, pas, base.y);
  for (const rects of [[rectDeBoite(boite)], pieces]) {
    if (libre(base, rects)) return base;
    let meilleur: Point | null = null;
    let distance = Infinity;
    for (const x of xs) {
      for (const y of ys) {
        const d = (x - voulu.x) ** 2 + (y - voulu.y) ** 2;
        if (d < distance && libre({ x, y }, rects)) {
          meilleur = { x, y };
          distance = d;
        }
      }
    }
    if (meilleur) return meilleur;
  }
  return base;
}
