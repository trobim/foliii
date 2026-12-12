/**
 * L'enclos des copains (J6, décision de Fabio) vu par la scène : le 2e enclos (3 × 3 cases,
 * portillon à l'avant) où vivent au plus deux cochons d'Inde (`copainsEnclos` de game-core).
 * Module pur (pas de Three.js) : CochonPromeneur l'utilise à chaque image, les tests le vérifient.
 *
 * - Les copains se promènent à l'intérieur de la clôture basse (zone carrée, MARGE_DEDANS du
 *   bord), et seulement là ; les autres cochons d'Inde contournent ses 9 cases (`casesOccupees`).
 * - Pour entrer ou sortir, on passe par le portillon (porte dedans ↔ porte dehors), en
 *   contournant l'enclos et les objets posés (`contourner`, plus court chemin sur la grille). Si aucun chemin simple n'existe : petit saut
 *   et fondu doux (`fonduEnclos`), jamais de téléportation brutale.
 * - L'enclos déplacé emmène ses occupants (`suivreZone`).
 */
import type { Rotation } from '@foliii/content';
import type { Pose } from '@foliii/game-core';
import { cleCase, empriseObjet, surCaseOccupee, type CasesDuDecor } from './placementScene';
import { MARGE_ENCLOS, TAILLE_DEPART } from './plan';
import { tropPres, type Position, type Positions } from './voisins';

type Point = readonly [number, number];

/** Marge au bord de l'aire de promenade (celle de la grande prairie). */
const MARGE_AIRE = MARGE_ENCLOS;

/** Réglages de l'enclos des copains dans la scène. */
export const ENCLOS_COPAINS = {
  /** Distance entre le centre d'un copain et la clôture (son museau ne la traverse pas). */
  margeDedans: 0.7,
  /**
   * Distance entre la clôture et la porte dehors (devant le portillon). Avec `margeChemin`, elle
   * ne déborde pas de la case d'accès (1 case), seule case que game-core garde libre.
   */
  margeDehors: 0.6,
  /** Épaisseur d'un cochon d'Inde pour vérifier un chemin (rien de posé à moins de ça). */
  margeChemin: 0.35,
  /** Les copains se tiennent plus près l'un de l'autre que dans la grande prairie. */
  ecart: 0.8,
  /** Fondu : le cochon d'Inde rapetisse en sautillant (s), puis réapparaît avec un ressort. */
  descente: 0.3,
  /** Hauteur du petit saut du fondu (en tailles de cochon d'Inde). */
  saut: 0.35,
} as const;

/** Où est l'enclos des copains, et par où on y entre. */
export interface ZoneCopains {
  /** Centre de l'emprise 3 × 3. */
  x: number;
  z: number;
  /** Demi-côté de l'emprise (1,5) : dedans/dehors. */
  demiEmprise: number;
  /** Demi-côté de la zone de promenade (l'emprise moins `margeDedans`). */
  demi: number;
  rotation: Rotation;
  /** Direction de l'avant (portillon), vecteur unitaire (x, z). */
  avant: Point;
  /** Juste derrière le portillon, à l'intérieur (bord de la zone de promenade). */
  porteDedans: Point;
  /** Devant le portillon, dehors. */
  porteDehors: Point;
  /** La porte dehors est sur l'herbe libre, dans la clôture de la ferme. */
  dehorsLibre: boolean;
}

/** Avant de l'objet selon sa rotation (quarts de tour horaires, comme `casesDe` de game-core). */
const AVANTS: readonly Point[] = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];

/** Le point est-il sur l'herbe de la ferme (à `marge` de la clôture de bord `bord`) ? */
const dansFerme = (p: Point, bord: number, marge: number) =>
  Math.abs(p[0]) <= bord - marge && Math.abs(p[1]) <= bord - marge;

/** Le point est-il sur une case prise par un objet (à la marge d'un cochon d'Inde) ? */
const surObjet = (prises: ReadonlySet<string>, p: Point, taille: number) =>
  surCaseOccupee(prises, p[0], p[1], ENCLOS_COPAINS.margeChemin, taille);

/**
 * L'enclos des copains posé à `pose`, dans une ferme de côté `taille` dont la clôture est à
 * `bord` du centre. `prises` : cases prises par les objets (`casesOccupees`, enclos compris).
 */
export function zoneCopains(
  pose: Pose,
  taille: number = TAILLE_DEPART,
  prises: ReadonlySet<string> = new Set(),
  bord: number = taille / 2,
): ZoneCopains {
  const e = empriseObjet('enclos', pose, taille);
  const demiEmprise = Math.min(e.dx, e.dz);
  const demi = Math.max(0, demiEmprise - ENCLOS_COPAINS.margeDedans);
  const avant = AVANTS[pose.rotation]!;
  const [ax, az] = avant;
  const d = demiEmprise + ENCLOS_COPAINS.margeDehors;
  const porteDehors: Point = [e.x + ax * d, e.z + az * d];
  return {
    x: e.x,
    z: e.z,
    demiEmprise,
    demi,
    rotation: pose.rotation,
    avant,
    porteDedans: [e.x + ax * demi, e.z + az * demi],
    porteDehors,
    dehorsLibre:
      dansFerme(porteDehors, bord, ENCLOS_COPAINS.margeChemin) &&
      !surObjet(prises, porteDehors, taille),
  };
}

/** Le point (x, z) est-il dans l'emprise de l'enclos (à l'intérieur de sa clôture) ? */
export function dansEnclosCopains(zone: ZoneCopains, x: number, z: number): boolean {
  return Math.abs(x - zone.x) < zone.demiEmprise && Math.abs(z - zone.z) < zone.demiEmprise;
}

/** Le point (x, z) ramené dans la zone de promenade des copains. */
export function bornerZone(zone: ZoneCopains, x: number, z: number): [number, number] {
  const b = (v: number, c: number) => Math.min(c + zone.demi, Math.max(c - zone.demi, v));
  return [b(x, zone.x), b(z, zone.z)];
}

/**
 * Place de départ du copain numéro `rang` (0 ou 1) : en diagonale, chacun dans un coin de la
 * zone, assez loin l'un de l'autre. Au-delà (cas impossible en jeu), au centre.
 */
export function placeCopain(zone: ZoneCopains, rang: number): [number, number] {
  if (rang > 1) return [zone.x, zone.z];
  const k = zone.demi * 0.7 * (rang === 0 ? -1 : 1);
  return [zone.x + k, zone.z + k];
}

/**
 * Prochain point de promenade d'un copain : au hasard dans la zone, à au moins 0,5 de là où il
 * est et pas trop près de l'autre copain (écart resserré `ENCLOS_COPAINS.ecart`). `hasard`
 * rend un nombre de [0, 1[. `null` : rien trouvé en 12 essais (il attend un peu).
 */
export function choisirPromenade(
  zone: ZoneCopains,
  ici: Position,
  carte: Positions,
  hasard: () => number,
): [number, number] | null {
  for (let essai = 0; essai < 12; essai++) {
    const x = zone.x + (hasard() * 2 - 1) * zone.demi;
    const z = zone.z + (hasard() * 2 - 1) * zone.demi;
    if (Math.hypot(x - ici.x, z - ici.z) > 0.5 && !tropPres(carte, ici, x, z, ENCLOS_COPAINS.ecart))
      return [x, z];
  }
  return null;
}

/**
 * Le segment de `a` à `b` passe-t-il loin de toute case prise (`margeChemin`) ? Le point de
 * départ ne compte pas (un cochon d'Inde qui frôle un objet peut s'en éloigner).
 */
export function segmentLibre(
  prises: ReadonlySet<string>,
  a: Point,
  b: Point,
  taille: number = TAILLE_DEPART,
): boolean {
  const longueur = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.ceil(longueur / 0.1));
  for (let k = 1; k <= n; k++) {
    const u = k / n;
    if (surObjet(prises, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], taille))
      return false;
  }
  return true;
}

/**
 * Rectangle où un cochon d'Inde peut marcher : `aireFerme` (dans la clôture) pour les trajets
 * vers l'enclos, `planDe(taille).enclos` (la grande prairie) pour l'herbe libre.
 */
export interface Aire {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/**
 * Où un cochon d'Inde va se poser en sortant de l'enclos : un peu plus loin devant le portillon
 * (pour le laisser libre au copain qui suit).
 */
export const devantPortillon = (zone: ZoneCopains): Point => [
  zone.porteDehors[0] + zone.avant[0] * 1.2,
  zone.porteDehors[1] + zone.avant[1] * 1.2,
];

/** L'herbe dans la clôture de la ferme (bord à `bord` du centre). */
export const aireFerme = (bord: number): Aire => ({
  xMin: -bord,
  xMax: bord,
  zMin: -bord,
  zMax: bord,
});

/**
 * Cases où l'on ne passe pas à pied : celles des objets posés (`prises`) et celles du décor fixe
 * (cabane, nid, cactus, boîte aux lettres : `casesDuDecor`).
 */
export function casesSansPassage(prises: ReadonlySet<string>, decor: CasesDuDecor): Set<string> {
  const r = new Set(prises);
  for (const c of [...decor.cabane, ...decor.nid, ...decor.cactus, ...decor.boite])
    r.add(cleCase(c));
  return r;
}

/** Pas de la grille de recherche de chemin : demi-cases, alignée sur les centres et les bords des cases. */
const PAS = 0.5;

/** Le point ramené dans l'aire (à `marge` de son bord). */
export function dansAire(aire: Aire, p: Point, marge = 0): [number, number] {
  return [
    Math.min(aire.xMax - marge, Math.max(aire.xMin + marge, p[0])),
    Math.min(aire.zMax - marge, Math.max(aire.zMin + marge, p[1])),
  ];
}

/**
 * Chemin à pied de `a` à `b` dans l'aire de promenade, loin de toute case prise (l'enclos des
 * copains compris) : recherche du plus court chemin (A*) sur une grille de demi-cases, puis
 * lissé en lignes droites. Les étapes se terminent par `b`. `null` : pas de chemin (fondu).
 */
export function contourner(
  a: Point,
  b: Point,
  prises: ReadonlySet<string>,
  aire: Aire,
  taille: number = TAILLE_DEPART,
): Point[] | null {
  if (segmentLibre(prises, a, b, taille)) return [b];
  // Nœuds à `margeChemin` du bord de l'aire au moins (la clôture basse, comme les objets).
  const m = ENCLOS_COPAINS.margeChemin - 1e-6;
  const i0 = Math.ceil((aire.xMin + m) / PAS);
  const j0 = Math.ceil((aire.zMin + m) / PAS);
  const ni = Math.floor((aire.xMax - m) / PAS) - i0 + 1;
  const nj = Math.floor((aire.zMax - m) / PAS) - j0 + 1;
  if (ni <= 0 || nj <= 0) return null;
  const point = (n: number): Point => [(i0 + (n % ni)) * PAS, (j0 + Math.floor(n / ni)) * PAS];
  const libre = new Uint8Array(ni * nj);
  for (let n = 0; n < ni * nj; n++) libre[n] = surObjet(prises, point(n), taille) ? 0 : 1;
  // Accroches : les nœuds libres tout près de a et de b, joignables en ligne droite. Un point
  // posé sur un objet (ou qui le frôle) s'en écarte vers les nœuds libres les plus proches.
  const accroches = (p: Point) => {
    const d = (n: number) => {
      const q = point(n);
      return Math.hypot(q[0] - p[0], q[1] - p[1]);
    };
    const r: number[] = [];
    if (surObjet(prises, p, taille)) {
      let dMin = Infinity;
      for (let n = 0; n < ni * nj; n++) if (libre[n]) dMin = Math.min(dMin, d(n));
      for (let n = 0; n < ni * nj; n++) if (libre[n] && d(n) <= dMin + PAS * 0.75) r.push(n);
      return r;
    }
    for (let n = 0; n < ni * nj; n++) {
      if (libre[n] && d(n) <= PAS * 1.5 && segmentLibre(prises, p, point(n), taille)) r.push(n);
    }
    return r;
  };
  const departs = accroches(a);
  const arrivees = new Set(accroches(b));
  if (departs.length === 0 || arrivees.size === 0) return null;
  const cout = new Float64Array(ni * nj).fill(Infinity);
  const venu = new Int32Array(ni * nj).fill(-1);
  const ouverts = new Set<number>();
  const h = (n: number) => {
    const q = point(n);
    return Math.hypot(q[0] - b[0], q[1] - b[1]);
  };
  for (const n of departs) {
    const q = point(n);
    cout[n] = Math.hypot(q[0] - a[0], q[1] - a[1]);
    ouverts.add(n);
  }
  let fin = -1;
  while (ouverts.size > 0) {
    let n = -1;
    let meilleur = Infinity;
    for (const m of ouverts) {
      const f = cout[m]! + h(m);
      if (f < meilleur) {
        meilleur = f;
        n = m;
      }
    }
    ouverts.delete(n);
    if (arrivees.has(n)) {
      fin = n;
      break;
    }
    const ci = n % ni;
    const cj = Math.floor(n / ni);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const vi = ci + di;
        const vj = cj + dj;
        if ((di === 0 && dj === 0) || vi < 0 || vj < 0 || vi >= ni || vj >= nj) continue;
        const v = vj * ni + vi;
        if (!libre[v]) continue;
        const c = cout[n]! + Math.hypot(di, dj) * PAS;
        if (c >= cout[v]!) continue;
        // En diagonale, les deux voisins droits doivent être libres (pas de coin coupé).
        if (di !== 0 && dj !== 0 && (!libre[cj * ni + vi] || !libre[vj * ni + ci])) continue;
        cout[v] = c;
        venu[v] = n;
        ouverts.add(v);
      }
    }
  }
  if (fin < 0) return null;
  const noeuds: Point[] = [];
  for (let n = fin; n >= 0; n = venu[n]!) noeuds.unshift(point(n));
  noeuds.push(b);
  // Lissage : de chaque étape, droit vers la plus lointaine qu'on voit sans rien toucher.
  const etapes: Point[] = [];
  let ici = a;
  let k = 0;
  while (k < noeuds.length) {
    let loin = k;
    for (let m = noeuds.length - 1; m > k; m--) {
      if (segmentLibre(prises, ici, noeuds[m]!, taille)) {
        loin = m;
        break;
      }
    }
    ici = noeuds[loin]!;
    etapes.push(ici);
    k = loin + 1;
  }
  return etapes;
}

/** Un déplacement vers ou depuis l'enclos : des étapes à pied, ou un fondu vers `vers`. */
export type Trajet = { etapes: Point[] } | { fondu: Point };

/**
 * Entrer dans l'enclos depuis `depuis`, dehors : à pied jusqu'à la porte dehors (en contournant
 * l'enclos et les objets, dans l'aire de promenade ; depuis le nid, on rejoint d'abord l'aire),
 * puis le portillon jusqu'à la porte dedans. Sinon (porte bloquée, pas de chemin), fondu à la
 * place `place` (dans la zone).
 */
export function trajetEntree(
  zone: ZoneCopains,
  depuis: Point,
  place: Point,
  prises: ReadonlySet<string>,
  aire: Aire,
  taille: number = TAILLE_DEPART,
): Trajet {
  if (!zone.dehorsLibre) return { fondu: place };
  const entree = dansAire(aire, depuis, ENCLOS_COPAINS.margeChemin);
  const avant: Point[] =
    Math.hypot(entree[0] - depuis[0], entree[1] - depuis[1]) > 0.05 ? [entree] : [];
  const chemin = contourner(entree, zone.porteDehors, prises, aire, taille);
  if (!chemin) return { fondu: place };
  return { etapes: [...avant, ...chemin, zone.porteDedans] };
}

/**
 * Sortir de l'enclos : jusqu'à la porte dedans, le portillon, la porte dehors, puis on continue à
 * pied vers `secours` (herbe libre de la prairie, `herbeLibre`, pour libérer le portillon) ou,
 * avec `vers` (le nid), vers le point de l'aire le plus proche de `vers` (la marche vers le nid
 * fait le reste), si un chemin existe. Porte bloquée : fondu vers `vers`, sinon vers `secours`.
 */
export function trajetSortie(
  zone: ZoneCopains,
  prises: ReadonlySet<string>,
  secours: Point,
  aire: Aire,
  vers: Point | null = null,
  taille: number = TAILLE_DEPART,
): Trajet {
  if (!zone.dehorsLibre) return { fondu: vers ?? secours };
  const sortie: Point[] = [zone.porteDedans, zone.porteDehors];
  const but = vers ? dansAire(aire, vers, ENCLOS_COPAINS.margeChemin) : secours;
  const suite = contourner(zone.porteDehors, but, prises, aire, taille);
  return { etapes: suite ? [...sortie, ...suite] : sortie };
}

/**
 * Herbe libre de l'aire de promenade la plus proche de `pres` : points de la grille des
 * demi-cases, hors des cases prises et acceptés par `accepte` (loin des autres cochons d'Inde).
 * `pres` s'il n'y en a aucun.
 */
export function herbeLibre(
  aire: Aire,
  prises: ReadonlySet<string>,
  pres: Point,
  taille: number = TAILLE_DEPART,
  accepte: (x: number, z: number) => boolean = () => true,
): Point {
  let meilleur: Point = pres;
  let proche = Infinity;
  for (let x = aire.xMin + MARGE_AIRE; x <= aire.xMax - MARGE_AIRE + 1e-6; x += PAS) {
    for (let z = aire.zMin + MARGE_AIRE; z <= aire.zMax - MARGE_AIRE + 1e-6; z += PAS) {
      if (surObjet(prises, [x, z], taille) || !accepte(x, z)) continue;
      const d = Math.hypot(x - pres[0], z - pres[1]);
      if (d < proche) {
        proche = d;
        meilleur = [x, z];
      }
    }
  }
  return meilleur;
}

/**
 * L'enclos a bougé (déplacé par l'enfant, ou relogé quand la ferme grandit) : où va l'occupant
 * qui était en (x, z) dans l'`ancienne` zone. Même place par rapport à l'enclos, tournée avec lui,
 * ramenée dans la zone de promenade.
 */
export function suivreZone(
  ancienne: ZoneCopains,
  nouvelle: ZoneCopains,
  x: number,
  z: number,
): [number, number] {
  const rx = x - ancienne.x;
  const rz = z - ancienne.z;
  // Même convention que la scène : rotation.y = −rotation × π/2.
  const a = (-(nouvelle.rotation - ancienne.rotation) * Math.PI) / 2;
  const c = Math.round(Math.cos(a));
  const s = Math.round(Math.sin(a));
  return bornerZone(nouvelle, nouvelle.x + rx * c + rz * s, nouvelle.z - rx * s + rz * c);
}

/** Même enclos (même centre et même rotation) ? */
export const memeZone = (a: ZoneCopains | null, b: ZoneCopains | null): boolean =>
  a === b || (a !== null && b !== null && a.x === b.x && a.z === b.z && a.rotation === b.rotation);

/**
 * Fondu doux `t` secondes après son début : le cochon d'Inde rapetisse en faisant un petit saut
 * (`descente`), change de place (`passe` devient vrai), puis réapparaît avec le ressort donné
 * (`ressortApparition`), comme un bébé qui naît. `fini` quand le ressort est posé.
 */
export function fonduEnclos(
  t: number,
  ressort: (t: number) => number,
  dureeRessort: number,
): { echelle: number; hauteur: number; passe: boolean; fini: boolean } {
  const { descente, saut } = ENCLOS_COPAINS;
  if (!(t >= 0)) return { echelle: 1, hauteur: 0, passe: false, fini: false };
  if (t < descente) {
    const u = t / descente;
    return {
      echelle: 1 - u * u * (3 - 2 * u),
      hauteur: Math.sin(Math.PI * u) * saut,
      passe: false,
      fini: false,
    };
  }
  const r = t - descente;
  if (r >= dureeRessort) return { echelle: 1, hauteur: 0, passe: true, fini: true };
  return { echelle: Math.max(0, ressort(r)), hauteur: 0, passe: true, fini: false };
}
