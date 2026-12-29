/**
 * Potager et verger achetés (rendus CULT-A, CULT-B, ARBRE-A et ARBRE-B choisis par Fabio, 15
 * décembre 2026), vus par la scène. Module pur (pas de Three.js) : testé seul.
 *
 * Chaque parcelle et chaque arbre est dessiné par des « pièces » : une forme simple partagée
 * (boule, galet, capsule…), une couleur de la palette (`palette.cultures`), une position, une
 * taille et une rotation, dans le repère de sa case (centre de la case en (0, 0), sol à y = 0).
 * Le composant (Cultures.tsx) les regroupe par forme en maillages instanciés : quelques appels de
 * dessin pour tout le potager et tout le verger, quel que soit le nombre de plantes.
 *
 * Étapes (game-core `etatParcelle`, `etatArbre`) :
 * - parcelle : vide (terre et sillons), graine (petit monticule, graine, étiquette), pousse
 *   (deux feuilles), moitié (le légume à moitié), prêt (le légume entier, scintillement doré et
 *   bulle avec l'icône du légume) ;
 * - arbre : vide (trou et monticule de terre), jeune pousse (tige et tuteur), jeune arbre,
 *   adulte (grand feuillage rond, 0 à 3 fruits ; scintillement et bulle s'il en porte).
 */
import {
  EXTENSIONS,
  POTS,
  bornesGrille,
  estArbrePot,
  type ArbreId,
  type ArbrePotId,
  type EmplacementBande,
  type FruitId,
  type LegumeId,
  type ParcelleId,
  type PotId,
  type RecolteId,
} from '@foliii/content';
import type {
  BandeFerme,
  CaseFerme,
  CultureEnPlace,
  EtatArbre,
  EtatParcelle,
  PotEnPlace,
} from '@foliii/game-core';
import { angleRotation, centreObjet, type Pose } from './placementScene';

/** Les formes partagées (GEO de partage.tsx) dont se servent les cultures. */
export type FormePiece = 'galet' | 'boule' | 'bille' | 'capsule' | 'cylindre' | 'pot' | 'tore';

type CouleurSimple =
  | 'pot'
  | 'potBord'
  | 'bac'
  | 'bacBord'
  | 'terre'
  | 'terreClair'
  | 'graine'
  | 'etiquette'
  | 'pousse'
  | 'fane'
  | 'carotte'
  | 'salade'
  | 'saladeCoeur'
  | 'pissenlitFeuille'
  | 'pissenlitFleur'
  | 'trou'
  | 'tuteur'
  | 'lien'
  | 'tronc'
  | 'fleurCerisier'
  | 'pomme'
  | 'poire'
  | 'cerise'
  | 'queue'
  | 'feuilleFruit'
  | 'arrosoir'
  | 'arrosoirBord'
  | 'caisse'
  | 'caisseBord'
  | 'panier'
  | 'panierBord'
  | 'echelle'
  | 'buffet'
  | 'buffetBord'
  | 'buffetFond'
  | 'foin'
  | 'foinClair'
  | 'sac'
  | 'sacLien'
  | 'granule';

/** Une couleur de `palette.cultures` (le feuillage dépend de l'espèce d'arbre). */
export type CouleurCulture = CouleurSimple | `feuillage.${ArbreId}` | `feuillageClair.${ArbreId}`;

type V3 = readonly [number, number, number];

/** Une pièce : forme, couleur, position, taille, rotation (repère de la case ou du monde). */
export interface Piece {
  g: FormePiece;
  c: CouleurCulture;
  p: V3;
  s: V3;
  r?: V3 | undefined;
}

/** Ce qu'on dessine pour une parcelle ou un arbre, dans le repère de sa case. */
export interface DessinCulture {
  pieces: readonly Piece[];
  /** Petites étincelles dorées qui scintillent (prêt à récolter / à cueillir). */
  etincelles: readonly V3[];
  /** La bulle ronde au-dessus (icône de la récolte) : prêt à récolter / à cueillir. */
  bulle: { recolte: RecolteId; y: number } | null;
  /** Ombre douce au sol (largeur, profondeur) ; `null` : aucune. */
  ombre: readonly [number, number] | null;
  /** Hauteur de la zone d'appui (doigts d'enfant : la bulle comprise). */
  hauteur: number;
}

/* ============================================================================
 * Repère : cases de la ferme et cases de bande
 * ========================================================================== */

/** Centre au sol (x, z) de la case (i, j) (repère des poses : x = i − 3,5, z = j − 3,5). */
export const centreCase = (c: CaseFerme): readonly [number, number] => [c.i - 3.5, c.j - 3.5];

/**
 * La case de la ferme d'un emplacement de la bande `bande` (même règle que game-core
 * `casesCultures`) : `travers` part du bord collé à la ferme de la cabane vers la clôture, `long`
 * de la première case de la ferme de la cabane (côté de taille `taille`), vers les grands i ou j.
 */
export function caseDeBande(bande: BandeFerme, taille: number, e: EmplacementBande): CaseFerme {
  const { min, max } = bornesGrille(taille);
  const pres = EXTENSIONS.largeur * bande.rang + 1 + e.travers;
  switch (bande.cote) {
    case 'gauche':
      return { i: min - pres, j: min + e.long };
    case 'droite':
      return { i: max + pres, j: min + e.long };
    case 'arriere':
      return { i: min + e.long, j: min - pres };
    case 'avant':
      return { i: min + e.long, j: max + pres };
  }
}

/** Direction (x, z) de la ferme vers la clôture extérieure de la bande. */
export function versDehors(bande: BandeFerme): readonly [number, number] {
  switch (bande.cote) {
    case 'gauche':
      return [-1, 0];
    case 'droite':
      return [1, 0];
    case 'arriere':
      return [0, -1];
    case 'avant':
      return [0, 1];
  }
}

/* ============================================================================
 * Parcelles du potager
 * ========================================================================== */

/** Le bac en bois surélevé : mesures (une case : 1 × 1, il laisse un petit jour autour). */
export const BAC = { cote: 0.84, hauteur: 0.22, terre: 0.255 } as const;
/** Haut de la terre du bac : le sol des plantes. */
const Y0 = BAC.terre;

const FAIBLE = 0.001;

/** Le bac vide (bois, rebord, terre) : toujours là, quelle que soit l'étape. */
function bac(): Piece[] {
  const c = BAC.cote;
  return [
    { g: 'galet', c: 'bacBord', p: [0, 0.05, 0], s: [c + 0.04, 0.1, c + 0.04] },
    { g: 'galet', c: 'bac', p: [0, BAC.hauteur / 2 + 0.02, 0], s: [c, BAC.hauteur, c] },
    { g: 'galet', c: 'terre', p: [0, Y0 - 0.03, 0], s: [c - 0.14, 0.08, c - 0.14] },
  ];
}

/** Deux sillons dodus dans la terre (parcelle vide). */
function sillons(): Piece[] {
  return [-0.16, 0.16].map((z): Piece => ({
    g: 'capsule',
    c: 'terreClair',
    p: [0, Y0, z],
    s: [0.09, 0.22, 0.09],
    r: [0, 0, Math.PI / 2],
  }));
}

/** Couleur du légume (étiquette, bout qui dépasse). */
const COULEUR_LEGUME: Record<LegumeId, CouleurCulture> = {
  carotte: 'carotte',
  salade: 'salade',
  pissenlit: 'pissenlitFleur',
};

/** Graine : petit monticule, la graine dessus, l'étiquette plantée au fond du bac. */
function graine(legume: LegumeId): Piece[] {
  return [
    { g: 'boule', c: 'terreClair', p: [0, Y0, 0.04], s: [0.3, 0.12, 0.26] },
    { g: 'bille', c: 'graine', p: [0, Y0 + 0.06, 0.04], s: [0.09, 0.07, 0.12], r: [0, 0.6, 0] },
    ...etiquette(legume),
  ];
}

/** Étiquette du semis : petit piquet, carte crème, pastille de la couleur du légume. */
function etiquette(legume: LegumeId): Piece[] {
  const x = -0.22;
  const z = -0.24;
  return [
    { g: 'capsule', c: 'tuteur', p: [x, Y0 + 0.1, z], s: [0.025, 0.1, 0.025] },
    { g: 'galet', c: 'etiquette', p: [x, Y0 + 0.24, z + 0.01], s: [0.2, 0.15, 0.035] },
    {
      g: 'bille',
      c: COULEUR_LEGUME[legume],
      p: [x, Y0 + 0.24, z + 0.03],
      s: [0.08, 0.08, 0.02],
    },
  ];
}

/** Une feuille dodue (boule aplatie), inclinée vers l'extérieur dans la direction `a`. */
function feuille(
  c: CouleurCulture,
  a: number,
  y: number,
  longueur: number,
  ecart: number,
  pente = 0.7,
): Piece {
  return {
    g: 'boule',
    c,
    p: [Math.cos(a) * ecart, y, Math.sin(a) * ecart],
    s: [longueur * 0.5, longueur * 0.16, longueur],
    // La feuille s'allonge selon z, tournée vers `a`, puis relevée de `pente`.
    r: [-pente, Math.PI / 2 - a, 0],
  };
}

/** Pousse : deux petites feuilles vert tendre sur une tige courte. */
function pousse(): Piece[] {
  return [
    { g: 'capsule', c: 'pousse', p: [0, Y0 + 0.06, 0], s: [0.025, 0.05, 0.025] },
    feuille('pousse', 0.3, Y0 + 0.13, 0.13, 0.06),
    feuille('pousse', 0.3 + Math.PI, Y0 + 0.13, 0.13, 0.06),
  ];
}

/** Fanes de carotte : capsules fines qui s'écartent en bouquet. */
function fanes(n: number, hauteur: number, y: number): Piece[] {
  return Array.from({ length: n }, (_, k): Piece => {
    const a = (k / n) * Math.PI * 2 + 0.4;
    const pente = 0.32;
    return {
      g: 'capsule',
      c: 'fane',
      p: [
        Math.cos(a) * Math.sin(pente) * hauteur * 0.5,
        y + hauteur * 0.5,
        Math.sin(a) * Math.sin(pente) * hauteur * 0.5,
      ],
      s: [0.05, hauteur * 0.5, 0.05],
      r: [Math.sin(a) * pente, 0, -Math.cos(a) * pente],
    };
  });
}

/** Agrandit des pièces de `k` autour du point `c` (formes et écarts). */
function agrandir(pieces: readonly Piece[], c: V3, k: number): Piece[] {
  return pieces.map((q) => ({
    ...q,
    p: [c[0] + (q.p[0] - c[0]) * k, c[1] + (q.p[1] - c[1]) * k, c[2] + (q.p[2] - c[2]) * k],
    s: [q.s[0] * k, q.s[1] * k, q.s[2] * k],
  }));
}

/** Les légumes dodus des rendus : bien plus gros que nature, ils remplissent le bac. */
const TAILLE_LEGUME = 1.4;

/** Le légume, à moitié (`k` = 0,6) ou prêt (`k` = 1), à la taille des rendus. */
const legumeGrand = (l: LegumeId, k: number): Piece[] =>
  agrandir(legume(l, k), [0, Y0, 0], TAILLE_LEGUME);

/** Le légume, à moitié (`k` = 0,6) ou prêt (`k` = 1). */
function legume(l: LegumeId, k: number): Piece[] {
  switch (l) {
    case 'carotte':
      return [
        // Le haut orange dodu qui sort de terre, et les fanes en bouquet.
        {
          g: 'boule',
          c: 'carotte',
          p: [0, Y0 + 0.04 * k, 0],
          s: [0.3 * k, 0.26 * k, 0.3 * k],
        },
        ...fanes(k >= 1 ? 5 : 3, 0.42 * k + 0.05, Y0 + 0.1 * k),
      ];
    case 'salade': {
      // Une boule claire au cœur, des feuilles rondes tout autour, ondulées.
      const n = k >= 1 ? 7 : 5;
      return [
        {
          g: 'boule',
          c: 'saladeCoeur',
          p: [0, Y0 + 0.13 * k, 0],
          s: [0.3 * k, 0.26 * k, 0.3 * k],
        },
        ...Array.from({ length: n }, (_, m) =>
          feuille('salade', (m / n) * Math.PI * 2, Y0 + 0.1 * k, 0.36 * k, 0.15 * k, 1.0),
        ),
      ];
    }
    case 'pissenlit': {
      const n = 6;
      const tige = 0.34 * k;
      return [
        ...Array.from({ length: n }, (_, m) =>
          feuille(
            'pissenlitFeuille',
            (m / n) * Math.PI * 2 + 0.3,
            Y0 + 0.05,
            0.36 * k,
            0.17 * k,
            0.35,
          ),
        ),
        // Tige et fleur en pompon (bouton fermé à moitié).
        { g: 'capsule', c: 'fane', p: [0, Y0 + tige / 2, 0], s: [0.03, tige / 2, 0.03] },
        {
          g: 'boule',
          c: k >= 1 ? 'pissenlitFleur' : 'fane',
          p: [0, Y0 + tige + 0.05, 0],
          s: k >= 1 ? [0.24, 0.2, 0.24] : [0.1, 0.13, 0.1],
        },
      ];
    }
  }
}

/** Étincelles dorées autour d'une plante prête (repère de la case). */
function etincellesAutour(y: number, rayon: number, n = 5): V3[] {
  return Array.from({ length: n }, (_, k): V3 => {
    const a = (k / n) * Math.PI * 2 + 0.5;
    return [Math.cos(a) * rayon, y + 0.12 * ((k * 7) % 3), Math.sin(a) * rayon];
  });
}

/** Hauteur du bas de la bulle d'une parcelle prête. */
export const Y_BULLE_PARCELLE = 1.05;

/** La plante d'une parcelle dans cet état, sans le bac (posée sur la terre, à y = Y0). */
function planteParcelle(e: EtatParcelle, vide: () => Piece[] = sillons): Piece[] {
  if (e.etat === 'vide') return vide();
  switch (e.etape) {
    case 'graine':
      return graine(e.legume);
    case 'pousse':
      return [...pousse(), ...etiquette(e.legume)];
    case 'moitie':
      return [...legumeGrand(e.legume, 0.6), ...etiquette(e.legume)];
    case 'pret':
      return legumeGrand(e.legume, 1);
  }
}

/** Vrai si la plante est prête à récolter (étincelles et bulle). */
const estPret = (e: EtatParcelle) => e.etat === 'plante' && e.etape === 'pret';

/** Ce qu'on dessine d'une parcelle dans cet état (repère de sa case). */
export function dessinParcelle(e: EtatParcelle): DessinCulture {
  const pieces = [...bac(), ...planteParcelle(e)];
  if (!estPret(e) || e.etat !== 'plante') {
    return { pieces, etincelles: [], bulle: null, ombre: [1.05, 1.05], hauteur: 0.7 };
  }
  return {
    pieces,
    etincelles: etincellesAutour(Y0 + 0.3, 0.42),
    bulle: { recolte: e.legume, y: Y_BULLE_PARCELLE },
    ombre: [1.05, 1.05],
    hauteur: Y_BULLE_PARCELLE + 0.6,
  };
}

/* ============================================================================
 * Petits pots (rendu PLANT-1, 19 décembre 2026)
 * ========================================================================== */

/**
 * Le petit pot en terre cuite (1 case, à la taille d'un cochon d'Inde) : corps évasé, bord roulé
 * plus clair, terre brune. `terre` : hauteur de la terre, où la plante est posée.
 */
export const PETIT_POT = { diametre: 0.84, hauteur: 0.54, terre: 0.556 } as const;
/** La plante du potager, mise à l'échelle du pot (la terre du pot est plus petite que le bac). */
const K_POT = 0.9;
/** Hauteur du bas de la bulle d'un pot prêt. */
export const Y_BULLE_POT = 1.25;

/** Le pot vide : rien qu'un petit tas de terre plus claire au milieu. */
const tasDeTerre = (): Piece[] => [
  { g: 'boule', c: 'terreClair', p: [0.02, Y0, 0.03], s: [0.32, 0.12, 0.28] },
];

/** Le petit pot en terre cuite, sans la plante (repère du centre de sa case). */
function petitPot(): Piece[] {
  const { diametre: d, hauteur: h, terre } = PETIT_POT;
  return [
    { g: 'pot', c: 'pot', p: [0, h / 2, 0], s: [d, h, d] },
    // Bord roulé : un gros boudin plus clair tout autour du haut.
    { g: 'tore', c: 'potBord', p: [0, h, 0], s: [d + 0.04, 0.85, d + 0.04] },
    // La terre dépasse un peu du haut du pot (pas de scintillement entre les deux surfaces).
    { g: 'cylindre', c: 'terre', p: [0, terre - 0.02, 0], s: [d - 0.04, 0.04, d - 0.04] },
  ];
}

/** Pose une pièce de la parcelle (terre à Y0) sur la terre du pot, à l'échelle du pot. */
const versPot = (v: V3): V3 => [v[0] * K_POT, (v[1] - Y0) * K_POT + PETIT_POT.terre, v[2] * K_POT];

/** Ce qu'on dessine d'un petit pot dans cet état : le pot, la plante du potager à son étape. */
export function dessinPot(e: EtatParcelle): DessinCulture {
  const plante = planteParcelle(e, tasDeTerre).map((q) => ({
    ...q,
    p: versPot(q.p),
    s: [q.s[0] * K_POT, q.s[1] * K_POT, q.s[2] * K_POT] as V3,
  }));
  const pieces = [...petitPot(), ...plante];
  const ombre = [0.86, 0.86] as const;
  if (!estPret(e) || e.etat !== 'plante') {
    return { pieces, etincelles: [], bulle: null, ombre, hauteur: 0.9 };
  }
  return {
    pieces,
    etincelles: etincellesAutour(Y0 + 0.3, 0.42).map(versPot),
    bulle: { recolte: e.legume, y: Y_BULLE_POT },
    ombre,
    hauteur: Y_BULLE_POT + 0.6,
  };
}

/* ============================================================================
 * Garde-manger (rendu PLANT-1, 19 décembre 2026)
 * ========================================================================== */

/** Ce que montrent les étagères du garde-manger (le foin est toujours là : il est gratuit). */
export interface ContenuGardeManger {
  granules: boolean;
  /** Les légumes qu'il y a (au moins 1 de chaque) : le panier les montre. */
  legumes: readonly LegumeId[];
  /** Les fruits qu'il y a (au moins 1 de chaque). */
  fruits: readonly FruitId[];
}

/**
 * Mesures du buffet (2 × 1 cases à la rotation 0, ouvert vers +z, côté caméra). Un seul grand
 * casier ouvert, assez haut pour que la caméra plongeante voie tout son fond : le dessus porte la
 * botte de foin et le sac de granulés, le casier le panier de légumes et les fruits.
 */
export const BUFFET = {
  largeur: 1.8,
  profondeur: 0.62,
  hauteur: 0.86,
  /** Le fond du casier (dessus du socle) : là où sont posés légumes et fruits. */
  fond: 0.14,
} as const;
/** Hauteur de la zone d'appui du garde-manger (botte et sac compris). */
const HAUT_ZONE_BUFFET = 1.35;

/** Le meuble seul : socle, côtés, fond, séparation au milieu, dessus un peu débordant. */
function buffet(): Piece[] {
  const { largeur: l, profondeur: p, hauteur: h, fond } = BUFFET;
  const cote = 0.13;
  const x = l / 2 - cote / 2;
  return [
    // Fond plus sombre, un peu en retrait (on voit le creux du casier).
    { g: 'galet', c: 'buffetFond', p: [0, h / 2, -p / 2 + 0.05], s: [l - 0.06, h - 0.06, 0.08] },
    // Côtés dodus.
    { g: 'galet', c: 'buffet', p: [-x, h / 2, 0], s: [cote, h, p] },
    { g: 'galet', c: 'buffet', p: [x, h / 2, 0], s: [cote, h, p] },
    // Socle et dessus.
    { g: 'galet', c: 'buffetBord', p: [0, fond / 2, 0.01], s: [l - 0.04, fond, p + 0.02] },
    { g: 'galet', c: 'buffetBord', p: [0, h, 0], s: [l + 0.08, 0.12, p + 0.06] },
    // Séparation au milieu du casier.
    { g: 'galet', c: 'buffet', p: [0, (fond + h) / 2, -0.03], s: [0.08, h - fond, p - 0.1] },
  ];
}

/** Botte de foin (toujours là) : bloc doré dodu, deux liens, le dessus plus clair. */
function botteFoin(x: number, y: number): Piece[] {
  return [
    { g: 'galet', c: 'foin', p: [x, y + 0.18, 0], s: [0.7, 0.36, 0.46] },
    { g: 'galet', c: 'foinClair', p: [x, y + 0.35, 0], s: [0.6, 0.05, 0.36] },
    { g: 'galet', c: 'sacLien', p: [x - 0.18, y + 0.18, 0], s: [0.05, 0.37, 0.47] },
    { g: 'galet', c: 'sacLien', p: [x + 0.18, y + 0.18, 0], s: [0.05, 0.37, 0.47] },
  ];
}

/** Sac de granulés en toile, noué en haut, quelques granulés tombés devant. */
function sacGranules(x: number, y: number): Piece[] {
  return [
    { g: 'boule', c: 'sac', p: [x, y + 0.2, 0], s: [0.44, 0.42, 0.38] },
    { g: 'capsule', c: 'sac', p: [x, y + 0.44, 0], s: [0.12, 0.06, 0.12] },
    { g: 'tore', c: 'sacLien', p: [x, y + 0.39, 0], s: [0.17, 0.6, 0.17] },
    { g: 'bille', c: 'granule', p: [x + 0.2, y + 0.03, 0.2], s: [0.08, 0.06, 0.08] },
    { g: 'bille', c: 'granule', p: [x + 0.29, y + 0.03, 0.13], s: [0.08, 0.06, 0.08] },
    { g: 'bille', c: 'granule', p: [x + 0.25, y + 0.08, 0.17], s: [0.07, 0.06, 0.07] },
  ];
}

/** Un légume dans le panier (carotte, salade, pissenlit). */
function legumeDuPanier(l: LegumeId, x: number, y: number, z: number): Piece[] {
  switch (l) {
    case 'carotte':
      return [
        { g: 'capsule', c: 'carotte', p: [x, y, z], s: [0.1, 0.13, 0.1], r: [0, 0, 1.1] },
        {
          g: 'capsule',
          c: 'fane',
          p: [x - 0.17, y + 0.08, z],
          s: [0.035, 0.08, 0.035],
          r: [0, 0, 0.5],
        },
      ];
    case 'salade':
      return [
        { g: 'boule', c: 'salade', p: [x, y + 0.03, z], s: [0.26, 0.22, 0.26] },
        { g: 'boule', c: 'saladeCoeur', p: [x, y + 0.08, z + 0.02], s: [0.14, 0.12, 0.14] },
      ];
    case 'pissenlit':
      return [
        { g: 'boule', c: 'pissenlitFeuille', p: [x, y, z], s: [0.22, 0.1, 0.18] },
        { g: 'boule', c: 'pissenlitFleur', p: [x, y + 0.07, z], s: [0.16, 0.13, 0.16] },
      ];
  }
}

/** Panier en osier, avec les légumes qu'il y a (au plus trois sortes). */
function panierLegumes(legumes: readonly LegumeId[], x: number, y: number): Piece[] {
  const places: readonly V3[] = [
    [-0.11, 0.21, 0.02],
    [0.11, 0.21, -0.04],
    [0.01, 0.24, 0.1],
  ];
  return [
    { g: 'pot', c: 'panier', p: [x, y + 0.1, 0.04], s: [0.58, 0.2, 0.44] },
    { g: 'tore', c: 'panierBord', p: [x, y + 0.2, 0.04], s: [0.58, 0.55, 0.44] },
    ...legumes.flatMap((l, k) => {
      const [dx, dy, dz] = places[k % places.length]!;
      return legumeDuPanier(l, x + dx, y + dy, 0.04 + dz);
    }),
  ];
}

/** Les fruits posés en petit tas (pomme, poire, cerises), ceux qu'il y a. */
function tasDeFruits(fruits: readonly FruitId[], x: number, y: number): Piece[] {
  const places: readonly V3[] = [
    [-0.17, 0, 0.08],
    [0.15, 0, 0.12],
    [0, 0, -0.1],
  ];
  return fruits.flatMap((f, k): Piece[] => {
    const [dx, , dz] = places[k % places.length]!;
    const px = x + dx;
    const pz = dz;
    switch (f) {
      case 'pomme':
        return [
          { g: 'boule', c: 'pomme', p: [px, y + 0.12, pz], s: [0.25, 0.23, 0.25] },
          { g: 'capsule', c: 'queue', p: [px, y + 0.25, pz], s: [0.018, 0.04, 0.018] },
          {
            g: 'boule',
            c: 'feuilleFruit',
            p: [px + 0.05, y + 0.27, pz],
            s: [0.09, 0.03, 0.05],
            r: [0, 0, 0.5],
          },
        ];
      case 'poire':
        return [
          { g: 'boule', c: 'poire', p: [px, y + 0.11, pz], s: [0.24, 0.22, 0.24] },
          { g: 'boule', c: 'poire', p: [px, y + 0.23, pz], s: [0.15, 0.17, 0.15] },
          { g: 'capsule', c: 'queue', p: [px, y + 0.34, pz], s: [0.018, 0.04, 0.018] },
        ];
      case 'cerise':
        return [
          { g: 'boule', c: 'cerise', p: [px - 0.06, y + 0.07, pz], s: [0.14, 0.14, 0.14] },
          { g: 'boule', c: 'cerise', p: [px + 0.07, y + 0.07, pz + 0.03], s: [0.14, 0.14, 0.14] },
          {
            g: 'capsule',
            c: 'fane',
            p: [px, y + 0.19, pz + 0.01],
            s: [0.014, 0.07, 0.014],
            r: [0, 0, 0.3],
          },
        ];
    }
  });
}

/** L'allure du garde-manger : 1, le petit buffet ; 2 à 5, un meuble de `Ameliorations3D.tsx`. */
export type AllureMeuble = 2 | 3 | 4 | 5;
export type AllureGardeManger = 1 | AllureMeuble;

/**
 * Mesures des meubles améliorés (mêmes 2 × 1 cases que le buffet) : largeur, profondeur, haut du
 * meuble, et le dessus de chaque étagère, de bas en haut. `decale` : le kiosque laisse à gauche la
 * place de son tonneau.
 */
export const MEUBLE = {
  2: { largeur: 1.8, profondeur: 0.62, hauteur: 1.75, etageres: [0.14, 0.82, 1.36], decale: 0 },
  3: { largeur: 1.14, profondeur: 0.66, hauteur: 1.66, etageres: [0.16, 0.68, 1.16], decale: 0 },
  4: { largeur: 1.36, profondeur: 0.68, hauteur: 1.86, etageres: [0.74, 1.36], decale: 0.22 },
  5: { largeur: 1.06, profondeur: 0.9, hauteur: 1.74, etageres: [0.2, 0.62], decale: 0 },
} as const satisfies Record<AllureMeuble, object>;

/** Des pièces réduites à l'échelle `k` et posées en `a`. */
const rangees = (pieces: readonly Piece[], a: V3, k: number): Piece[] =>
  pieces.map((q) => ({
    ...q,
    p: [a[0] + q.p[0] * k, a[1] + q.p[1] * k, a[2] + q.p[2] * k],
    s: [q.s[0] * k, q.s[1] * k, q.s[2] * k],
  }));

/** Où chaque meuble range le foin, les granulés, les légumes et les fruits : place et échelle. */
const RANGEMENT: Record<
  AllureMeuble,
  Record<'foin' | 'granules' | 'legumes' | 'fruits', readonly [V3, number]>
> = {
  2: {
    foin: [[0, 1.36, -0.1], 0.72],
    granules: [[0.42, 0.82, 0.06], 0.85],
    legumes: [[-0.42, 0.82, 0.02], 1],
    fruits: [[-0.44, 0.14, 0.02], 1],
  },
  3: {
    foin: [[0, 0.16, 0.02], 0.95],
    granules: [[-0.25, 1.16, 0], 0.78],
    legumes: [[0, 0.68, 0], 1],
    fruits: [[0.24, 1.16, 0], 0.72],
  },
  4: {
    foin: [[0.55, 0.74, 0.02], 0.72],
    granules: [[0.6, 1.36, -0.1], 0.72],
    legumes: [[-0.12, 0.74, 0.04], 1],
    fruits: [[-0.05, 1.36, -0.08], 0.85],
  },
  5: {
    foin: [[-0.12, 0.2, 0.48], 0.56],
    granules: [[0.24, 0.2, 0.48], 0.56],
    legumes: [[-0.17, 0.62, 0.46], 0.56],
    fruits: [[0.19, 0.62, 0.48], 0.56],
  },
};

function dessinMeuble(contenu: ContenuGardeManger, allure: AllureMeuble): DessinCulture {
  const { largeur, profondeur, hauteur } = MEUBLE[allure];
  const r = RANGEMENT[allure];
  return {
    pieces: [
      ...rangees(botteFoin(0, 0), ...r.foin),
      ...(contenu.granules ? rangees(sacGranules(0, 0), ...r.granules) : []),
      ...(contenu.legumes.length > 0
        ? rangees(panierLegumes(contenu.legumes, 0, 0), ...r.legumes)
        : []),
      ...(contenu.fruits.length > 0 ? rangees(tasDeFruits(contenu.fruits, 0, 0), ...r.fruits) : []),
    ],
    etincelles: [],
    bulle: null,
    ombre: [Math.min(2.05, largeur + 0.7), profondeur + 0.35],
    hauteur: hauteur + 0.2,
  };
}

/**
 * Le garde-manger : buffet en bois miel, casier ouvert vers l'avant. Sur le dessus, la botte de
 * foin (toujours : le foin est gratuit) et le sac de granulés (s'il en reste) ; dans le casier, le
 * panier de légumes (s'il y a un légume) à gauche et les fruits à droite. Vide sinon.
 */
export function dessinGardeManger(
  contenu: ContenuGardeManger,
  allure: AllureGardeManger = 1,
): DessinCulture {
  // Amélioré : ici ce qui est rangé seulement, le meuble est `MeubleGardeManger`.
  if (allure !== 1) return dessinMeuble(contenu, allure);
  const { hauteur: h, fond } = BUFFET;
  const q = BUFFET.largeur / 4;
  const dessus = h + 0.06;
  return {
    pieces: [
      ...buffet(),
      ...botteFoin(-q + 0.02, dessus),
      ...(contenu.granules ? sacGranules(q - 0.05, dessus) : []),
      ...(contenu.legumes.length > 0 ? panierLegumes(contenu.legumes, -q, fond) : []),
      ...(contenu.fruits.length > 0 ? tasDeFruits(contenu.fruits, q, fond) : []),
    ],
    etincelles: [],
    bulle: null,
    ombre: [BUFFET.largeur + 0.25, BUFFET.profondeur + 0.3],
    hauteur: HAUT_ZONE_BUFFET,
  };
}

/* ============================================================================
 * Arbres du verger
 * ========================================================================== */

/** Mesures d'un arbre adulte : tronc, centre et rayon du feuillage. */
export const ARBRE_ADULTE = { tronc: 0.85, yFeuillage: 1.42, rayon: 0.68 } as const;
/** Hauteur du bas de la bulle d'un arbre qui porte des fruits. */
export const Y_BULLE_ARBRE = 2.45;

/** Forme du feuillage : ronde (pommier, cerisier) ou ovale (poirier). */
const ETIRE: Record<ArbreId, number> = { pommier: 1, poirier: 1.28, cerisier: 0.96 };

/** Trou et monticule de terre (emplacement vide), une graine au fond. */
function trou(): Piece[] {
  return [
    { g: 'galet', c: 'trou', p: [0.02, 0.01, 0.04], s: [0.5, 0.04, 0.46] },
    { g: 'boule', c: 'terre', p: [-0.2, 0.02, -0.18], s: [0.42, 0.26, 0.36] },
    { g: 'boule', c: 'terreClair', p: [-0.05, 0.02, -0.27], s: [0.26, 0.16, 0.22] },
    { g: 'bille', c: 'graine', p: [0.04, 0.05, 0.06], s: [0.13, 0.09, 0.18], r: [0, 0.7, 0] },
  ];
}

/** Jeune pousse : petit monticule, tige, quelques feuilles, tuteur et son ruban. */
function jeunePousse(a: ArbreId): Piece[] {
  const f: CouleurCulture = `feuillage.${a}`;
  return [
    { g: 'boule', c: 'terre', p: [0, 0, 0], s: [0.42, 0.14, 0.42] },
    { g: 'capsule', c: 'tronc', p: [0, 0.2, 0], s: [0.04, 0.18, 0.04] },
    { g: 'boule', c: f, p: [0.07, 0.4, 0.02], s: [0.16, 0.12, 0.16] },
    { g: 'boule', c: f, p: [-0.07, 0.34, 0.03], s: [0.13, 0.1, 0.13] },
    { g: 'boule', c: `feuillageClair.${a}`, p: [0, 0.46, -0.02], s: [0.12, 0.1, 0.12] },
    { g: 'capsule', c: 'tuteur', p: [-0.12, 0.3, -0.08], s: [0.03, 0.28, 0.03] },
    { g: 'tore', c: 'lien', p: [-0.1, 0.32, -0.07], s: [0.11, 0.3, 0.11] },
  ];
}

/** Feuillage en boules de feutrine (boule centrale et bosses), au rayon `r`, centré en `y`. */
function feuillage(a: ArbreId, y: number, r: number): Piece[] {
  const e = ETIRE[a];
  const f: CouleurCulture = `feuillage.${a}`;
  const clair: CouleurCulture = `feuillageClair.${a}`;
  const bosses: Piece[] = [0, 1, 2, 3, 4].map((k) => {
    const ang = (k / 5) * Math.PI * 2 + 0.6;
    return {
      g: 'boule',
      c: k % 2 === 0 ? clair : f,
      p: [
        Math.cos(ang) * r * 0.62,
        y + r * e * (k % 2 === 0 ? 0.32 : -0.05),
        Math.sin(ang) * r * 0.62,
      ],
      s: [r * 1.05, r * 0.95 * e, r * 1.05],
    };
  });
  return [{ g: 'boule', c: f, p: [0, y, 0], s: [r * 2, r * 2 * e, r * 2] }, ...bosses];
}

/** Tronc dodu un peu évasé au pied. */
function tronc(hauteur: number, epaisseur: number): Piece[] {
  return [
    { g: 'capsule', c: 'tronc', p: [0, hauteur / 2, 0], s: [epaisseur, hauteur / 2, epaisseur] },
    { g: 'boule', c: 'tronc', p: [0, 0.02, 0], s: [epaisseur * 2.2, 0.16, epaisseur * 2.2] },
  ];
}

/**
 * Où pendent les fruits (jusqu'à 3) : sur l'avant du feuillage, côté caméra (+x, +z), bien
 * visibles, à des hauteurs différentes.
 */
const PLACES_FRUITS: readonly V3[] = [
  [0.62, 0.05, 0.62],
  [0.95, -0.3, 0.15],
  [0.15, -0.28, 0.95],
];

/** Un fruit pendu au point (x, y, z). */
function fruit(f: FruitId, x: number, y: number, z: number): Piece[] {
  switch (f) {
    case 'pomme':
      return [
        { g: 'boule', c: 'pomme', p: [x, y, z], s: [0.22, 0.2, 0.22] },
        { g: 'capsule', c: 'queue', p: [x, y + 0.12, z], s: [0.015, 0.035, 0.015] },
        {
          g: 'boule',
          c: 'feuilleFruit',
          p: [x + 0.05, y + 0.14, z],
          s: [0.08, 0.025, 0.045],
          r: [0, 0, 0.5],
        },
      ];
    case 'poire':
      return [
        { g: 'boule', c: 'poire', p: [x, y - 0.03, z], s: [0.22, 0.2, 0.22] },
        { g: 'boule', c: 'poire', p: [x, y + 0.07, z], s: [0.14, 0.16, 0.14] },
        { g: 'capsule', c: 'queue', p: [x, y + 0.17, z], s: [0.015, 0.035, 0.015] },
      ];
    case 'cerise':
      return [
        { g: 'boule', c: 'cerise', p: [x - 0.06, y - 0.04, z + 0.03], s: [0.13, 0.13, 0.13] },
        { g: 'boule', c: 'cerise', p: [x + 0.06, y - 0.05, z - 0.03], s: [0.13, 0.13, 0.13] },
        {
          g: 'capsule',
          c: 'fane',
          p: [x - 0.03, y + 0.06, z + 0.015],
          s: [0.012, 0.06, 0.012],
          r: [0, 0, 0.45],
        },
        {
          g: 'capsule',
          c: 'fane',
          p: [x + 0.03, y + 0.05, z - 0.015],
          s: [0.012, 0.06, 0.012],
          r: [0, 0, -0.45],
        },
      ];
  }
}

/** Les fruits pendus à l'arbre adulte : un peu plus gros que nature, bien visibles de loin. */
const TAILLE_FRUIT = 1.3;
const fruitPendu = (f: FruitId, x: number, y: number, z: number): Piece[] =>
  agrandir(fruit(f, x, y, z), [x, y, z], TAILLE_FRUIT);

/** Petites fleurs blanches sur le cerisier (toujours là, même sans cerises). */
function fleursCerisier(y: number, r: number): Piece[] {
  return [
    [0.5, 0.55, 0.62],
    [-0.35, 0.7, 0.55],
    [0.7, 0.3, -0.3],
    [0.1, 0.9, 0.2],
    [-0.65, 0.25, 0.35],
  ].map(([x = 0, dy = 0, z = 0]): Piece => ({
    g: 'bille',
    c: 'fleurCerisier',
    p: [x * r, y + dy * r * ETIRE.cerisier, z * r],
    s: [0.09, 0.06, 0.09],
  }));
}

/**
 * Hauteur de la terre du grand pot : l'arbre y est planté. Le pot (2 × 2 cases, Fabio,
 * 19 décembre 2026 : « dans un pot plus large ») reprend les petits pots en terre cuite du rendu
 * PLANT-1, en plus large : corps évasé, bord roulé, terre brune.
 */
export const HAUT_POT = 0.6;
/** L'arbre dans son grand pot est un peu plus grand qu'avant (le pot occupe 2 × 2 cases). */
const TAILLE_ARBRE_POT = 1.2;

/** Le grand pot en terre cuite (repère du centre du pot, 2 × 2 cases). */
function grandPot(): Piece[] {
  return [
    { g: 'pot', c: 'pot', p: [0, HAUT_POT / 2, 0], s: [1.5, HAUT_POT, 1.5] },
    { g: 'tore', c: 'potBord', p: [0, HAUT_POT - 0.03, 0], s: [1.48, 1.1, 1.48] },
    { g: 'cylindre', c: 'terre', p: [0, HAUT_POT - 0.04, 0], s: [1.44, 0.04, 1.44] },
  ];
}

/** Ce qu'on dessine d'un arbre du verger dans cet état : son grand pot, l'arbre planté dedans. */
export function dessinArbre(e: EtatArbre): DessinCulture {
  const d = arbreSeul(e);
  const k = TAILLE_ARBRE_POT;
  const monte = (v: V3): V3 => [v[0] * k, v[1] * k + HAUT_POT, v[2] * k];
  return {
    pieces: [
      ...grandPot(),
      ...agrandir(d.pieces, [0, 0, 0], k).map((q) => ({
        ...q,
        p: [q.p[0], q.p[1] + HAUT_POT, q.p[2]] as V3,
      })),
    ],
    etincelles: d.etincelles.map(monte),
    bulle: d.bulle ? { ...d.bulle, y: d.bulle.y * k + HAUT_POT } : null,
    ombre: [Math.max(1.9, d.ombre?.[0] ?? 0), Math.max(1.9, d.ombre?.[1] ?? 0)],
    hauteur: d.hauteur * k + HAUT_POT,
  };
}

/** L'arbre seul dans cet état (repère de la terre où il est planté). */
function arbreSeul(e: EtatArbre): DessinCulture {
  if (e.etat === 'vide') {
    return { pieces: trou(), etincelles: [], bulle: null, ombre: null, hauteur: 0.6 };
  }
  const a = e.arbre;
  switch (e.etape) {
    case 'pousse':
      return {
        pieces: jeunePousse(a),
        etincelles: [],
        bulle: null,
        ombre: [0.6, 0.6],
        hauteur: 0.8,
      };
    case 'jeuneArbre': {
      const r = 0.42;
      return {
        pieces: [...tronc(0.7, 0.13), ...feuillage(a, 1.0, r)],
        etincelles: [],
        bulle: null,
        ombre: [0.95, 0.95],
        hauteur: 1.55,
      };
    }
    case 'adulte': {
      const { tronc: h, yFeuillage: y, rayon: r } = ARBRE_ADULTE;
      const e2 = ETIRE[a];
      const n = Math.max(0, Math.min(PLACES_FRUITS.length, Math.floor(e.fruits)));
      const fruits = PLACES_FRUITS.slice(0, n).flatMap(([fx, fy, fz]) =>
        fruitPendu(e.fruit, fx * r * 1.1, y + fy * r * e2, fz * r * 1.1),
      );
      const yHaut = y + r * e2;
      return {
        pieces: [
          ...tronc(h, 0.2),
          ...feuillage(a, y, r),
          ...(a === 'cerisier' ? fleursCerisier(y, r) : []),
          ...fruits,
        ],
        etincelles: n > 0 ? etincellesAutour(y - 0.2, r + 0.22, 6) : [],
        bulle: n > 0 ? { recolte: e.fruit, y: Math.max(Y_BULLE_ARBRE, yHaut + 0.25) } : null,
        ombre: [1.7, 1.7],
        hauteur: n > 0 ? Y_BULLE_ARBRE + 0.6 : yHaut + 0.1,
      };
    }
  }
}

/* ============================================================================
 * Décor des bandes (potager, verger), et ensemble
 * ========================================================================== */

/** Décor du potager (contre la clôture, rangée 3) : où va chaque objet, en coordonnées de bande. */
export const DECOR_POTAGER = {
  caisse: { travers: 3, long: 0 },
  arrosoir: { travers: 3, long: 1 },
  panneau: { travers: 3, long: 2 },
} as const satisfies Record<string, EmplacementBande>;

/** Décor du verger (contre la clôture) : panier de fruits et échelle. */
export const DECOR_VERGER = {
  panier: { travers: 3, long: 1 },
  echelle: { travers: 3, long: 2 },
} as const satisfies Record<string, EmplacementBande>;

/** Rotation (autour de y) qui tourne l'axe +z local vers `d` (x, z). */
const angleVers = (d: readonly [number, number]) => Math.atan2(d[0], d[1]);

/** Arrosoir bleu-gris dodu : corps, bec, anse, pomme d'arrosoir. */
function arrosoir(): Piece[] {
  return [
    { g: 'pot', c: 'arrosoir', p: [0, 0.15, 0], s: [0.3, 0.3, 0.3] },
    { g: 'cylindre', c: 'arrosoirBord', p: [0, 0.3, 0], s: [0.32, 0.03, 0.32] },
    { g: 'capsule', c: 'arrosoir', p: [0.2, 0.25, 0], s: [0.035, 0.12, 0.035], r: [0, 0, -0.9] },
    { g: 'cylindre', c: 'arrosoirBord', p: [0.3, 0.32, 0], s: [0.08, 0.04, 0.08], r: [0, 0, -0.9] },
    {
      g: 'tore',
      c: 'arrosoirBord',
      p: [-0.02, 0.38, 0],
      s: [0.22, 0.4, 0.22],
      r: [Math.PI / 2, 0, 0],
    },
  ];
}

/** Petite caisse en bois pleine de carottes. */
function caisse(): Piece[] {
  return [
    { g: 'galet', c: 'caisse', p: [0, 0.13, 0], s: [0.46, 0.26, 0.34] },
    { g: 'galet', c: 'caisseBord', p: [0, 0.2, 0], s: [0.48, 0.05, 0.36] },
    ...[-0.12, 0, 0.12].flatMap((x, k): Piece[] => [
      {
        g: 'boule',
        c: 'carotte',
        p: [x, 0.27, (k - 1) * 0.04],
        s: [0.12, 0.1, 0.12],
      },
      {
        g: 'capsule',
        c: 'fane',
        p: [x, 0.36, (k - 1) * 0.04],
        s: [0.03, 0.07, 0.03],
        r: [0, 0, (k - 1) * 0.4],
      },
    ]),
  ];
}

/** Petit panneau du potager : poteau, planche, une carotte peinte. */
function panneau(): Piece[] {
  return [
    { g: 'capsule', c: 'bacBord', p: [0, 0.26, 0], s: [0.045, 0.24, 0.045] },
    { g: 'galet', c: 'bac', p: [0, 0.52, 0.03], s: [0.46, 0.26, 0.06] },
    { g: 'boule', c: 'carotte', p: [-0.03, 0.51, 0.065], s: [0.16, 0.08, 0.02], r: [0, 0, -0.5] },
    { g: 'boule', c: 'fane', p: [0.08, 0.57, 0.065], s: [0.08, 0.05, 0.02], r: [0, 0, 0.6] },
  ];
}

/** Panier en osier plein de pommes. */
function panier(): Piece[] {
  return [
    { g: 'pot', c: 'panier', p: [0, 0.13, 0], s: [0.38, 0.26, 0.38] },
    { g: 'tore', c: 'panierBord', p: [0, 0.26, 0], s: [0.38, 0.5, 0.38] },
    { g: 'boule', c: 'pomme', p: [-0.07, 0.29, 0.03], s: [0.15, 0.14, 0.15] },
    { g: 'boule', c: 'pomme', p: [0.08, 0.29, -0.04], s: [0.15, 0.14, 0.15] },
    { g: 'boule', c: 'pomme', p: [0.01, 0.33, 0.08], s: [0.14, 0.13, 0.14] },
    { g: 'tore', c: 'panierBord', p: [0, 0.3, 0], s: [0.3, 0.45, 0.3], r: [Math.PI / 2, 0, 0] },
  ];
}

/** Échelle en bois appuyée sur la clôture (vers +z local, penchée). */
function echelle(): Piece[] {
  const pente = 0.32;
  const h = 1.05;
  const montant = (x: number): Piece => ({
    g: 'capsule',
    c: 'echelle',
    p: [x, (h / 2) * Math.cos(pente), (h / 2) * Math.sin(pente)],
    s: [0.035, h / 2, 0.035],
    r: [pente, 0, 0],
  });
  const barreaux = [0.2, 0.45, 0.7, 0.92].map((t): Piece => ({
    g: 'capsule',
    c: 'echelle',
    p: [0, t * h * Math.cos(pente), t * h * Math.sin(pente)],
    s: [0.025, 0.13, 0.025],
    r: [0, 0, Math.PI / 2],
  }));
  return [montant(-0.13), montant(0.13), ...barreaux];
}

/** Tourne des pièces de `angle` autour de y puis les pose au point (x, z). */
export function poser(pieces: readonly Piece[], x: number, z: number, angle = 0): Piece[] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return pieces.map((q) => ({
    ...q,
    p: [x + q.p[0] * c + q.p[2] * s, q.p[1], z - q.p[0] * s + q.p[2] * c],
    // La rotation propre de la pièce vient après celle de l'objet (ordre « YXZ » côté composant).
    r: [q.r?.[0] ?? 0, (q.r?.[1] ?? 0) + angle, q.r?.[2] ?? 0],
  }));
}

/** Un objet du décor d'une bande, posé dans le monde, avec la case qu'il occupe. */
export interface DecorPose {
  case: CaseFerme;
  pieces: readonly Piece[];
  ombre: readonly [number, number];
}

/** Le décor fixe d'une bande achetée de genre potager ou verger (rien pour les autres). */
export function decorBande(bande: BandeFerme, taille: number): DecorPose[] {
  const dehors = versDehors(bande);
  const vers = angleVers(dehors);
  const objet = (e: EmplacementBande, pieces: Piece[], angle: number, ombre: number) => {
    const c = caseDeBande(bande, taille, e);
    const [x, z] = centreCase(c);
    return { case: c, pieces: poser(pieces, x, z, angle), ombre: [ombre, ombre] as const };
  };
  if (bande.genre === 'potager') {
    return [
      objet(DECOR_POTAGER.caisse, caisse(), vers + 0.3, 0.7),
      objet(DECOR_POTAGER.arrosoir, arrosoir(), vers + 2.4, 0.6),
      // Le panneau regarde vers la ferme (dos à la clôture).
      objet(DECOR_POTAGER.panneau, panneau(), vers + Math.PI, 0.5),
    ];
  }
  if (bande.genre === 'verger') {
    return [
      objet(DECOR_VERGER.panier, panier(), vers + 0.4, 0.6),
      // L'échelle penche vers la clôture et s'y appuie.
      objet(DECOR_VERGER.echelle, echelle(), vers, 0.7),
    ];
  }
  return [];
}

/** Une culture posée : sa case, son dessin, et ce qu'on touche. */
export interface CulturePosee {
  genre: 'parcelle' | 'arbre' | 'pot' | 'gardeManger';
  /** N° de la parcelle ou de l'arbre ; rang du pot dans POTS ; 0 pour le garde-manger. */
  index: number;
  /** L'objet déplaçable (grand pot d'un arbre, petit pot, garde-manger). */
  objet?: ArbrePotId | ParcelleId | PotId | 'gardeManger';
  case: CaseFerme;
  x: number;
  z: number;
  /** Rotation Three.js autour de y (garde-manger tourné), 0 sinon. */
  angle: number;
  dessin: DessinCulture;
  /** Garde-manger amélioré : le meuble à dessiner (`MeubleGardeManger`). */
  meuble?: AllureMeuble | undefined;
  /** Plante qui pousse (ni vide ni prête) : part poussée, de 0 à 1 (la barre au-dessus). */
  progression: number | null;
}

/** Le garde-manger vu par la scène : sa pose (2 × 1 cases) et ce que montrent ses étagères. */
export interface GardeMangerPose {
  pose: Pose;
  contenu: ContenuGardeManger;
  /** Absente : 1, le petit buffet du départ. */
  allure?: AllureGardeManger | undefined;
}

/** Part poussée d'une plante qui pousse, `null` si vide ou prête. */
const progressionDe = (e: EtatParcelle): number | null =>
  e.etat === 'plante' && e.etape !== 'pret' ? e.progression : null;

/** Les parcelles, les arbres, les petits pots et le garde-manger posés dans le monde. */
export function culturesPosees(
  parcelles: readonly CultureEnPlace<EtatParcelle>[],
  arbres: readonly CultureEnPlace<EtatArbre>[],
  pots: readonly PotEnPlace[] = [],
  gardeManger: GardeMangerPose | null = null,
): CulturePosee[] {
  const poseUne = <E>(
    genre: 'parcelle' | 'arbre',
    c: CultureEnPlace<E>,
    dessin: (e: E) => DessinCulture,
    progression: number | null,
  ): CulturePosee => {
    // Un arbre est au centre de son grand pot (2 × 2 cases, `case` = son coin).
    const [x, z] = centreCase(c.case);
    const d = c.objet && estArbrePot(c.objet) ? 0.5 : 0;
    return {
      genre,
      index: c.index,
      case: c.case,
      x: x + d,
      z: z + d,
      angle: 0,
      dessin: dessin(c.etat),
      progression,
      ...(c.objet ? { objet: c.objet } : {}),
    };
  };
  const posesPots = pots.map((p): CulturePosee => {
    const [x, z] = centreCase(p.case);
    return {
      genre: 'pot',
      index: POTS.indexOf(p.pot),
      objet: p.pot,
      case: p.case,
      x,
      z,
      angle: 0,
      dessin: dessinPot(p.etat),
      progression: progressionDe(p.etat),
    };
  });
  const poseGm = (g: GardeMangerPose): CulturePosee => {
    const [x, z] = centreObjet('gardeManger', g.pose);
    return {
      genre: 'gardeManger',
      index: 0,
      objet: 'gardeManger',
      case: { i: g.pose.i, j: g.pose.j },
      x,
      z,
      angle: angleRotation(g.pose.rotation),
      dessin: dessinGardeManger(g.contenu, g.allure),
      meuble: g.allure === 1 ? undefined : g.allure,
      progression: null,
    };
  };
  return [
    ...parcelles.map((c) => poseUne('parcelle', c, dessinParcelle, progressionDe(c.etat))),
    ...arbres.map((c) => poseUne('arbre', c, dessinArbre, null)),
    ...posesPots,
    ...(gardeManger ? [poseGm(gardeManger)] : []),
  ];
}

/** Clé de ce que montre le garde-manger (pose et étagères). */
export function cleGardeManger(g: GardeMangerPose | null | undefined): string {
  if (!g) return '';
  const { pose: o, contenu: c } = g;
  return `g${g.allure ?? 1}@${o.i},${o.j},${o.rotation}:${c.granules ? 'G' : ''}${c.legumes.join(',')}/${c.fruits.join(',')}`;
}

/**
 * Clé courte de ce qui se voit des cultures (case, étape, légume ou arbre, fruits) : même clé,
 * même dessin. La scène ne refait ses maillages que quand elle change (pas à chaque tic).
 */
export function cleCultures(
  parcelles: readonly CultureEnPlace<EtatParcelle>[],
  arbres: readonly CultureEnPlace<EtatArbre>[],
  pots: readonly PotEnPlace[] = [],
  gardeManger: GardeMangerPose | null = null,
): string {
  const etape = (e: EtatParcelle) => (e.etat === 'vide' ? '-' : `${e.legume}/${e.etape}`);
  const t = pots.map((c) => `${c.pot}@${c.case.i},${c.case.j}:${etape(c.etat)}`);
  const p = parcelles.map(
    (c) =>
      `p${c.index}@${c.case.i},${c.case.j}:${c.etat.etat === 'vide' ? '-' : `${c.etat.legume}/${c.etat.etape}`}`,
  );
  const a = arbres.map(
    (c) =>
      `a${c.index}@${c.case.i},${c.case.j}:${c.etat.etat === 'vide' ? '-' : `${c.etat.arbre}/${c.etat.etape}/${c.etat.etape === 'adulte' ? Math.min(PLACES_FRUITS.length, c.etat.fruits) : 0}`}`,
  );
  return [...p, ...a, ...t, cleGardeManger(gardeManger)].join(';');
}

/** Pour les tests : aucune pièce sans taille (une pièce invisible ne sert à rien). */
export const piecesValides = (pieces: readonly Piece[]): boolean =>
  pieces.every((q) => q.s.every((v) => v > FAIBLE));
