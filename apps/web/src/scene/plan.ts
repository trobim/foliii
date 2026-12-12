/**
 * Plan de la Prairie : une ferme carrée de `taille` cases (8, 10, 12 ou 14 selon le niveau de la
 * cabane, `tailleGrille(ferme)` de game-core), centrée sur l'origine (x et z de -T/2 à T/2).
 * La caméra regarde depuis (+x, +y, +z) : le coin (T/2, T/2) est devant, le coin (-T/2, -T/2)
 * au fond. Un seul endroit pour placer les choses : `planDe(taille)`.
 *
 * Anneau de cases (Fabio, 12 décembre 2026) : à chaque évolution de la cabane, la ferme gagne une
 * rangée de cases tout autour (d = (T - 8) / 2 de chaque côté). Chaque élément fixe suit le
 * bord dont il est voisin : la cabane le coin du fond à gauche, les fleurs le bord le plus proche ;
 * l'enclos des cochons d'Inde s'agrandit de tous les côtés, en restant devant la cabane.
 * Les objets déplaçables (foin, gamelle, biberon, mangeoire, abreuvoir, et aussi le nid, Piquou et
 * la boîte aux lettres : « tout se déplace », Fabio, 12 décembre 2026) suivent leurs poses
 * (placementScene.ts) ; NID, CACTUS et BOITE ne donnent que leur place de départ.
 */
import { OBJETS_DEPLACABLES, type ObjetId } from '@foliii/content';
import { casesDe, dispositionDepart } from '@foliii/game-core';
import {
  RETRAIT_CLOTURE,
  cabaneDeNiveau,
  niveauDeTaille,
  rectCabane,
  tailleDeNiveau,
  type NiveauCabaneScene,
  type RectSol,
} from './cabaneScene';

/** Côté de la ferme au départ (cabane niveau 1). */
export const TAILLE_DEPART = tailleDeNiveau(1);

/**
 * Bande du village (décision de Fabio, 12 décembre 2026) : l'île porte deux rangées de cases de
 * plus le long des deux côtés de devant de la ferme (z de T/2 à T/2 + 2 et x de T/2 à T/2 + 2),
 * hors de la clôture. Le chemin des villageois y va du coin gauche au coin droit, avec une porte
 * magique à chaque bout.
 */
export const BANDE_VILLAGE = 2;

type Point = readonly [number, number];

/** L'île entière (ferme + bande du village) : x de, x à, z de, z à, côté et centre (x = z). */
export interface Ile {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  cote: number;
  centre: number;
}

/** L'île d'une ferme de côté `taille` : un carré de taille + 2 cases. */
export function ileDeTaille(taille: number): Ile {
  return {
    xMin: -taille / 2,
    xMax: taille / 2 + BANDE_VILLAGE,
    zMin: -taille / 2,
    zMax: taille / 2 + BANDE_VILLAGE,
    cote: taille + BANDE_VILLAGE,
    centre: BANDE_VILLAGE / 2,
  };
}

/** Rectangle où se promènent les cochons d'Inde. */
export interface Enclos {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Tout ce qui se place sur une ferme de côté `taille`. */
export interface PlanFerme {
  taille: number;
  /** Rangées ajoutées de chaque côté depuis la ferme de départ (0 à 3). */
  decalage: number;
  /** Niveau de la cabane qui va avec cette taille (1 à 4). */
  niveau: number;
  ile: Ile;
  /** Clôture basse : distance au centre, nombre de poteaux par côté, ouverture devant (portillon). */
  cloture: { bord: number; poteaux: number; porteDevant: number };
  cabane: NiveauCabaneScene;
  /** Rectangle de la cabane, zone d'appui comprise : le décor fixe se pose en dehors. */
  rectCabane: RectSol;
  /** Tuiles du chemin intérieur (colonne i et rangée j, de 0 à T - 1 ; x = i - T/2 + 0,5). */
  chemin: ReadonlyArray<Point>;
  /**
   * De combien le long de la clôture de gauche (fleurs et champignons voisins) avance vers le
   * devant, pour laisser la place à une grande cabane (0 tant qu'elle tient).
   */
  avanceGauche: number;
  enclos: Enclos;
  /** Petites fleurs décoratives hors de l'enclos. */
  fleurs: ReadonlyArray<Point>;
}

/**
 * Centre de la case de départ d'un objet déplaçable (`caseDepart` de @foliii/content), dans le
 * repère des poses : le centre de la case (i, j) est x = i − 3,5, z = j − 3,5 quelle que soit la
 * taille de la ferme (voir placementScene.ts). Le nid, Piquou et la boîte aux lettres se déplacent
 * comme les autres objets (décision de Fabio du 12 décembre 2026) : la scène les pose à leur pose
 * courante (`poseObjet`), ces positions ne servent que de repère de départ (tests, galerie, fleurs).
 */
function centreDepart(objet: ObjetId): { x: number; z: number } {
  const cases = casesDe(objet, dispositionDepart()[objet], 0);
  const moyenne = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  return { x: moyenne(cases.map((c) => c.i)) - 3.5, z: moyenne(cases.map((c) => c.j)) - 3.5 };
}

/** Rayon du nid douillet : le panier tient dans ses 2 × 2 cases (bord à 5 cm de l'emprise). */
export const RAYON_NID = 0.95;

/** Piquou, le cactus, à sa case de départ : à droite du coude du chemin. */
export const CACTUS = centreDepart('piquou');
/**
 * Boîte aux lettres (J5, cadeaux des copains), à sa case de départ : contre la clôture de droite,
 * sur la bande d'herbe libre entre le coin repas et le coin de devant, à droite du milieu de
 * l'écran (entière et facile à toucher sur téléphone comme sur tablette). `rayon` : son
 * encombrement au sol (poteau, boîte et drapeau baissé), il tient dans sa case. `angle` :
 * orientation du modèle à la rotation 0 ; π/4 tourne le côté du drapeau face à la caméra, la
 * porte de profil vers la droite de l'écran.
 */
export const BOITE = { ...centreDepart('boite'), rayon: 0.42, angle: Math.PI / 4 } as const;

/**
 * Nid douillet (J2) : un panier rond en feutre de 2 × 2 cases, à sa case de départ au milieu de
 * la ferme, devant le coin repas. Il se déplace comme les autres objets (sauf pendant une sieste).
 */
export const NID = { ...centreDepart('nid'), rayon: RAYON_NID } as const;

/** Une place d'un parent dans le nid : x, z, angle. */
export type PlaceNid = readonly [number, number, number];

/**
 * Places des deux parents dans le nid de centre (x, z) : côte à côte, tournés vers la caméra
 * (x, z, angle), quelle que soit la rotation du nid (il est rond). La caméra regarde depuis
 * (+x, +z) : l'angle π/4 tourne la tête vers elle.
 */
export function placesNid(x: number, z: number): readonly [PlaceNid, PlaceNid] {
  return [
    [x - 0.42, z + 0.42, Math.PI / 4 - 0.25],
    [x + 0.42, z - 0.42, Math.PI / 4 + 0.25],
  ];
}

/** Places des parents dans le nid à sa case de départ. */
export const PLACES_NID = placesNid(NID.x, NID.z);

/**
 * Emprises (x de, x à, z de, z à) des objets toujours présents (nid, Piquou, boîte aux lettres) à
 * leur case de départ : les fleurs ne s'y posent pas.
 */
const EMPRISES_DEPART: ReadonlyArray<readonly [number, number, number, number]> =
  OBJETS_DEPLACABLES.filter((o) => o.achat === undefined && o.remplace === undefined).map((o) => {
    const cases = casesDe(o.id, dispositionDepart()[o.id], 0);
    const is = cases.map((c) => c.i - 4);
    const js = cases.map((c) => c.j - 4);
    return [Math.min(...is), Math.max(...is) + 1, Math.min(...js), Math.max(...js) + 1] as const;
  });

/** Marge entre le devant de la cabane et la zone de promenade (avant MARGE_ENCLOS). */
const DEVANT_CABANE = 0.6;
/** Ferme de départ : devant de la cabane, zone d'appui comprise (z). */
const DEVANT_DEPART = -1.75;

/** Petites fleurs de la ferme de départ ; elles suivent le bord le plus proche. */
const FLEURS_DEPART: ReadonlyArray<Point> = [
  // J5 : poussée vers le devant pour laisser sa place à la boîte aux lettres (case (7, 5)).
  [3.15, 2.05],
  [3.4, -0.6],
  [-0.9, 3.5],
  [1.4, 3.45],
  [-3.55, 1.6],
  [-1.6, -3.4],
  [3.3, 3.3],
  [3.45, -3.1],
];

/** Une coordonnée proche d'un bord (≥ 2,5 du centre) suit ce bord quand la ferme grandit. */
function versLeBord(v: number, d: number): number {
  return Math.abs(v) >= 2.5 ? v + Math.sign(v) * d : v;
}

function construirePlan(taille: number): PlanFerme {
  const t = Math.max(TAILLE_DEPART, Math.round(taille / 2) * 2);
  const demi = t / 2;
  const d = (t - TAILLE_DEPART) / 2;
  const niveau = niveauDeTaille(t);
  const cabane = cabaneDeNiveau(niveau, t);
  const devantCabane = cabane.z + cabane.profondeur / 2;

  // Chemin intérieur : de la porte de la cabane (colonne 1) jusqu'à la rangée de devant, puis
  // vers le portillon (colonne T/2, au milieu de la clôture de devant).
  const chemin: Point[] = [];
  const debut = Math.round(devantCabane + demi);
  for (let j = debut; j < t; j++) chemin.push([1, j]);
  for (let i = 2; i <= demi; i++) chemin.push([i, t - 1]);

  const rect = rectCabane(cabane);
  // Le long de la clôture de gauche : fleurs et champignons (ambiancePlan.ts) avancent vers le
  // devant d'autant que le devant de la cabane.
  const avanceGauche = Math.max(0, rect[3] - DEVANT_DEPART);
  const surChemin = (x: number, z: number) =>
    chemin.some(
      ([i, j]) => Math.abs(x - (i - demi + 0.5)) < 0.7 && Math.abs(z - (j - demi + 0.5)) < 0.7,
    );

  // Les fleurs ne se posent ni sur la cabane, ni sur le chemin, ni sur le nid, Piquou ou la boîte
  // aux lettres à leur case de départ.
  const fleurs = FLEURS_DEPART.map(
    ([x, z]) =>
      [
        versLeBord(x, d),
        // Le long de la clôture de gauche, devant la cabane : elle avance avec la cabane.
        x <= -2.5 && Math.abs(z) < 2.5 ? z + avanceGauche : versLeBord(z, d),
      ] as const,
  ).filter(
    ([x, z]) =>
      !(x > rect[0] - 0.3 && x < rect[1] + 0.3 && z > rect[2] - 0.3 && z < rect[3] + 0.3) &&
      !surChemin(x, z) &&
      EMPRISES_DEPART.every(
        ([x0, x1, z0, z1]) => !(x > x0 - 0.15 && x < x1 + 0.15 && z > z0 - 0.15 && z < z1 + 0.15),
      ),
  );

  return {
    taille: t,
    decalage: d,
    niveau,
    ile: ileDeTaille(t),
    cloture: { bord: demi - RETRAIT_CLOTURE, poteaux: t + 1, porteDevant: demi },
    cabane,
    rectCabane: rect,
    chemin,
    avanceGauche,
    // Assez grande pour 12 cochons d'Inde dès le départ, avec ECART et l'échelle de foule : elle
    // déborde un peu sur le chemin à gauche (les cochons d'Inde y trottinent volontiers), et
    // reste devant la cabane (les cochons d'Inde ne la traversent jamais).
    enclos: {
      xMin: -2 - d,
      xMax: demi - 0.9,
      zMin: devantCabane + DEVANT_CABANE,
      zMax: demi - 0.9,
    },
    fleurs,
  };
}

const PLANS = new Map<number, PlanFerme>();

/** Le plan d'une ferme de côté `taille` (8, 10, 12 ou 14), calculé une seule fois. */
export function planDe(taille: number = TAILLE_DEPART): PlanFerme {
  let p = PLANS.get(taille);
  if (!p) {
    p = construirePlan(taille);
    PLANS.set(taille, p);
  }
  return p;
}

/**
 * Distance minimale entre deux cochons d'Inde adultes (centre à centre) ; pour un bébé, elle
 * suit sa taille (voir `ecartEntre`).
 */
export const ECART = 1.9;

/**
 * Échelle « foule » : jusqu'à 4 cochons d'Inde, ils gardent leur grande taille ; au-delà, ils
 * rapetissent un peu (0,8 à 8, jusqu'à 0,7 à 10 et plus) pour tenir tous dans l'enclos sans
 * se marcher dessus. La scène passe d'une taille à l'autre en douceur.
 */
export function echelleFoule(n: number): number {
  return n <= 4 ? 1 : Math.max(0.7, 1 - 0.05 * (n - 4));
}

/**
 * Distance minimale entre deux cochons d'Inde de tailles affichées `a` et `b` (1 = adulte sans
 * effet de foule) : elle suit leur taille.
 */
export function ecartEntre(a: number, b: number): number {
  return (ECART * (a + b)) / 2;
}

/**
 * Points de départ des cochons d'Inde, dans l'ordre de la liste : autour du nid à sa case de
 * départ (x de 0 à 2, z de −1 à 1), sans être dessus.
 */
export const DEPARTS: ReadonlyArray<readonly [number, number]> = [
  [0.1, 1.65],
  [2.6, -0.4],
  [-0.8, -0.4],
  [2.4, 2.4],
];

/** Marge à garder entre un cochon d'Inde et la clôture de l'enclos. */
export const MARGE_ENCLOS = 0.55;

/**
 * Points de départ distincts pour `n` cochons d'Inde : d'abord les places choisies à la main
 * (DEPARTS), puis, s'il en faut plus, les points d'une grille de l'enclos les plus éloignés
 * de ceux déjà pris. Deux cochons d'Inde ne partent jamais du même point.
 */
export function departs(
  n: number,
  enclos: Enclos = planDe().enclos,
): Array<readonly [number, number]> {
  const pris: Array<readonly [number, number]> = DEPARTS.slice(0, n);
  if (pris.length >= n) return pris;
  const pas = 0.5;
  const candidats: Array<readonly [number, number]> = [];
  for (let x = enclos.xMin + MARGE_ENCLOS; x <= enclos.xMax - MARGE_ENCLOS + 1e-6; x += pas) {
    for (let z = enclos.zMin + MARGE_ENCLOS; z <= enclos.zMax - MARGE_ENCLOS + 1e-6; z += pas) {
      candidats.push([x, z]);
    }
  }
  while (pris.length < n) {
    let meilleur: readonly [number, number] | undefined;
    let loin = -1;
    for (const c of candidats) {
      let proche = Infinity;
      for (const p of pris) proche = Math.min(proche, Math.hypot(p[0] - c[0], p[1] - c[1]));
      if (proche > loin) {
        loin = proche;
        meilleur = c;
      }
    }
    if (!meilleur || loin <= 0) {
      // Plus de place sur la grille (beaucoup de cochons d'Inde) : petit décalage unique.
      const k = pris.length;
      meilleur = [0.8 + Math.cos(k * 2.4) * 0.02 * k, 0.9 + Math.sin(k * 2.4) * 0.02 * k];
    }
    pris.push(meilleur);
  }
  return pris;
}

/** Saleté fixe (crottes et brins de foin), toujours au même endroit. */
export const CROTTES: ReadonlyArray<readonly [number, number]> = [
  [-0.9, 0.6],
  [-0.7, 0.75],
  [1.2, 2.6],
  [2.7, 1.2],
  [2.85, 1.05],
  [0.6, -0.9],
];
export const BRINS: ReadonlyArray<readonly [number, number, number]> = [
  [-1.1, 2.2, 0.4],
  [0.2, 2.9, 2.1],
  [1.6, -0.6, 1.2],
  [2.9, 2.6, 0.9],
  [-0.2, -1.0, 2.6],
  [1.0, 1.3, 0.2],
];

/** Petit hasard fixe (toujours le même) pour varier les tuiles sans Math.random. */
export function hasardFixe(i: number, j: number): number {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
