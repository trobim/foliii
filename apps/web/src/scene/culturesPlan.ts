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
  bornesGrille,
  type ArbreId,
  type ArbrePotId,
  type EmplacementBande,
  type FruitId,
  type LegumeId,
  type RecolteId,
} from '@foliii/content';
import type {
  BandeFerme,
  CaseFerme,
  CultureEnPlace,
  EtatArbre,
  EtatParcelle,
} from '@foliii/game-core';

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
  | 'echelle';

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

/** Ce qu'on dessine d'une parcelle dans cet état (repère de sa case). */
export function dessinParcelle(e: EtatParcelle): DessinCulture {
  const base = bac();
  const sansRien = { etincelles: [], bulle: null, ombre: [1.05, 1.05] as const, hauteur: 0.7 };
  if (e.etat === 'vide') return { ...sansRien, pieces: [...base, ...sillons()] };
  switch (e.etape) {
    case 'graine':
      return { ...sansRien, pieces: [...base, ...graine(e.legume)] };
    case 'pousse':
      return { ...sansRien, pieces: [...base, ...pousse(), ...etiquette(e.legume)] };
    case 'moitie':
      return {
        ...sansRien,
        pieces: [...base, ...legumeGrand(e.legume, 0.6), ...etiquette(e.legume)],
      };
    case 'pret':
      return {
        pieces: [...base, ...legumeGrand(e.legume, 1)],
        etincelles: etincellesAutour(Y0 + 0.3, 0.42),
        bulle: { recolte: e.legume, y: Y_BULLE_PARCELLE },
        ombre: [1.05, 1.05],
        hauteur: Y_BULLE_PARCELLE + 0.6,
      };
  }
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
  genre: 'parcelle' | 'arbre';
  index: number;
  /** Le grand pot d'un arbre (objet déplaçable). */
  objet?: ArbrePotId;
  case: CaseFerme;
  x: number;
  z: number;
  dessin: DessinCulture;
}

/** Les parcelles et les arbres posés dans le monde (centre de leur case). */
export function culturesPosees(
  parcelles: readonly CultureEnPlace<EtatParcelle>[],
  arbres: readonly CultureEnPlace<EtatArbre>[],
): CulturePosee[] {
  const poseUne = <E>(
    genre: CulturePosee['genre'],
    c: CultureEnPlace<E>,
    dessin: (e: E) => DessinCulture,
  ): CulturePosee => {
    // Un arbre est au centre de son grand pot (2 × 2 cases, `case` = son coin).
    const [x, z] = centreCase(c.case);
    const d = c.objet ? 0.5 : 0;
    return {
      genre,
      index: c.index,
      case: c.case,
      x: x + d,
      z: z + d,
      dessin: dessin(c.etat),
      ...(c.objet ? { objet: c.objet } : {}),
    };
  };
  return [
    ...parcelles.map((c) => poseUne('parcelle', c, dessinParcelle)),
    ...arbres.map((c) => poseUne('arbre', c, dessinArbre)),
  ];
}

/**
 * Clé courte de ce qui se voit des cultures (case, étape, légume ou arbre, fruits) : même clé,
 * même dessin. La scène ne refait ses maillages que quand elle change (pas à chaque tic).
 */
export function cleCultures(
  parcelles: readonly CultureEnPlace<EtatParcelle>[],
  arbres: readonly CultureEnPlace<EtatArbre>[],
): string {
  const p = parcelles.map(
    (c) =>
      `p${c.index}@${c.case.i},${c.case.j}:${c.etat.etat === 'vide' ? '-' : `${c.etat.legume}/${c.etat.etape}`}`,
  );
  const a = arbres.map(
    (c) =>
      `a${c.index}@${c.case.i},${c.case.j}:${c.etat.etat === 'vide' ? '-' : `${c.etat.arbre}/${c.etat.etape}/${c.etat.etape === 'adulte' ? Math.min(PLACES_FRUITS.length, c.etat.fruits) : 0}`}`,
  );
  return [...p, ...a].join(';');
}

/** Pour les tests : aucune pièce sans taille (une pièce invisible ne sert à rien). */
export const piecesValides = (pieces: readonly Piece[]): boolean =>
  pieces.every((q) => q.s.every((v) => v > FAIBLE));
