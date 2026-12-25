/**
 * Les cochons d'Inde vont d'eux-mêmes vers les objets de la ferme (visuel seulement, aucun
 * chiffre de jeu ne change) : ils mangent au foin, à la gamelle et à la mangeoire, boivent au
 * biberon et à l'abreuvoir, se cachent dans les cachettes, traversent le tunnel, rongent les
 * jouets, s'allongent sur le sol tout doux et font le tour de l'aire de jeu en courant. Ils se
 * baignent dans la fontaine (un copain boit au bord), courent dans la grande roue et reniflent la
 * serre à champignons.
 *
 * Module pur (pas de Three.js) : il calcule, pour chaque objet posé, son « lieu de jeu » à partir
 * de ses cases d'accès (`casesAcces` de game-core : les règles de pose garantissent qu'au moins
 * une est libre et atteignable), puis le chemin à suivre depuis l'une d'elles. CochonPromeneur
 * s'en sert ; les tests le vérifient.
 */
import { bornesGrille, type ObjetId } from '@foliii/content';
import { casesAcces, type NoeudMaison } from '@foliii/game-core';
import {
  ACTION_PIECE,
  entreesMaison,
  origineMaison,
  parcoursMaison,
  placeDansPiece,
  type PointMaison,
  type PorteMaison,
} from './maisonScene';
import {
  angleRotation,
  caseSousPointLibre,
  centreCase,
  empriseObjet,
  surCaseOccupee,
  type PlacementEnScene,
} from './placementScene';

/** Ce que le cochon d'Inde fait au lieu de jeu. */
export type GenreJeu =
  | 'manger'
  | 'boire'
  | 'cachette'
  | 'tunnel'
  | 'ronger'
  | 'sieste'
  | 'course'
  | 'bain'
  | 'roue'
  | 'renifler';

/** Les objets où l'on va jouer, manger ou boire (le nid, Piquou et la boîte n'en sont pas). */
export const GENRE_JEU = {
  foin: 'manger',
  gamelle: 'manger',
  mangeoire: 'manger',
  biberon: 'boire',
  abreuvoir: 'boire',
  cachetteMaison: 'cachette',
  cachetteFoin: 'cachette',
  tunnel: 'tunnel',
  jouets: 'ronger',
  solDoux: 'sieste',
  aireJeu: 'course',
  fontaine: 'bain',
  grandeRoue: 'roue',
  serre: 'renifler',
} as const satisfies Partial<Record<ObjetId, GenreJeu>>;

export type ObjetJeu = keyof typeof GENRE_JEU;
const OBJETS_JEU = Object.keys(GENRE_JEU) as ObjetJeu[];

/**
 * Objets où l'on n'entre que par devant, même si leurs côtés d'accès (content) en comptent
 * d'autres : la cachette maison (modèle Meshy) a une porte devant et une sur le côté droit, mais
 * un mur derrière ; le sol tout doux n'est libre que devant (coussins et petit dôme au fond).
 */
const PAR_DEVANT_SEULEMENT: ReadonlySet<ObjetJeu> = new Set(['cachetteMaison', 'solDoux']);

/**
 * Grands objets ronds : on n'y monte que par le milieu d'un côté (le bord est le plus bas et le plus
 * proche là, et le chemin va droit au centre).
 */
const PAR_LE_MILIEU: ReadonlySet<ObjetJeu> = new Set(['fontaine', 'grandeRoue']);

export type Point = readonly [number, number];

/** Une entrée : le centre d'une case d'accès libre, et la direction qui sort de l'objet. */
export interface Entree {
  point: Point;
  sortie: Point;
}

export interface LieuJeu {
  /** Clé unique (objet et pose) : une seule place par lieu, et un lieu déplacé est oublié. */
  cle: string;
  /** L'objet, ou 'maison' pour une pièce de la maison en modules (`lieuxMaison`). */
  objet: ObjetJeu | 'maison';
  genre: GenreJeu;
  /** Entrées possibles (cases d'accès libres), dans l'ordre de `casesAcces`. */
  entrees: readonly Entree[];
  /** Tour de l'aire de jeu (points autour de l'objet, le premier répété à la fin), ou `null`. */
  tour: readonly Point[] | null;
  /** Emprise de l'objet dans la scène (centre et demi-côtés). */
  emprise: { x: number; z: number; dx: number; dz: number };
  /**
   * Pièce de la maison : pour chaque entrée (même ordre que `entrees`), le parcours dans la
   * maison jusqu'à sa place (repère de la scène : par la porte, les arches, les tunnels, les
   * rampes), et son regard à sa place.
   */
  maison?: { parcours: readonly (readonly PointMaison[])[]; regard: Point } | undefined;
}

/** Le chemin d'un jeu, depuis une entrée : points, point de l'action, regard et hauteur. */
export interface CheminJeu {
  points: Point[];
  /** Index du point où se fait l'action (−1 : aucune). */
  arret: number;
  /** Angle (autour de y) du cochon d'Inde pendant l'action. */
  angle: number;
  /** Hauteur à laquelle il est posé sur l'objet (le sol tout doux). */
  hauteur: number;
  /** Fontaine : il boit cabré, les pattes avant sur le bord (radians). */
  cabre?: number | undefined;
  /** Grande roue : le côté vers lequel il court (1 : la droite de l'objet, −1 : sa gauche). */
  sens?: number | undefined;
  /**
   * Maison : pour chaque point du chemin, sa hauteur (plancher, rampe), son étage et s'il est
   * dans un tunnel (le cochon d'Inde y disparaît) ; on passe de l'un à l'autre en douceur.
   */
  profil?: PointMaison[] | undefined;
}

/** Distance gardée entre un point de passage et une case prise par un autre objet. */
export const MARGE_PASSAGE = 0.4;
/**
 * Marge des raccourcis d'un itinéraire (lignes droites en travers de la grille) : un demi-cochon
 * d'Inde de large, pour ne pas frôler les coins des objets.
 */
export const MARGE_RACCOURCI = 0.55;
/** Distance entre le bord de l'objet et le tour de l'aire de jeu (un demi-cochon d'Inde et un peu). */
export const ECART_TOUR = 0.65;
/**
 * Recul de l'entrée depuis le centre de la case d'accès (si la place est libre) : un cochon
 * d'Inde fait 1,6 unité de long, posé au centre de la case il entrerait de 0,3 dans l'objet.
 */
export const RECUL_ENTREE = 0.3;
/** Il commence à se faufiler (rapetisse) à cette distance de l'ouverture, et disparaît à SEUIL_CACHE. */
export const DEBUT_FAUFILE = 0.9;
export const SEUIL_CACHE = 0.1;
/** Taille la plus petite en se faufilant (fraction de sa taille). */
export const TAILLE_FAUFILE = 0.45;
/** Distance gardée entre le tour de l'aire de jeu et la clôture. */
const MARGE_CLOTURE = 0.45;
/** Hauteur du dessus du sol tout doux, où le cochon d'Inde s'allonge (unités). */
export const HAUTEUR_SOL_DOUX = 0.3;
/** Sur le sol tout doux, il s'allonge à cette fraction du centre vers le bord par où il monte. */
const PLACE_SIESTE = 0.5;
/** Fontaine : distance du centre où il se baigne (à côté du pied de la carotte), et où il boit. */
export const PLACE_BAIN = 0.78;
const PLACE_BORD = 1.95;
/** Il boit au bord de la fontaine : cabré de cet angle, et levé d'autant (l'arrière reste au sol). */
const CABRE = { angle: 0.22, hauteur: 0.16 } as const;

/**
 * Saut par-dessus le bord d'un grand objet : hauteur du cochon d'Inde selon sa distance au centre
 * (de loin à près) ; entre deux points, on glisse en douceur. Dernier point : à sa place.
 */
export const SAUTS: Readonly<Partial<Record<GenreJeu, readonly (readonly [number, number])[]>>> = {
  // Bord de la fontaine à 1,24 du centre, haut de 0,6 ; dans l'eau, il trempe à moitié.
  bain: [
    [2.2, 0],
    [1.75, 0.62],
    [1.2, 0.66],
    [PLACE_BAIN, 0.14],
  ],
  // Bord de la roue à 0,8 devant son centre ; il se pose sur le fond du tambour.
  roue: [
    [1.75, 0],
    [1.35, 0.5],
    [0.5, 0.5],
    [0, 0.44],
  ],
};

/** Hauteur du cochon d'Inde qui saute dans la fontaine ou la roue ; `null` pour les autres jeux. */
export function hauteurSaut(lieu: LieuJeu, x: number, z: number): number | null {
  const s = SAUTS[lieu.genre];
  if (!s) return null;
  const d = Math.hypot(x - lieu.emprise.x, z - lieu.emprise.z);
  if (d >= s[0]![0]) return s[0]![1];
  for (let k = 1; k < s.length; k++) {
    const [da, ha] = s[k - 1]!;
    const [db, hb] = s[k]!;
    if (d < db) continue;
    const u = (da - d) / (da - db);
    return ha + (hb - ha) * u * u * (3 - 2 * u);
  }
  return s.at(-1)![1];
}

/** Durées des actions (s) : [min, max], tirées au hasard. */
export const DUREES: Readonly<Record<GenreJeu, readonly [number, number]>> = {
  manger: [4, 7],
  boire: [3, 5],
  cachette: [6, 11],
  tunnel: [1, 2.5],
  ronger: [4, 7],
  sieste: [9, 14],
  course: [0, 0],
  bain: [6, 10],
  roue: [7, 12],
  renifler: [3, 5],
};

/** Attente (s) entre deux jeux d'un même cochon d'Inde, et avant le premier. */
export const ENTRE_JEUX: readonly [number, number] = [18, 40];
export const PREMIER_JEU: readonly [number, number] = [4, 16];
/** Chance qu'un cochon d'Inde prêt à jouer choisisse un jeu plutôt qu'une promenade. */
export const CHANCE_JEU = 0.6;
/** En courant autour de l'aire de jeu, il va plus vite. */
export const VITESSE_COURSE = 1.9;

/** Distance (signée, négative dedans) du point au bord de l'emprise de l'objet. */
export function distanceBord(lieu: LieuJeu, x: number, z: number): number {
  const { emprise: e } = lieu;
  return Math.max(Math.abs(x - e.x) - e.dx, Math.abs(z - e.z) - e.dz);
}

/**
 * Taille (fraction) d'un cochon d'Inde qui entre dans une cachette ou un tunnel (plus petits que
 * lui) : il se faufile en rapetissant à l'approche de l'ouverture, puis disparaît (0). 1 ailleurs.
 */
export function faufile(lieu: LieuJeu, x: number, z: number): number {
  if (lieu.genre !== 'cachette' && lieu.genre !== 'tunnel') return 1;
  const d = distanceBord(lieu, x, z);
  if (d <= SEUIL_CACHE) return 0;
  if (d >= DEBUT_FAUFILE) return 1;
  const u = (d - SEUIL_CACHE) / (DEBUT_FAUFILE - SEUIL_CACHE);
  return TAILLE_FAUFILE + (1 - TAILLE_FAUFILE) * u * u * (3 - 2 * u);
}

/** Vrai si le cochon d'Inde est caché par l'objet du lieu (cachette, tunnel). */
export function cacheDans(lieu: LieuJeu, x: number, z: number): boolean {
  return faufile(lieu, x, z) === 0;
}

/** Vrai si le point est sur l'emprise de l'objet. */
export function surEmprise(lieu: LieuJeu, x: number, z: number): boolean {
  const { emprise: e } = lieu;
  return Math.abs(x - e.x) < e.dx && Math.abs(z - e.z) < e.dz;
}

/**
 * Les lieux de jeu des objets posés (sauf `sauf`, l'objet soulevé pendant un déplacement), avec
 * leurs cases d'accès libres (`prises` : cases des objets, clés « i,j »). Un objet sans case
 * d'accès libre n'est pas un lieu.
 */
export function lieuxDeJeu(
  placement: PlacementEnScene,
  prises: ReadonlySet<string>,
  taille: number,
  sauf: ObjetId | null = null,
): LieuJeu[] {
  const lieux: LieuJeu[] = [];
  for (const id of OBJETS_JEU) {
    if (id === sauf || !placement.presents.includes(id)) continue;
    const pose = placement.disposition[id];
    if (!pose) continue;
    const emprise = empriseObjet(id, pose, taille);
    // Le devant (+z à la rotation 0) une fois l'objet tourné.
    const a = angleRotation(pose.rotation);
    const devant: Point = [Math.round(Math.sin(a)), Math.round(Math.cos(a))];
    const entrees: Entree[] = [];
    for (const c of casesAcces(id, pose, pose.rotation, taille)) {
      if (prises.has(`${c.i},${c.j}`)) continue;
      const point = centreCase(c, taille);
      const ox = point[0] - emprise.x;
      const oz = point[1] - emprise.z;
      // La case touche un côté de l'emprise : la sortie est l'axe où elle dépasse.
      const sortie: Point = Math.abs(ox) > emprise.dx ? [Math.sign(ox), 0] : [0, Math.sign(oz)];
      // Un peu en arrière si la place est libre : le museau touche l'objet sans entrer dedans.
      const recule: Point = [
        point[0] + sortie[0] * RECUL_ENTREE,
        point[1] + sortie[1] * RECUL_ENTREE,
      ];
      const bord = taille / 2 - MARGE_CLOTURE;
      const libre =
        Math.abs(recule[0]) <= bord &&
        Math.abs(recule[1]) <= bord &&
        !surCaseOccupee(prises, recule[0], recule[1], MARGE_PASSAGE, taille);
      if (PAR_DEVANT_SEULEMENT.has(id) && (sortie[0] !== devant[0] || sortie[1] !== devant[1])) {
        continue;
      }
      const travers = sortie[0] === 0 ? ox : oz;
      if (PAR_LE_MILIEU.has(id) && Math.abs(travers) > 0.25) continue;
      entrees.push({ point: libre ? recule : point, sortie });
    }
    if (entrees.length === 0) continue;
    const genre: GenreJeu = GENRE_JEU[id];
    const cle = `${id}@${pose.i},${pose.j},${pose.rotation}`;
    if (id === 'fontaine') {
      // Deux places : on se baigne par devant ou derrière, un copain boit à gauche ou à droite.
      const dansLAxe = (e: Entree) => Math.abs(e.sortie[0]) === Math.abs(devant[0]);
      const bain = entrees.filter(dansLAxe);
      const bord = entrees.filter((e) => !dansLAxe(e));
      const commun = { objet: id, tour: null, emprise };
      if (bain.length > 0) lieux.push({ ...commun, cle, genre, entrees: bain });
      if (bord.length > 0) {
        lieux.push({ ...commun, cle: `${cle}@bord`, genre: 'boire', entrees: bord });
      }
      continue;
    }
    lieux.push({
      cle,
      objet: id,
      genre,
      entrees,
      tour: genre === 'course' ? tourLibre(emprise, prises, taille) : null,
      emprise,
    });
  }
  return lieux;
}

/** Le tour de l'objet à ECART_TOUR de son bord, si ses quatre côtés sont libres. */
function tourLibre(
  e: LieuJeu['emprise'],
  prises: ReadonlySet<string>,
  taille: number,
): Point[] | null {
  const ax = e.dx + ECART_TOUR;
  const az = e.dz + ECART_TOUR;
  const coins: Point[] = [
    [e.x - ax, e.z + az],
    [e.x + ax, e.z + az],
    [e.x + ax, e.z - az],
    [e.x - ax, e.z - az],
  ];
  const bord = taille / 2 - MARGE_CLOTURE + 1e-6;
  if (coins.some(([x, z]) => Math.abs(x) > bord || Math.abs(z) > bord)) return null;
  const tour = [...coins, coins[0]!];
  for (let k = 0; k < coins.length; k++) {
    if (!segmentLibre(prises, tour[k]!, tour[k + 1]!, taille)) return null;
  }
  return tour;
}

const versAngle = ([x, z]: Point) => Math.atan2(x, z);

/**
 * Le chemin d'un jeu au lieu `lieu`, depuis son entrée n° `n` (`hasard` dans [0, 1[ pour le
 * bout de sortie du tunnel). Le premier point est l'entrée.
 */
export function cheminDepuis(lieu: LieuJeu, n: number, hasard: () => number): CheminJeu {
  const entree = lieu.entrees[n] ?? lieu.entrees[0]!;
  const E = entree.point;
  const [sx, sz] = entree.sortie;
  const { emprise: e } = lieu;
  const centre: Point = [e.x, e.z];
  if (lieu.maison) return cheminMaison(lieu, n, E);
  if (lieu.objet === 'fontaine' && lieu.genre === 'boire') {
    // Il s'avance jusqu'au bord, se cabre, boit, puis recule d'un pas.
    const bord: Point = [e.x + sx * PLACE_BORD, e.z + sz * PLACE_BORD];
    const angle = versAngle([-sx, -sz]);
    return { points: [E, bord, E], arret: 1, angle, hauteur: CABRE.hauteur, cabre: CABRE.angle };
  }
  switch (lieu.genre) {
    case 'bain': {
      // Un saut par-dessus le bord, et il barbote en travers.
      const place: Point = [e.x + sx * PLACE_BAIN, e.z + sz * PLACE_BAIN];
      const cote = hasard() < 0.5 ? 1 : -1;
      return {
        points: [E, place, E],
        arret: 1,
        angle: versAngle([sz * cote, -sx * cote]),
        hauteur: 0,
      };
    }
    case 'roue': {
      // Il monte par devant et court sur place, vers la droite ou la gauche du tambour.
      const sens = hasard() < 0.5 ? 1 : -1;
      return {
        points: [E, centre, E],
        arret: 1,
        angle: versAngle([sz * sens, -sx * sens]),
        hauteur: 0,
        sens,
      };
    }
    case 'manger':
    case 'boire':
    case 'ronger':
    case 'renifler':
      // Devant, tourné vers l'objet.
      return { points: [E], arret: 0, angle: versAngle([-sx, -sz]), hauteur: 0 };
    case 'cachette':
      // Il entre, se cache au milieu et ressort par où il est entré.
      return { points: [E, centre, E], arret: 1, angle: versAngle([sx, sz]), hauteur: 0 };
    case 'tunnel': {
      // Il entre, s'arrête un peu dedans et ressort par l'autre bout (ou revient, s'il est bouché).
      const autres = lieu.entrees.filter((x) => x.sortie[0] === -sx && x.sortie[1] === -sz);
      const sortie = autres.length > 0 ? autres[Math.floor(hasard() * autres.length)]! : entree;
      const angle = versAngle(sortie === entree ? [sx, sz] : [-sx, -sz]);
      return { points: [E, centre, sortie.point], arret: 1, angle, hauteur: 0 };
    }
    case 'sieste': {
      // Sur le sol tout doux, près du bord par où il monte, allongé en travers.
      const place: Point = [e.x + sx * e.dx * PLACE_SIESTE, e.z + sz * e.dz * PLACE_SIESTE];
      const regard: Point = sx !== 0 ? [0, 1] : [1, 0];
      return {
        points: [E, place, E],
        arret: 1,
        angle: versAngle(regard),
        hauteur: HAUTEUR_SOL_DOUX,
      };
    }
    case 'course': {
      if (lieu.tour) {
        // Le tour complet en courant, depuis le coin le plus proche de l'entrée.
        const coins = lieu.tour.slice(0, -1);
        const d = (p: Point) => Math.hypot(p[0] - E[0], p[1] - E[1]);
        let k0 = 0;
        for (let k = 1; k < coins.length; k++) if (d(coins[k]!) < d(coins[k0]!)) k0 = k;
        const tour = [...coins.slice(k0), ...coins.slice(0, k0), coins[k0]!];
        return { points: [E, ...tour], arret: -1, angle: 0, hauteur: 0 };
      }
      // Pas de place pour le tour : des allers-retours en courant le long de son côté.
      const [tx, tz]: Point = [Math.abs(sz), Math.abs(sx)];
      const long = tx > 0 ? e.dx : e.dz;
      const milieu: Point = [tx > 0 ? e.x : E[0], tz > 0 ? e.z : E[1]];
      const bout = (s: number): Point => [
        milieu[0] + tx * s * (long - 0.5),
        milieu[1] + tz * s * (long - 0.5),
      ];
      return { points: [E, bout(1), bout(-1), bout(1), E], arret: -1, angle: 0, hauteur: 0 };
    }
  }
}

/**
 * Dans une pièce de la maison : par la porte (ou un tunnel), les arches et les rampes jusqu'à sa
 * place, l'action, puis le même chemin à l'envers jusqu'au dehors.
 */
function cheminMaison(lieu: LieuJeu, n: number, E: Point): CheminJeu {
  const m = lieu.maison!;
  const aller = m.parcours[n] ?? m.parcours[0]!;
  const dehors: PointMaison = { x: E[0], z: E[1], h: 0, etage: 1, cache: false };
  const profil = [dehors, ...aller, ...aller.slice(0, -1).reverse(), dehors];
  return {
    points: profil.map((p): Point => [p.x, p.z]),
    arret: aller.length,
    angle: versAngle(m.regard),
    hauteur: 0,
    profil,
  };
}

/**
 * Hauteur, taille (0 : caché dans un tunnel ou à un étage caché) et étage du cochon d'Inde au
 * point (x, z), sur le chemin d'un jeu dans la maison, en allant vers le point n° `etape` :
 * mélange doux entre le point d'avant et celui-là. `etageVu` : l'étage regardé (vue par étage).
 */
export function profilEn(
  profil: readonly PointMaison[],
  points: readonly Point[],
  etape: number,
  x: number,
  z: number,
  etageVu: number | null = null,
): { h: number; taille: number } {
  const b = profil[Math.min(etape, profil.length - 1)]!;
  const a = profil[Math.max(etape - 1, 0)]!;
  const taille = (p: PointMaison) =>
    (p.cache ? 0 : 1) * (etageVu !== null && p.etage > etageVu ? 0 : 1);
  const pb = points[Math.min(etape, points.length - 1)]!;
  const pa = points[Math.max(etape - 1, 0)]!;
  const long = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
  const u = long < 1e-6 ? 1 : Math.min(1, Math.max(0, 1 - Math.hypot(pb[0] - x, pb[1] - z) / long));
  // Lissé : on se faufile progressivement (et on monte la rampe à vitesse égale).
  const v = u * u * (3 - 2 * u);
  return { h: a.h + (b.h - a.h) * u, taille: taille(a) + (taille(b) - taille(a)) * v };
}

/**
 * Les pièces de la maison (dormir → sieste, manger → repas, jouer → jeu) comme lieux de jeu : on
 * y entre par la porte de la cabane ou le bout ouvert d'un tunnel (si la case devant est libre et
 * dans la ferme), à n'importe quel étage (rampes). `porte` : game-core `porteCabane`. Positions
 * dans le repère de la scène (`centreCase`).
 */
export function lieuxMaison(
  noeuds: readonly NoeudMaison[],
  porte: PorteMaison | null,
  prises: ReadonlySet<string>,
  taille: number,
): LieuJeu[] {
  const { min, max } = bornesGrille(taille);
  const origine = origineMaison(noeuds);
  // Repère de la maison → repère de la scène.
  const [ox, oz] = centreCase({ i: 0, j: 0 }, taille);
  const dx = origine.i - 0.5 + ox;
  const dz = origine.j - 0.5 + oz;
  const versScene = (p: PointMaison): PointMaison => ({ ...p, x: p.x + dx, z: p.z + dz });
  const entrees = entreesMaison(noeuds, porte).filter(
    (e) =>
      e.case.i >= min &&
      e.case.i <= max &&
      e.case.j >= min &&
      e.case.j <= max &&
      !prises.has(`${e.case.i},${e.case.j}`),
  );
  const lieux: LieuJeu[] = [];
  for (const n of noeuds) {
    if (n.sorte !== 'dormir' && n.sorte !== 'manger' && n.sorte !== 'jouer') continue;
    const place = placeDansPiece(n, noeuds);
    if (!place) continue;
    const ok: Entree[] = [];
    const parcours: PointMaison[][] = [];
    for (const e of entrees) {
      const dedans = parcoursMaison(noeuds, e.noeud, n.id);
      if (!dedans) continue;
      // Le seuil finit au centre de l'élément d'entrée, où commence le parcours.
      const aller = [...e.seuil, ...dedans.slice(1, -1), place.point].map(versScene);
      ok.push({ point: [e.dehors[0] + dx, e.dehors[1] + dz], sortie: e.sortie });
      parcours.push(aller);
    }
    if (ok.length === 0) continue;
    const xs = n.cases.map((c) => c.i);
    const zs = n.cases.map((c) => c.j);
    const [cx, cz] = centreCase(
      { i: (Math.min(...xs) + Math.max(...xs)) / 2, j: (Math.min(...zs) + Math.max(...zs)) / 2 },
      taille,
    );
    lieux.push({
      cle: `maison@${n.id}@${n.i},${n.j},${n.etage}`,
      objet: 'maison',
      genre: ACTION_PIECE[n.sorte],
      entrees: ok,
      tour: null,
      emprise: {
        x: cx,
        z: cz,
        dx: (Math.max(...xs) - Math.min(...xs) + 1) / 2,
        dz: (Math.max(...zs) - Math.min(...zs) + 1) / 2,
      },
      maison: { parcours, regard: place.regard },
    });
  }
  return lieux;
}

/**
 * Choisit un lieu de jeu libre (pas réservé par un copain), le plus proche de (x, z) parmi deux
 * tirés au hasard (`hasard` dans [0, 1[), avec son entrée la plus proche ; ou `null`.
 */
export function choisirLieu(
  lieux: readonly LieuJeu[],
  reserves: ReadonlyMap<string, string>,
  moi: string,
  x: number,
  z: number,
  hasard: () => number,
): { lieu: LieuJeu; entree: number } | null {
  const libres = lieux.filter((l) => {
    const qui = reserves.get(l.cle);
    return qui === undefined || qui === moi;
  });
  if (libres.length === 0) return null;
  const d = (p: Point) => Math.hypot(p[0] - x, p[1] - z);
  const plusProche = (l: LieuJeu) => {
    let n = 0;
    for (let k = 1; k < l.entrees.length; k++) {
      if (d(l.entrees[k]!.point) < d(l.entrees[n]!.point)) n = k;
    }
    return n;
  };
  const a = libres[Math.floor(hasard() * libres.length)]!;
  const b = libres[Math.floor(hasard() * libres.length)]!;
  const na = plusProche(a);
  const nb = plusProche(b);
  return d(a.entrees[na]!.point) <= d(b.entrees[nb]!.point)
    ? { lieu: a, entree: na }
    : { lieu: b, entree: nb };
}

/** Vrai si le segment de `a` à `b` ne passe sur aucune case prise (marge `marge`). */
export function segmentLibre(
  prises: ReadonlySet<string>,
  a: Point,
  b: Point,
  taille: number,
  marge = MARGE_PASSAGE,
): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.15));
  for (let k = 1; k <= n; k++) {
    const u = k / n;
    const x = a[0] + (b[0] - a[0]) * u;
    const z = a[1] + (b[1] - a[1]) * u;
    if (surCaseOccupee(prises, x, z, marge, taille)) return false;
  }
  return true;
}

const VOISINES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * Itinéraire de `depart` jusqu'à `arrivee` en contournant les objets : tout droit si c'est
 * libre, sinon par les cases libres de la grille (parcours en largeur), raccourci dès que la
 * ligne droite est libre. Renvoie les points de passage (sans le départ, arrivée comprise), ou
 * `null` s'il n'y a pas de passage.
 */
export function itineraire(
  prises: ReadonlySet<string>,
  depart: Point,
  arrivee: Point,
  taille: number,
): Point[] | null {
  if (segmentLibre(prises, depart, arrivee, taille, MARGE_RACCOURCI)) return [arrivee];
  const { min, max } = bornesGrille(taille);
  const cle = (i: number, j: number) => `${i},${j}`;
  const d = caseSousPointLibre(depart[0], depart[1], taille);
  const a = caseSousPointLibre(arrivee[0], arrivee[1], taille);
  const precedent = new Map<string, string | null>([[cle(d.i, d.j), null]]);
  const file: [number, number][] = [[d.i, d.j]];
  let trouve = false;
  for (let tete = 0; tete < file.length && !trouve; tete++) {
    const [i, j] = file[tete]!;
    for (const [di, dj] of VOISINES) {
      const ni = i + di;
      const nj = j + dj;
      const k = cle(ni, nj);
      if (ni < min || nj < min || ni > max || nj > max || precedent.has(k) || prises.has(k)) {
        continue;
      }
      precedent.set(k, cle(i, j));
      if (ni === a.i && nj === a.j) {
        trouve = true;
        break;
      }
      file.push([ni, nj]);
    }
  }
  if (!trouve) return null;
  // Les centres des cases du chemin, du départ à l'arrivée (exacte).
  const cases: Point[] = [];
  for (let k: string | null = cle(a.i, a.j); k !== null; k = precedent.get(k) ?? null) {
    const [i, j] = k.split(',').map(Number) as [number, number];
    cases.unshift(centreCase({ i, j }, taille));
  }
  cases[cases.length - 1] = arrivee;
  // Raccourcis : du point courant, on vise le plus loin qu'on voit en ligne droite.
  const points: Point[] = [];
  let ici: Point = depart;
  let n = 0;
  while (n < cases.length) {
    let loin = n;
    for (let m = cases.length - 1; m > n; m--) {
      if (segmentLibre(prises, ici, cases[m]!, taille, MARGE_RACCOURCI)) {
        loin = m;
        break;
      }
    }
    ici = cases[loin]!;
    points.push(ici);
    n = loin + 1;
  }
  return points;
}
