/**
 * Plan de la Prairie (8 × 8 unités, centrée sur l'origine, x et z de -4 à 4).
 * La caméra isométrique regarde depuis (+x, +y, +z) : le coin (4, 4) est devant,
 * le coin (-4, -4) au fond. Un seul endroit pour placer les choses.
 */
import { dispositionDepart } from '@foliii/game-core';
import { centreObjet, type ObjetId } from './placementScene';

export const TAILLE = 8;

/**
 * Bande du village (décision de Fabio, 12 décembre 2026) : l'île est agrandie de deux rangées de
 * cases le long de ses deux côtés de devant (z de 4 à 6 et x de 4 à 6), hors de la clôture. Le
 * chemin des villageois y va du coin gauche au coin droit, avec une porte magique à chaque bout.
 * La grille de la ferme (8 × 8, x et z de -4 à 4) ne change pas.
 */
export const BANDE_VILLAGE = 2;

/** L'île entière (ferme + bande du village) : un carré de 10 × 10 cases. */
export const ILE = {
  xMin: -TAILLE / 2,
  xMax: TAILLE / 2 + BANDE_VILLAGE,
  zMin: -TAILLE / 2,
  zMax: TAILLE / 2 + BANDE_VILLAGE,
  cote: TAILLE + BANDE_VILLAGE,
  /** Centre de l'île (x = z). */
  centre: BANDE_VILLAGE / 2,
} as const;

/** Tuiles de chemin (indices de colonne i et de rangée j, de 0 à 7 ; x = i - 3.5). */
export const CHEMIN: ReadonlyArray<readonly [number, number]> = [
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [1, 7],
  // J3 : le chemin tourne au bout et file jusqu'au portillon de la barrière du village.
  [2, 7],
  [3, 7],
  [4, 7],
];

export const CABANE = { x: -2.5, z: -2.85 } as const;
/**
 * Centre de la case de départ d'un objet déplaçable (`caseDepart` de @foliii/content). Le nid,
 * Piquou et la boîte aux lettres se déplacent comme les autres objets (décision de Fabio du
 * 12 décembre 2026) : la scène les pose à leur pose courante (`poseObjet`), ces positions ne
 * servent que de repère de départ (tests, galerie).
 */
function centreDepart(objet: ObjetId): { x: number; z: number } {
  const [x, z] = centreObjet(objet, dispositionDepart()[objet]);
  return { x, z };
}

/** Piquou, le cactus, à sa case de départ : au bord gauche, à côté du chemin. */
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
 * Clôture basse : distance au centre et porte (ouverture) sur le devant, au bout du chemin.
 * J3 : la porte est le portillon de la barrière du village (section 4, x de 0 à 0,96), bien au
 * milieu de l'écran : les villageois attendent juste devant (voir marchePlan.ts).
 */
export const CLOTURE = { bord: 3.85, poteaux: 9, porteDevant: 4 } as const;

/**
 * Nid douillet (J2) : un panier rond en feutre de 2 × 2 cases, à sa case de départ juste à droite
 * de la cabane, entre elle et le coin repas. Il se déplace comme les autres objets (sauf pendant
 * une sieste). `rayon` : le panier tient dans ses 2 × 2 cases (bord à 5 cm du bord de l'emprise).
 */
export const NID = { ...centreDepart('nid'), rayon: 0.95 } as const;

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
 * Zone où les cochons d'Inde se promènent (rectangle sans obstacle). Assez grande pour 12
 * cochons d'Inde (cabane agrandie en J3), avec ECART et l'échelle de foule : elle déborde un
 * peu sur le chemin à gauche (les cochons d'Inde y trottinent volontiers).
 */
export const ENCLOS = { xMin: -2.0, xMax: 3.1, zMin: -1.25, zMax: 3.1 } as const;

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

/** Points de départ des cochons d'Inde, dans l'ordre de la liste. */
export const DEPARTS: ReadonlyArray<readonly [number, number]> = [
  [0.2, 1.4],
  [2.0, 0.0],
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
export function departs(n: number): Array<readonly [number, number]> {
  const pris: Array<readonly [number, number]> = DEPARTS.slice(0, n);
  if (pris.length >= n) return pris;
  const pas = 0.5;
  const candidats: Array<readonly [number, number]> = [];
  for (let x = ENCLOS.xMin + MARGE_ENCLOS; x <= ENCLOS.xMax - MARGE_ENCLOS + 1e-6; x += pas) {
    for (let z = ENCLOS.zMin + MARGE_ENCLOS; z <= ENCLOS.zMax - MARGE_ENCLOS + 1e-6; z += pas) {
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

/** Petites fleurs décoratives hors de l'enclos. */
export const FLEURS: ReadonlyArray<readonly [number, number]> = [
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

/** Petit hasard fixe (toujours le même) pour varier les tuiles sans Math.random. */
export function hasardFixe(i: number, j: number): number {
  const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
