/**
 * Plan de la Prairie : une ferme carrée de `taille` cases (8, 10, 12 ou 14 selon le niveau de la
 * cabane, `tailleGrille(ferme)` de game-core), centrée sur l'origine (x et z de -T/2 à T/2).
 * La caméra regarde depuis (+x, +y, +z) : le coin (T/2, T/2) est devant, le coin (-T/2, -T/2)
 * au fond. Un seul endroit pour placer les choses : `planDe(taille)`.
 *
 * Anneau de cases (Fabio, 12 décembre 2026) : à chaque évolution de la cabane, la ferme gagne une
 * rangée de cases tout autour (d = (T - 8) / 2 de chaque côté). Chaque élément fixe suit le
 * bord dont il est voisin : les fleurs le bord le plus proche ; l'enclos des cochons d'Inde
 * s'agrandit de tous les côtés, en restant devant la cabane de départ.
 * Tous les objets déplaçables (la cabane depuis l'étape B, le foin, la gamelle, le biberon, la
 * mangeoire, l'abreuvoir, le nid, Piquou et la boîte aux lettres : « tout se déplace », Fabio,
 * 12 décembre 2026) suivent leurs poses (placementScene.ts), et le chemin les suit (`cheminCabane`
 * de game-core) ; `cabane`, NID, CACTUS et BOITE ne donnent que leur place de départ. Les fleurs
 * et les détails d'ambiance se cachent sous les objets et le chemin, là où ils sont.
 */
import {
  COTES_FERME,
  EXTENSIONS,
  EXTENSIONS_ACHETABLES,
  type CoteFerme,
  type ObjetId,
} from '@foliii/content';
import { casesDe, dispositionDepart } from '@foliii/game-core';
import {
  SANS_BANDES,
  cleBandes,
  formeDe,
  type BandesScene,
  type FormeScene,
  type Rect,
} from './formeScene';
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

/**
 * Coin des aventures (choix de Fabio, 19 décembre 2026, rendu PORTAIL4 option 1) : une bande de
 * AVENTURE rangées au fond de l'île, derrière la route, hors de l'enclos. La place des cristaux
 * (départ vers les mondes) et la course y vivent (aventurePlan.ts).
 */
// Clairière dans les nuages (choix de Fabio, 19 décembre 2026 au soir) : la course et les mondes
// sont derrière les passages entre les nuages (Nuages.tsx) ; la bande du fond n'existe plus.
export const AVENTURE = 0;

/**
 * L'île entière (choix de Fabio, 19 décembre 2026) : UN CARRÉ parfait, sans rien qui dépasse.
 * Du dedans vers le dehors :
 * - la ferme (clôture), plus la bande réservée au prochain terrain à vendre (`reserve`) : elle
 *   attend, en herbe, entre la clôture et la route ; une fois achetée, la clôture l'englobe ;
 * - la route des villageois, BANDE_VILLAGE cases tout autour (`route` : son bord extérieur) ;
 * - au fond, le coin des aventures (`aventure`, AVENTURE rangées) ;
 * - de l'herbe pour faire un carré (moitié de chaque côté de l'axe le plus court).
 * x de, x à, z de, z à, largeur (selon x), profondeur (selon z) : égales (`cote`), centre.
 */
export interface Ile {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  largeur: number;
  profondeur: number;
  cote: number;
  centreX: number;
  centreZ: number;
  /** La ferme (clôture comprise). */
  ferme: Rect;
  /** Dedans de la route : la ferme et la bande réservée au prochain terrain. */
  interieur: Rect;
  /** Bord extérieur de la route des villageois (un anneau autour de `interieur`). */
  route: Rect;
  /** Coin des aventures, au fond : toute la largeur de l'île, de son bord à la route. */
  aventure: Rect;
  /** Le côté et la bande réservés au prochain terrain à vendre, s'il en reste un. */
  reserve: { cote: CoteFerme; rect: Rect } | null;
}

/** Le rectangle `r` agrandi de `m` de chaque côté. */
function grandi(r: Rect, m: number): Rect {
  return { xMin: r.xMin - m, xMax: r.xMax + m, zMin: r.zMin - m, zMax: r.zMax + m };
}

/** La bande de EXTENSIONS.largeur collée au côté `cote` du rectangle `r`, dehors. */
export function bandeContre(cote: CoteFerme, r: Rect): Rect {
  const L = EXTENSIONS.largeur;
  switch (cote) {
    case 'gauche':
      return { xMin: r.xMin - L, xMax: r.xMin, zMin: r.zMin, zMax: r.zMax };
    case 'droite':
      return { xMin: r.xMax, xMax: r.xMax + L, zMin: r.zMin, zMax: r.zMax };
    case 'arriere':
      return { xMin: r.xMin, xMax: r.xMax, zMin: r.zMin - L, zMax: r.zMin };
    case 'avant':
      return { xMin: r.xMin, xMax: r.xMax, zMin: r.zMax, zMax: r.zMax + L };
  }
}

/**
 * Le côté du prochain terrain à vendre pour ces bandes achetées : le premier côté libre (ordre de
 * COTES_FERME, comme `cotesLibres` de game-core et `terrainsEnScene`), s'il reste une extension à
 * acheter ; sinon `null`.
 */
export function coteReserve(bandes: BandesScene): CoteFerme | null {
  const achetees = COTES_FERME.reduce((n, c) => n + bandes[c], 0);
  if (achetees >= EXTENSIONS_ACHETABLES.length) return null;
  return COTES_FERME.find((c) => bandes[c] < EXTENSIONS.parCote) ?? null;
}

/**
 * L'île d'une ferme dont la clôture entoure le rectangle `ferme` (unités de la scène), avec la
 * bande du prochain terrain réservée du côté `reserve` (voir `Ile`).
 */
export function ileDeRect(ferme: Rect, reserve: CoteFerme | null = null): Ile {
  const bande = reserve ? bandeContre(reserve, ferme) : null;
  const interieur: Rect = bande
    ? {
        xMin: Math.min(ferme.xMin, bande.xMin),
        xMax: Math.max(ferme.xMax, bande.xMax),
        zMin: Math.min(ferme.zMin, bande.zMin),
        zMax: Math.max(ferme.zMax, bande.zMax),
      }
    : { ...ferme };
  const route = grandi(interieur, BANDE_VILLAGE);
  const brut = { ...route, zMin: route.zMin - AVENTURE };
  const largeur0 = brut.xMax - brut.xMin;
  const profondeur0 = brut.zMax - brut.zMin;
  const cote = Math.max(largeur0, profondeur0);
  // De l'herbe pour faire un carré : moitié de chaque côté (en cases entières).
  const ajoutX = cote - largeur0;
  const ajoutZ = cote - profondeur0;
  const xMin = brut.xMin - Math.floor(ajoutX / 2);
  const zMin = brut.zMin - Math.floor(ajoutZ / 2);
  const xMax = xMin + cote;
  const zMax = zMin + cote;
  return {
    xMin,
    xMax,
    zMin,
    zMax,
    largeur: cote,
    profondeur: cote,
    cote,
    centreX: (xMin + xMax) / 2,
    centreZ: (zMin + zMax) / 2,
    ferme: { ...ferme },
    interieur,
    route,
    aventure: { xMin, xMax, zMin, zMax: route.zMin },
    reserve: reserve && bande ? { cote: reserve, rect: bande } : null,
  };
}

/**
 * Une île toute simple qui couvre le rectangle `r` (ni route ni coin des aventures) : l'île du
 * Mont Givre, ou un cadre de vue.
 */
export function ileSimple(r: Rect): Ile {
  const largeur = r.xMax - r.xMin;
  const profondeur = r.zMax - r.zMin;
  return {
    ...r,
    largeur,
    profondeur,
    cote: Math.max(largeur, profondeur),
    centreX: (r.xMin + r.xMax) / 2,
    centreZ: (r.zMin + r.zMax) / 2,
    ferme: { ...r },
    interieur: { ...r },
    route: { ...r },
    aventure: { ...r },
    reserve: null,
  };
}

/** L'île d'une ferme de côté `taille` sans extension (le prochain terrain réservé à gauche). */
export function ileDeTaille(taille: number): Ile {
  return ileDeRect(
    { xMin: -taille / 2, xMax: taille / 2, zMin: -taille / 2, zMax: taille / 2 },
    coteReserve(SANS_BANDES),
  );
}

/** Rectangle où se promènent les cochons d'Inde. */
export interface Enclos {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

/** Tout ce qui se place sur une ferme de côté `taille` (avec ses bandes achetées). */
export interface PlanFerme {
  taille: number;
  /** Bandes achetées de chaque côté (extensions) et forme qui en découle (formeScene.ts). */
  bandes: BandesScene;
  forme: FormeScene;
  /** Rectangle de la ferme au sol (clôture comprise) : ferme de la cabane et bandes achetées. */
  rect: Rect;
  /** Rangées ajoutées de chaque côté depuis la ferme de départ (0 à 3). */
  decalage: number;
  /** Niveau de la cabane qui va avec cette taille (1 à 4). */
  niveau: number;
  ile: Ile;
  /**
   * Une seule clôture basse autour du rectangle : ses quatre lignes (retrait RETRAIT_CLOTURE
   * depuis le bord), le nombre de sections selon x (`colonnes`, une par case) et selon z
   * (`rangees`), et la section de devant laissée ouverte pour le portillon (`porte`).
   */
  cloture: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    colonnes: number;
    rangees: number;
    porte: number;
  };
  /** La cabane à sa pose de départ (coin du fond à gauche) ; elle se déplace ensuite. */
  cabane: NiveauCabaneScene;
  /** Rectangle de la cabane de départ, zone d'appui comprise. */
  rectCabane: RectSol;
  /**
   * De combien le long de la clôture de gauche (fleurs et champignons voisins) avance vers le
   * devant, pour rester visible devant une grande cabane à sa pose de départ (0 tant qu'elle tient).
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
  const cases = casesDe(objet, dispositionDepart()[objet], 0, TAILLE_DEPART);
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

/** Largeur de la lisière le long d'un bord : ce qui y pousse suit ce bord quand une bande s'ajoute. */
const LISIERE_BANDE = 2;

/**
 * Un point du décor (fleur, touffe, caillou…) d'une ferme de côté `taille`, dans la ferme agrandie
 * de `bandes` : s'il est dans la lisière d'un bord (à moins de LISIERE_BANDE), il suit ce bord, qui
 * recule de EXTENSIONS.largeur par bande. Le reste ne bouge pas (la ferme de la cabane garde son
 * visage, et la bande neuve est une belle herbe dégagée au milieu de la ferme).
 */
export function glisserVersBandes(
  x: number,
  z: number,
  taille: number,
  bandes: BandesScene,
): [number, number] {
  const demi = taille / 2;
  const L = EXTENSIONS.largeur;
  const nx =
    x < -demi + LISIERE_BANDE
      ? x - L * bandes.gauche
      : x > demi - LISIERE_BANDE
        ? x + L * bandes.droite
        : x;
  const nz =
    z < -demi + LISIERE_BANDE
      ? z - L * bandes.arriere
      : z > demi - LISIERE_BANDE
        ? z + L * bandes.avant
        : z;
  return [nx, nz];
}

function construirePlan(taille: number, bandes: BandesScene): PlanFerme {
  const t = Math.max(TAILLE_DEPART, Math.round(taille / 2) * 2);
  const demi = t / 2;
  const d = (t - TAILLE_DEPART) / 2;
  const niveau = niveauDeTaille(t);
  const cabane = cabaneDeNiveau(niveau, t);
  const devantCabane = cabane.z + cabane.profondeur / 2;
  const forme = formeDe(t, bandes);
  const { rect, cases, portillon } = forme;
  const L = EXTENSIONS.largeur;

  const rectC = rectCabane(cabane);
  // Le long de la clôture de gauche : fleurs et champignons (ambiancePlan.ts) avancent vers le
  // devant d'autant que le devant de la cabane de départ.
  const avanceGauche = Math.max(0, rectC[3] - DEVANT_DEPART);

  // Les fleurs suivent le bord le plus proche (anneau de la cabane, puis bandes achetées). Elles
  // se cachent sous la cabane, le chemin et les autres objets, là où ils sont (`detailVisible`,
  // Prairie) : rien n'est retiré ici.
  const fleurs = FLEURS_DEPART.map(([x, z]) =>
    glisserVersBandes(
      versLeBord(x, d),
      // Le long de la clôture de gauche, devant la cabane : elle avance avec la cabane.
      x <= -2.5 && Math.abs(z) < 2.5 ? z + avanceGauche : versLeBord(z, d),
      t,
      bandes,
    ),
  );

  return {
    taille: t,
    bandes: forme.bandes,
    forme,
    rect,
    decalage: d,
    niveau,
    ile: ileDeRect(rect, coteReserve(bandes)),
    cloture: {
      xMin: rect.xMin + RETRAIT_CLOTURE,
      xMax: rect.xMax - RETRAIT_CLOTURE,
      zMin: rect.zMin + RETRAIT_CLOTURE,
      zMax: rect.zMax - RETRAIT_CLOTURE,
      colonnes: cases.iMax - cases.iMin + 1,
      rangees: cases.jMax - cases.jMin + 1,
      porte: portillon.i - cases.iMin,
    },
    cabane,
    rectCabane: rectC,
    avanceGauche,
    // Assez grande pour 12 cochons d'Inde dès le départ, avec ECART et l'échelle de foule : elle
    // déborde un peu sur le chemin de départ à gauche (les cochons d'Inde y trottinent volontiers),
    // et reste devant la cabane de départ. Une cabane déplacée dans l'enclos est contournée comme
    // les autres objets (ses cases sont dans `casesOccupees`). Les bandes achetées s'y ajoutent :
    // les cochons d'Inde se promènent dans tout le rectangle.
    enclos: {
      xMin: -2 - d - L * bandes.gauche,
      xMax: demi - 0.9 + L * bandes.droite,
      zMin: devantCabane + DEVANT_CABANE - L * bandes.arriere,
      zMax: demi - 0.9 + L * bandes.avant,
    },
    fleurs,
  };
}

const PLANS = new Map<string, PlanFerme>();

/**
 * Le plan d'une ferme de côté `taille` (8, 10, 12 ou 14) avec ces bandes achetées (aucune par
 * défaut), calculé une seule fois.
 */
export function planDe(
  taille: number = TAILLE_DEPART,
  bandes: BandesScene = SANS_BANDES,
): PlanFerme {
  const cle = `${taille}|${cleBandes(bandes)}`;
  let p = PLANS.get(cle);
  if (!p) {
    p = construirePlan(taille, bandes);
    PLANS.set(cle, p);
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
 * départ (x de 0 à 2, z de −1 à 1), sans être dessus, et jamais devant la gamelle, le foin ou la
 * place de la mangeoire (x de 1,5 à 2,5, z ≈ −1,5) : le toucher irait au cochon d'Inde.
 */
export const DEPARTS: ReadonlyArray<readonly [number, number]> = [
  [0.1, 1.65],
  [2.4, 2.4],
  [-0.8, -0.4],
  [-1.0, 1.0],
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
