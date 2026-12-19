/**
 * La maison en modules vue par la scène (Fabio, 19 décembre 2026 ; rendus CABMOD-FINAL) : la
 * cabane de base et les modules collés, faits EN CODE à partir de volumes simples (look « jouet en
 * feutrine », skill style-foliii). Module pur (pas de Three.js) : Maison.tsx dessine les pièces
 * calculées ici, jeuxScene.ts y fait entrer les cochons d'Inde, les tests le vérifient.
 *
 * Une maison = le petit graphe de game-core (`voisinsMaison` : la cabane puis chaque module, ses
 * voisins par côté, ce qu'il y a dessous et dessus). Chaque élément devient une liste de pièces :
 * - plancher en feutrine coloré par sorte (cabane crème, dormir lilas, manger jaune beurre, jouer
 *   menthe), percé d'une trappe au-dessus d'une rampe ;
 * - murs : les côtés tournés vers la caméra (avant +z, droite +x) sont ouverts, avec un muret
 *   bas pour voir dedans ; les deux autres sont pleins (panneau intérieur teinté par sorte) ; la
 *   cabane est fermée de partout, porte ronde (entrouverte) et hublots ;
 * - une arche à chaque jonction entre deux voisins (dessinée une seule fois, par l'élément qui a
 *   le voisin à droite ou devant) ;
 * - une « bouche de tunnel » vers un tunnel : un mur percé d'une ouverture ronde juste à la taille
 *   du tube (mur plein, ou petit mur bas sur un côté ouvert), avec un collier crème dehors et
 *   dedans ; le tube entre dans le mur (Fabio, 19 décembre 2026 : il ne flotte plus devant) ;
 * - poteaux aux coins, cheville ronde en haut (au ras du toit) ;
 * - toit plat épais en feutrine au bord brun, seulement s'il n'y a rien dessus ;
 * - mobilier simple (lits de paille, râtelier, biberon, gamelle, balles, bûche) ;
 * - rampe en bois vers le module du dessus, le long d'un côté sans arche ;
 * - tunnel 1 × 1 : tube de feutrine lilas, un bras vers chaque voisin (ou bout ouvert).
 *
 * Repère : celui de la maison, origine au centre de la cabane de base, au sol ; x vers +i, z vers
 * +j (1 case = 1 unité). Le dessin le pose au centre de la cabane (qui se déplace avec toute la
 * maison). Une pièce porte l'id de son élément (touché → menu de la cabane) et son étage (vue par
 * étage : `etatEtage`).
 */
import type { CoteAcces, EtageMaison, SorteModule } from '@foliii/content';
import { noeudsTournes, type CaseFerme, type NoeudMaison, type Pose } from '@foliii/game-core';
import type { DeplacementEnScene } from './placementScene';
import { EPAISSEUR_TOIT, HAUTEUR_ETAGE, JEU_MUR } from './cabaneScene';

export { HAUTEUR_ETAGE } from './cabaneScene';

/** Sorte d'un élément de la maison : un module ou la cabane de base. */
export type SorteElement = SorteModule | 'cabane';

/** Épaisseur du plancher (le cochon d'Inde marche dessus). */
export const EP_SOL = 0.12;
/** Épaisseur des murs. */
export const EP_MUR = 0.16;
/** Hauteur du muret des côtés ouverts. */
export const HAUT_MURET = 0.42;
/** Hauteur d'un mur plein (du plancher au toit). */
export const HAUT_MUR = HAUTEUR_ETAGE - EP_SOL;
/** Recul du milieu d'un mur extérieur depuis le bord de l'emprise. */
export const RECUL_MUR = JEU_MUR + EP_MUR / 2;
/** Longueur d'un mur d'une case et de deux cases (entre les poteaux des coins). */
export const LONG_MUR = { 1: 1 - RECUL_MUR, 2: 2 - 2 * RECUL_MUR } as const;
/** Arche : largeur et hauteur de l'ouverture, pour un mur d'une case et de deux cases. */
export const ARCHE = {
  1: { largeur: 0.62, hauteur: 0.84 },
  2: { largeur: 0.74, hauteur: 0.9 },
} as const;
/** Tube du tunnel : rayon et hauteur de son axe. */
export const RAYON_TUNNEL = 0.31;
export const AXE_TUNNEL = RAYON_TUNNEL + 0.02;
/**
 * Bouche de tunnel : rayon de l'ouverture ronde (un peu plus petit que le tube, qui entre dans le
 * mur), hauteur de l'ouverture depuis le bas du mur (le haut de l'arrondi suit le tube), hauteur du
 * petit mur bas des côtés ouverts.
 */
export const BOUCHE = {
  rayon: RAYON_TUNNEL - 0.02,
  hauteur: AXE_TUNNEL - EP_SOL + RAYON_TUNNEL - 0.02,
  hautBas: AXE_TUNNEL - EP_SOL + RAYON_TUNNEL + 0.12,
} as const;
/** Longueur d'un bras de tunnel relié à une pièce : du centre de la case au milieu de son mur. */
export const BRAS_RELIE = 0.5 + RECUL_MUR;
/** Rampe (repère « droite », voir `cadrePiece`) : x, z du bas et z du haut. */
export const RAMPE = { x: 0.6, bas: -0.78, haut: 0.42, largeur: 0.46 } as const;
/** Trappe du plancher du dessus (repère « droite ») : x de, z de (jusqu'au bord). */
export const TRAPPE = { x: 0.3, z: -0.5 } as const;

/** Formes des pièces (une géométrie partagée par forme, Maison.tsx). */
export type FormePiece =
  | 'sol'
  | 'solTrappe'
  | 'mur1'
  | 'mur2'
  | 'panneau1'
  | 'panneau2'
  | 'muret1'
  | 'muret2'
  | 'arche1'
  | 'arche2'
  | 'bouche'
  | 'boucheBasse'
  | 'poteau'
  | 'cheville'
  | 'toitBord'
  | 'toit'
  | 'porte'
  | 'hublot'
  | 'vitre'
  | 'lit'
  | 'paille'
  | 'coussin'
  | 'ratelier'
  | 'foin'
  | 'biberon'
  | 'bouchon'
  | 'gamelle'
  | 'carotte'
  | 'balle'
  | 'buche'
  | 'rampe'
  | 'marche'
  | 'tube'
  | 'joint'
  | 'couture'
  | 'creux';

/** Couleurs de la maison : clés de `palette.maison` (palettes.ts), jamais de couleur en dur. */
export type CouleurMaison =
  | 'bois'
  | 'boisClair'
  | 'poteau'
  | 'cheville'
  | 'toit'
  | 'toitBord'
  | 'porte'
  | 'vitre'
  | 'solCabane'
  | 'solDormir'
  | 'solManger'
  | 'solJouer'
  | 'panneauCabane'
  | 'panneauDormir'
  | 'panneauManger'
  | 'panneauJouer'
  | 'paille'
  | 'coussin'
  | 'biberon'
  | 'gamelle'
  | 'carotte'
  | 'balleA'
  | 'balleB'
  | 'balleC'
  | 'buche'
  | 'tunnel'
  | 'couture'
  | 'creux';

export type V3 = readonly [number, number, number];

/** Une pièce de la maison : une forme partagée, posée, tournée, mise à l'échelle. */
export interface PieceMaison {
  forme: FormePiece;
  couleur: CouleurMaison;
  /** Position (repère de la maison). Les murs, arches et poteaux ont leur origine en bas. */
  p: V3;
  /** Rotation (x, y, z). */
  r: V3;
  /** Échelle. */
  s: V3;
  /** L'élément (id de game-core : 'cabane', 'm1'…). */
  id: string;
  etage: EtageMaison;
  /** Pièce du toit (enlevée quand on regarde cet étage). */
  toit: boolean;
}

/** La porte de la cabane : sa case et la case devant (game-core `porteCabane`). */
export interface PorteMaison {
  porte: CaseFerme;
  devant: CaseFerme;
}

const UN: V3 = [1, 1, 1];
/** Collier d'une bouche de tunnel : la couture du tube, un peu plus large et plus épaisse. */
const COLLIER: V3 = [1.06, 1.06, 1.4];
const ZERO: V3 = [0, 0, 0];

/** Direction de chaque côté (avant = +j, arrière = −j, gauche = −i, droite = +i). */
export const DIRECTION: Readonly<Record<CoteAcces, readonly [number, number]>> = {
  avant: [0, 1],
  arriere: [0, -1],
  gauche: [-1, 0],
  droite: [1, 0],
};
const COTES: readonly CoteAcces[] = ['avant', 'gauche', 'arriere', 'droite'];

/**
 * Angle (autour de y) qui envoie +x sur le côté `cote` : le mobilier et la rampe sont dessinés
 * pour le côté droit, puis tournés (rotation Three.js : (x, z) → (x cos a + z sin a, −x sin a + z cos a)).
 */
export const ANGLE_COTE: Readonly<Record<CoteAcces, number>> = {
  droite: 0,
  avant: -Math.PI / 2,
  gauche: Math.PI,
  arriere: Math.PI / 2,
};

/** Tourne (x, z) de `a` autour de y (comme Three.js). */
export function tourner(x: number, z: number, a: number): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, -x * s + z * c];
}

/** Emprise d'un élément en cases : coin, largeur (i) et profondeur (j). */
interface Emprise {
  i0: number;
  j0: number;
  l: number;
  p: number;
}
function empriseDe(n: NoeudMaison): Emprise {
  const is = n.cases.map((c) => c.i);
  const js = n.cases.map((c) => c.j);
  const i0 = Math.min(...is);
  const j0 = Math.min(...js);
  return { i0, j0, l: Math.max(...is) - i0 + 1, p: Math.max(...js) - j0 + 1 };
}

/**
 * La maison montrée pendant qu'on déplace la cabane (posée en `pose`) : tournée sur place de la
 * rotation visée, comme elle le sera une fois posée (game-core `noeudsTournes`) ; ObjetPose
 * l'emmène ensuite d'un bloc jusqu'à la case visée. Sans déplacement de la cabane ou sans quart
 * de tour : `noeuds` tels quels.
 */
export function noeudsSouleves(
  noeuds: readonly NoeudMaison[],
  pose: Pose,
  deplacement: DeplacementEnScene | null | undefined,
): readonly NoeudMaison[] {
  if (deplacement?.objet !== 'cabane' || deplacement.rotation === pose.rotation) return noeuds;
  return noeudsTournes(noeuds, pose, { ...pose, rotation: deplacement.rotation });
}

/** Origine du repère de la maison : centre de la cabane de base, en cases (i, j). */
export function origineMaison(noeuds: readonly NoeudMaison[]): { i: number; j: number } {
  const cabane = noeuds.find((n) => n.id === 'cabane') ?? noeuds[0];
  if (!cabane) return { i: 0, j: 0 };
  const e = empriseDe(cabane);
  return { i: e.i0 + e.l / 2, j: e.j0 + e.p / 2 };
}

/** Centre d'un élément dans le repère de la maison, et sa base (y). */
export function centreElement(
  n: NoeudMaison,
  origine: { i: number; j: number },
): { x: number; z: number; y: number; dx: number; dz: number } {
  const e = empriseDe(n);
  return {
    x: e.i0 + e.l / 2 - origine.i,
    z: e.j0 + e.p / 2 - origine.j,
    y: (n.etage - 1) * HAUTEUR_ETAGE,
    dx: e.l / 2,
    dz: e.p / 2,
  };
}

const COULEUR_SOL: Readonly<Record<SorteElement, CouleurMaison>> = {
  cabane: 'solCabane',
  dormir: 'solDormir',
  manger: 'solManger',
  jouer: 'solJouer',
  tunnel: 'tunnel',
};
const COULEUR_PANNEAU: Readonly<Record<SorteElement, CouleurMaison>> = {
  cabane: 'panneauCabane',
  dormir: 'panneauDormir',
  manger: 'panneauManger',
  jouer: 'panneauJouer',
  tunnel: 'tunnel',
};

const parId = (noeuds: readonly NoeudMaison[]) => new Map(noeuds.map((n) => [n.id, n]));

/**
 * Le côté de la rampe d'un élément qui porte un module : le premier côté sans voisin (droite,
 * avant, gauche, arrière), pour ne pas passer devant une arche ; droite s'ils en ont tous.
 */
export function coteRampe(n: NoeudMaison): CoteAcces {
  const pris = new Set(n.voisins.map((v) => v.cote));
  return (['droite', 'avant', 'gauche', 'arriere'] as const).find((c) => !pris.has(c)) ?? 'droite';
}

/** Genre d'un bout de côté (une case de long). */
type Bout =
  | { genre: 'mur' | 'muret' }
  | { genre: 'arche'; voisin: string }
  | { genre: 'bouche'; voisin: string }
  | { genre: 'porte' }
  | { genre: 'rien' };

const memeBout = (a: Bout, b: Bout) =>
  a.genre === b.genre &&
  a.genre !== 'bouche' &&
  (a.genre !== 'arche' || (b.genre === 'arche' && a.voisin === b.voisin));

/**
 * Les bouts d'un côté de l'élément, case par case (dans le sens des i ou des j croissants) :
 * arche (voisin), porte, mur plein, muret ou rien (dessiné par le voisin).
 */
function boutsDuCote(
  n: NoeudMaison,
  cote: CoteAcces,
  e: Emprise,
  noeuds: ReadonlyMap<string, NoeudMaison>,
  porte: PorteMaison | null,
): Bout[] {
  const [di, dj] = DIRECTION[cote];
  const long = di === 0 ? e.l : e.p;
  const bouts: Bout[] = [];
  for (let k = 0; k < long; k++) {
    // La case de l'élément sur ce côté.
    const c: CaseFerme =
      di === 0
        ? { i: e.i0 + k, j: dj > 0 ? e.j0 + e.p - 1 : e.j0 }
        : { i: di > 0 ? e.i0 + e.l - 1 : e.i0, j: e.j0 + k };
    const v = n.voisins.find(
      (x) => x.cote === cote && x.cases.some((y) => y.i === c.i && y.j === c.j),
    );
    if (v) {
      const autre = noeuds.get(v.id);
      const tunnelIci = n.sorte === 'tunnel';
      const tunnelLa = autre?.sorte === 'tunnel';
      if (tunnelIci) bouts.push({ genre: 'rien' });
      // Bouche de tunnel : la pièce la dessine toujours.
      else if (tunnelLa) bouts.push({ genre: 'bouche', voisin: v.id });
      // Entre deux pièces : une seule arche, dessinée par celle qui a le voisin à droite/devant.
      else if (cote === 'droite' || cote === 'avant') bouts.push({ genre: 'arche', voisin: v.id });
      else bouts.push({ genre: 'rien' });
      continue;
    }
    if (
      n.sorte === 'cabane' &&
      porte &&
      porte.porte.i === c.i &&
      porte.porte.j === c.j &&
      porte.devant.i - c.i === di &&
      porte.devant.j - c.j === dj
    ) {
      bouts.push({ genre: 'porte' });
      continue;
    }
    if (n.sorte === 'tunnel') bouts.push({ genre: 'rien' });
    else if (n.sorte !== 'cabane' && (cote === 'avant' || cote === 'droite')) {
      bouts.push({ genre: 'muret' });
    } else bouts.push({ genre: 'mur' });
  }
  return bouts;
}

/** Ajoute les pièces d'une liste à une autre (sans `push(...)` sur de longues listes). */
function ajouter(liste: PieceMaison[], ...pieces: PieceMaison[]) {
  for (const p of pieces) liste.push(p);
}

/**
 * Les pièces de toute la maison. `porte` : la porte de la cabane (sans elle, la cabane est fermée).
 * Ordre stable (éléments dans l'ordre de game-core) : les mêmes pièces au même rang d'une image à
 * l'autre.
 */
export function piecesMaison(
  noeuds: readonly NoeudMaison[],
  porte: PorteMaison | null = null,
): PieceMaison[] {
  const pieces: PieceMaison[] = [];
  const origine = origineMaison(noeuds);
  const index = parId(noeuds);
  // Poteaux déjà posés (un seul par coin et par étage).
  const poteaux = new Set<string>();
  for (const n of noeuds) {
    const e = empriseDe(n);
    const c = centreElement(n, origine);
    const base = { id: n.id, etage: n.etage, toit: false };
    const piece = (
      forme: FormePiece,
      couleur: CouleurMaison,
      p: V3,
      r: V3 = ZERO,
      s: V3 = UN,
      toit = false,
    ): PieceMaison => ({ ...base, forme, couleur, p, r, s, toit });

    if (n.sorte === 'tunnel') {
      ajouter(pieces, ...piecesTunnel(n, c, e, index, piece));
      continue;
    }

    const y0 = c.y;
    const sol = y0 + EP_SOL;
    // Plancher (percé au-dessus d'une rampe : celle de l'élément du dessous).
    const dessous = n.dessous ? index.get(n.dessous) : undefined;
    if (dessous) {
      ajouter(
        pieces,
        piece(
          'solTrappe',
          COULEUR_SOL[n.sorte],
          [c.x, y0, c.z],
          [0, ANGLE_COTE[coteRampe(dessous)], 0],
        ),
      );
    } else {
      ajouter(pieces, piece('sol', COULEUR_SOL[n.sorte], [c.x, y0 + EP_SOL / 2, c.z]));
    }

    // Murs, côté par côté, en bouts d'une ou deux cases.
    for (const cote of COTES) {
      const [di, dj] = DIRECTION[cote];
      const bouts = boutsDuCote(n, cote, e, index, porte);
      const long = bouts.length;
      // Ligne du mur : bord de l'emprise (arche partagée) ou en retrait (mur extérieur).
      const bord = di === 0 ? c.z + dj * c.dz : c.x + di * c.dx;
      const angle = di === 0 ? 0 : Math.PI / 2;
      // Vers l'intérieur de l'élément.
      const dedans: [number, number] = [-di, -dj];
      for (let k = 0; k < long;) {
        const b = bouts[k]!;
        let n2 = 1;
        if (k + 1 < long && memeBout(b, bouts[k + 1]!) && b.genre !== 'porte') n2 = 2;
        const debut = k;
        k += n2;
        if (b.genre === 'rien') continue;
        // Milieu du bout le long du côté (de −long/2 à +long/2), sans les reculs des coins.
        const de = debut === 0 ? RECUL_MUR : 0;
        const a = k === long ? RECUL_MUR : 0;
        // Une bouche de tunnel reste centrée sur sa case (dans l'axe du tube), même au coin : le
        // poteau du coin cache le bout du mur qui le chevauche.
        const milieu =
          b.genre === 'bouche' ? debut + 0.5 - long / 2 : (debut + de + (k - a)) / 2 - long / 2;
        const longueur = k - a - (debut + de);
        const taille: 1 | 2 = longueur > 1.2 ? 2 : 1;
        // Position du milieu du bout.
        const partage = b.genre === 'arche';
        const retrait = partage ? 0 : RECUL_MUR;
        const ligne = bord - (di === 0 ? dj : di) * retrait;
        const [px, pz] = di === 0 ? [c.x + milieu, ligne] : [ligne, c.z + milieu];
        const p: V3 = [px, sol, pz];
        const r: V3 = [0, angle, 0];
        if (b.genre === 'bouche') {
          // Mur percé à la taille du tube (petit mur bas sur un côté ouvert), collier dehors et
          // dedans, centrés sur l'axe du tube.
          const ouvert = n.sorte !== 'cabane' && (cote === 'avant' || cote === 'droite');
          ajouter(pieces, piece(ouvert ? 'boucheBasse' : 'bouche', 'bois', p, r));
          const face = EP_MUR / 2 + 0.01;
          for (const sens of [1, -1]) {
            ajouter(
              pieces,
              piece(
                'couture',
                'couture',
                [px + di * face * sens, y0 + AXE_TUNNEL, pz + dj * face * sens],
                r,
                COLLIER,
              ),
            );
          }
        } else if (b.genre === 'arche' || b.genre === 'porte') {
          ajouter(pieces, piece(taille === 2 ? 'arche2' : 'arche1', 'bois', p, r));
          if (b.genre === 'porte') {
            // Porte ronde entrouverte, tournée vers le dehors : le gond au bord gauche de
            // l'ouverture (repère du mur), la porte s'ouvre de 110° vers l'extérieur.
            const w = ARCHE[1].largeur;
            const [gx, gz] = tourner(-w / 2 + 0.02, 0, angle);
            const ferme = tourner(1, 0, angle);
            const ouvre = 1.9;
            const ox = Math.cos(ouvre) * ferme[0] + Math.sin(ouvre) * di;
            const oz = Math.cos(ouvre) * ferme[1] + Math.sin(ouvre) * dj;
            ajouter(
              pieces,
              piece(
                'porte',
                'porte',
                [px + gx + di * (EP_MUR / 2), sol, pz + gz + dj * (EP_MUR / 2)],
                [0, Math.atan2(-oz, ox), 0],
              ),
            );
          }
        } else if (b.genre === 'mur') {
          ajouter(pieces, piece(taille === 2 ? 'mur2' : 'mur1', 'bois', p, r));
          const off = EP_MUR / 2 + 0.012;
          ajouter(
            pieces,
            piece(
              taille === 2 ? 'panneau2' : 'panneau1',
              COULEUR_PANNEAU[n.sorte],
              [px + dedans[0] * off, sol + 0.02, pz + dedans[1] * off],
              r,
            ),
          );
          // Hublot sur les murs de la cabane tournés vers la caméra.
          if (n.sorte === 'cabane' && (cote === 'avant' || cote === 'droite')) {
            const hors = EP_MUR / 2 + 0.01;
            const ph: V3 = [px - dedans[0] * hors, sol + 0.66, pz - dedans[1] * hors];
            ajouter(pieces, piece('hublot', 'poteau', ph, r), piece('vitre', 'vitre', ph, r));
          }
        } else {
          ajouter(pieces, piece(taille === 2 ? 'muret2' : 'muret1', 'bois', p, r));
        }
        // Poteau au milieu d'un côté quand deux bouts différents s'y touchent.
        if (k < long && k === long / 2) {
          const [qx, qz] =
            di === 0
              ? [c.x + k - long / 2, bord - dj * RECUL_MUR]
              : [bord - di * RECUL_MUR, c.z + k - long / 2];
          ajouterPoteau(qx, qz);
        }
      }
    }

    // Poteaux des quatre coins, cheville ronde en haut (posée avec le toit).
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      ajouterPoteau(c.x + sx * (c.dx - RECUL_MUR), c.z + sz * (c.dz - RECUL_MUR));
    }

    // Toit plat (rien dessus) : bord brun, dessus en feutrine.
    if (!n.dessus) {
      const l = 2 * c.dx - 2 * JEU_MUR;
      const pr = 2 * c.dz - 2 * JEU_MUR;
      ajouter(
        pieces,
        piece(
          'toitBord',
          'toitBord',
          [c.x, y0 + HAUTEUR_ETAGE + 0.05, c.z],
          ZERO,
          [l / 2, 1, pr / 2],
          true,
        ),
        piece(
          'toit',
          'toit',
          [c.x, y0 + HAUTEUR_ETAGE + EPAISSEUR_TOIT - 0.1, c.z],
          ZERO,
          [l / 2, 1, pr / 2],
          true,
        ),
      );
      for (const [sx, sz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        ajouter(
          pieces,
          piece(
            'cheville',
            'cheville',
            [
              c.x + sx * (c.dx - RECUL_MUR),
              y0 + HAUTEUR_ETAGE + EPAISSEUR_TOIT,
              c.z + sz * (c.dz - RECUL_MUR),
            ],
            ZERO,
            UN,
            true,
          ),
        );
      }
    }

    // Mobilier et rampe, dessinés pour le côté droit puis tournés.
    const angleMeubles = n.dessus ? ANGLE_COTE[coteRampe(n)] : 0;
    for (const m of meubles(n.sorte, !!n.dessus)) {
      const [mx, mz] = tourner(m.p[0], m.p[2], angleMeubles);
      ajouter(
        pieces,
        piece(
          m.forme,
          m.couleur,
          [c.x + mx, sol + m.p[1], c.z + mz],
          [m.r[0], m.r[1] + angleMeubles, m.r[2]],
          m.s,
        ),
      );
    }

    function ajouterPoteau(x: number, z: number) {
      const cle = `${n.etage}|${x.toFixed(3)}|${z.toFixed(3)}`;
      if (poteaux.has(cle)) return;
      poteaux.add(cle);
      ajouter(pieces, piece('poteau', 'bois', [x, y0, z]));
    }
  }
  return pieces;
}

type Fabrique = (
  forme: FormePiece,
  couleur: CouleurMaison,
  p: V3,
  r?: V3,
  s?: V3,
  toit?: boolean,
) => PieceMaison;

/** Un tunnel : un bras de tube vers chaque voisin (bout ouvert en face s'il n'en a qu'un). */
function piecesTunnel(
  n: NoeudMaison,
  c: { x: number; z: number },
  e: Emprise,
  index: ReadonlyMap<string, NoeudMaison>,
  piece: Fabrique,
): PieceMaison[] {
  const pieces: PieceMaison[] = [];
  const bras = brasTunnel(n).map((b) => ({
    ...b,
    piece: n.voisins.some((v) => v.cote === b.cote && index.get(v.id)?.sorte !== 'tunnel'),
  }));
  void e;
  ajouter(pieces, piece('joint', 'tunnel', [c.x, AXE_TUNNEL, c.z]));
  for (const { cote, ouvert, piece: versPiece } of bras) {
    const [di, dj] = DIRECTION[cote];
    const angle = di === 0 ? 0 : Math.PI / 2;
    // Vers une pièce, le bras va jusque dans son mur (la pièce dessine la bouche et ses colliers) ;
    // vers un autre tunnel ou un bout ouvert, il s'arrête au bord de la case.
    const long = versPiece ? BRAS_RELIE : 0.5;
    ajouter(
      pieces,
      piece(
        'tube',
        'tunnel',
        [c.x + (di * long) / 2, AXE_TUNNEL, c.z + (dj * long) / 2],
        [0, angle, 0],
        [1, 1, long / 0.5],
      ),
    );
    // Couture crème au bout ouvert, ou contre le tunnel voisin.
    if (!versPiece) {
      const bout = ouvert ? 0.46 : 0.47;
      ajouter(
        pieces,
        piece('couture', 'couture', [c.x + di * bout, AXE_TUNNEL, c.z + dj * bout], [0, angle, 0]),
      );
    }
    if (ouvert) {
      // Le creux sombre du tube, un peu en retrait : on voit qu'il est ouvert.
      ajouter(
        pieces,
        piece('creux', 'creux', [c.x + di * 0.3, AXE_TUNNEL, c.z + dj * 0.3], [0, angle, 0]),
      );
    }
  }
  return pieces;
}

/** Les bras d'un tunnel : un par voisin, et le bout ouvert en face s'il n'a qu'un voisin. */
export function brasTunnel(n: NoeudMaison): { cote: CoteAcces; ouvert: boolean }[] {
  const cotes = [...new Set(n.voisins.map((v) => v.cote))];
  const bras = cotes.map((cote) => ({ cote, ouvert: false }));
  if (cotes.length === 1) {
    const [di, dj] = DIRECTION[cotes[0]!];
    const face = COTES.find((k) => DIRECTION[k][0] === -di && DIRECTION[k][1] === -dj)!;
    bras.push({ cote: face, ouvert: true });
  }
  if (cotes.length === 0) {
    bras.push({ cote: 'droite', ouvert: true }, { cote: 'gauche', ouvert: true });
  }
  return bras;
}

interface Meuble {
  forme: FormePiece;
  couleur: CouleurMaison;
  /** Position dans le repère du côté droit, y depuis le plancher. */
  p: V3;
  r: V3;
  s: V3;
}

const m = (forme: FormePiece, couleur: CouleurMaison, p: V3, r: V3 = ZERO, s: V3 = UN): Meuble => ({
  forme,
  couleur,
  p,
  r,
  s,
});

/** Un lit de paille (cadre en bois, matelas de paille, petit coussin) au point (x, z). */
const lit = (x: number, z: number): Meuble[] => [
  m('lit', 'boisClair', [x, 0.05, z]),
  m('paille', 'paille', [x, 0.13, z]),
  m('coussin', 'coussin', [x, 0.21, z - 0.26]),
];

/**
 * Le mobilier d'une sorte, dans le repère du côté droit (la bande x > 0,3 reste libre pour la
 * rampe et le passage). Rien ne dépasse de l'emprise.
 */
export function meubles(sorte: SorteElement, rampe: boolean): Meuble[] {
  const liste: Meuble[] = [];
  switch (sorte) {
    case 'dormir':
      liste.push(...lit(-0.5, -0.45), ...lit(-0.5, 0.48));
      break;
    case 'manger':
      liste.push(
        m('ratelier', 'boisClair', [-0.2, 0, -0.76]),
        m('foin', 'paille', [-0.2, 0.42, -0.76]),
        m('biberon', 'biberon', [-0.82, 0.42, 0.25]),
        m('bouchon', 'boisClair', [-0.82, 0.2, 0.25]),
        m('gamelle', 'gamelle', [-0.42, 0, 0.5]),
        m('carotte', 'carotte', [-0.48, 0.12, 0.47], [0, 0, 1.2]),
        m('carotte', 'carotte', [-0.36, 0.12, 0.55], [0.4, 0, -1.1]),
      );
      break;
    case 'jouer':
      liste.push(
        m('balle', 'balleA', [-0.62, 0.16, 0.52]),
        m('balle', 'balleB', [-0.18, 0.16, -0.66]),
        m('balle', 'balleC', [0.05, 0.16, 0.68], ZERO, [0.8, 0.8, 0.8]),
        m('buche', 'buche', [-0.72, 0.13, -0.28], [Math.PI / 2, 0, 0]),
      );
      break;
    case 'cabane':
      liste.push(m('foin', 'paille', [-0.6, 0.1, -0.6], [0, 0.5, 0], [0.8, 0.6, 1.4]));
      break;
    case 'tunnel':
      break;
  }
  if (rampe) {
    const run = RAMPE.haut - RAMPE.bas;
    const montee = HAUTEUR_ETAGE - EP_SOL;
    const pente = Math.atan2(montee, run);
    const zm = (RAMPE.haut + RAMPE.bas) / 2;
    liste.push(m('rampe', 'boisClair', [RAMPE.x, montee / 2, zm], [-pente, 0, 0]));
    for (let k = 1; k <= 4; k++) {
      const u = k / 5;
      liste.push(
        m('marche', 'bois', [RAMPE.x, montee * u + 0.04, RAMPE.bas + run * u], [-pente, 0, 0]),
      );
    }
  }
  return liste;
}

/* ===================================================================== *
 * Vue par étage
 * ===================================================================== */

/** Étage regardé : `null` = toute la maison, toits posés ; n = étages au-dessus de n cachés. */
export type EtageVu = null | 1 | 2 | 3;

/** Assombrissement des étages sous l'étage regardé (fraction vers la couleur d'ombre). */
export const SOMBRE_DESSOUS = 0.32;

/**
 * Ce que devient une pièce quand on regarde l'étage `vu` : visible ou pas, assombrie ou pas.
 * Les étages au-dessus sont cachés, le toit de l'étage regardé est enlevé (on voit dedans), les
 * étages en dessous sont un peu assombris.
 */
export function etatEtage(
  piece: Pick<PieceMaison, 'etage' | 'toit'>,
  vu: EtageVu,
): { visible: boolean; sombre: boolean } {
  if (vu === null) return { visible: true, sombre: false };
  if (piece.etage > vu) return { visible: false, sombre: false };
  if (piece.etage === vu) return { visible: !piece.toit, sombre: false };
  return { visible: true, sombre: true };
}

/** Haut de la maison au-dessus de la cabane (toit compris) : la barre de propreté flotte dessus. */
export function hautSurCabane(noeuds: readonly NoeudMaison[]): number {
  const index = parId(noeuds);
  let n = index.get('cabane');
  let etages = 1;
  while (n?.dessus) {
    n = index.get(n.dessus);
    etages += 1;
  }
  return etages * HAUTEUR_ETAGE + EPAISSEUR_TOIT;
}

/** Les cases au sol de la maison (étage 1 : cabane, modules, tunnels), clés « i,j ». */
export function casesSolMaison(noeuds: readonly NoeudMaison[]): string[] {
  return noeuds.filter((n) => n.etage === 1).flatMap((n) => n.cases.map((c) => `${c.i},${c.j}`));
}

/* ===================================================================== *
 * Parcours des cochons d'Inde dans la maison
 * ===================================================================== */

/** Un point d'un parcours dans la maison : où, à quelle hauteur, à quel étage, caché (tunnel). */
export interface PointMaison {
  x: number;
  z: number;
  /** Hauteur des pattes (plancher). */
  h: number;
  etage: EtageMaison;
  /** Dans le tube du tunnel : le cochon d'Inde y disparaît (il se faufile). */
  cache: boolean;
}

/** Hauteur du plancher d'un élément (0 dans un tunnel). */
const hauteurSol = (n: NoeudMaison) =>
  n.sorte === 'tunnel' ? 0 : (n.etage - 1) * HAUTEUR_ETAGE + EP_SOL;

/** Le point au milieu de l'élément. */
function pointCentre(n: NoeudMaison, origine: { i: number; j: number }): PointMaison {
  const c = centreElement(n, origine);
  return { x: c.x, z: c.z, h: hauteurSol(n), etage: n.etage, cache: n.sorte === 'tunnel' };
}

/** Passage de `a` à son voisin `b` (même étage) : de part et d'autre de l'arche. */
function passageVoisin(
  a: NoeudMaison,
  b: NoeudMaison,
  origine: { i: number; j: number },
): PointMaison[] {
  const v = a.voisins.find((x) => x.id === b.id);
  if (!v) return [];
  const [di, dj] = DIRECTION[v.cote];
  const mx = v.cases.reduce((s, c) => s + c.i + 0.5, 0) / v.cases.length - origine.i;
  const mz = v.cases.reduce((s, c) => s + c.j + 0.5, 0) / v.cases.length - origine.j;
  // Le bord commun : à une demi-case du centre des cases qui touchent.
  const bx = mx + di * 0.5;
  const bz = mz + dj * 0.5;
  const ha = hauteurSol(a);
  const hb = hauteurSol(b);
  return [
    { x: bx - di * 0.35, z: bz - dj * 0.35, h: ha, etage: a.etage, cache: a.sorte === 'tunnel' },
    { x: bx + di * 0.35, z: bz + dj * 0.35, h: hb, etage: b.etage, cache: b.sorte === 'tunnel' },
  ];
}

/** Montée de `a` à `b` (posé dessus) par la rampe de `a`. */
function passageRampe(
  a: NoeudMaison,
  b: NoeudMaison,
  origine: { i: number; j: number },
): PointMaison[] {
  const c = centreElement(a, origine);
  const angle = ANGLE_COTE[coteRampe(a)];
  const [px, pz] = tourner(RAMPE.x, RAMPE.bas - 0.08, angle);
  const [qx, qz] = tourner(RAMPE.x, RAMPE.haut + 0.05, angle);
  return [
    { x: c.x + px, z: c.z + pz, h: hauteurSol(a), etage: a.etage, cache: false },
    { x: c.x + qx, z: c.z + qz, h: hauteurSol(b), etage: b.etage, cache: false },
  ];
}

/**
 * Le parcours de l'élément `depart` à l'élément `arrivee` (parcours en largeur dans le graphe :
 * arches entre voisins, rampes vers le dessus), centres compris ; `null` s'il n'y a pas de chemin.
 */
export function parcoursMaison(
  noeuds: readonly NoeudMaison[],
  depart: string,
  arrivee: string,
): PointMaison[] | null {
  const index = parId(noeuds);
  const origine = origineMaison(noeuds);
  const precedent = new Map<string, string | null>([[depart, null]]);
  const file = [depart];
  for (let k = 0; k < file.length; k++) {
    const n = index.get(file[k]!);
    if (!n) continue;
    if (n.id === arrivee) break;
    const suivants = [
      ...n.voisins.map((v) => v.id),
      ...(n.dessus ? [n.dessus] : []),
      ...(n.dessous ? [n.dessous] : []),
    ];
    for (const s of suivants) {
      if (precedent.has(s) || !index.has(s)) continue;
      precedent.set(s, n.id);
      file.push(s);
    }
  }
  if (!precedent.has(arrivee)) return null;
  const ids: string[] = [];
  for (let k: string | null = arrivee; k !== null; k = precedent.get(k) ?? null) ids.unshift(k);
  const points: PointMaison[] = [pointCentre(index.get(ids[0]!)!, origine)];
  for (let k = 1; k < ids.length; k++) {
    const a = index.get(ids[k - 1]!)!;
    const b = index.get(ids[k]!)!;
    if (a.dessus === b.id) points.push(...passageRampe(a, b, origine));
    else if (b.dessus === a.id) points.push(...[...passageRampe(b, a, origine)].reverse());
    else points.push(...passageVoisin(a, b, origine));
    points.push(pointCentre(b, origine));
  }
  return points;
}

/**
 * Une entrée de la maison, du dehors : la case devant la porte de la cabane, ou devant le bout
 * ouvert d'un tunnel. `dehors` : le point dehors (repère de la maison), `sortie` : la direction
 * qui sort de la maison, `seuil` : les points du seuil au centre de l'élément (`noeud`).
 */
export interface EntreeMaison {
  noeud: string;
  case: CaseFerme;
  dehors: readonly [number, number];
  sortie: readonly [number, number];
  seuil: PointMaison[];
}

/** Les entrées de la maison : la porte de la cabane, puis les bouts ouverts des tunnels. */
export function entreesMaison(
  noeuds: readonly NoeudMaison[],
  porte: PorteMaison | null,
): EntreeMaison[] {
  const origine = origineMaison(noeuds);
  const entrees: EntreeMaison[] = [];
  const index = parId(noeuds);
  const cabane = index.get('cabane');
  if (cabane && porte) {
    const sx = porte.devant.i - porte.porte.i;
    const sz = porte.devant.j - porte.porte.j;
    const px = porte.porte.i + 0.5 - origine.i;
    const pz = porte.porte.j + 0.5 - origine.j;
    entrees.push({
      noeud: 'cabane',
      case: porte.devant,
      dehors: [px + sx, pz + sz],
      sortie: [sx, sz],
      seuil: [
        { x: px + sx * 0.85, z: pz + sz * 0.85, h: 0, etage: 1, cache: false },
        { x: px + sx * 0.15, z: pz + sz * 0.15, h: EP_SOL, etage: 1, cache: false },
        pointCentre(cabane, origine),
      ],
    });
  }
  for (const n of noeuds) {
    if (n.sorte !== 'tunnel') continue;
    const c = centreElement(n, origine);
    for (const b of brasTunnel(n)) {
      if (!b.ouvert) continue;
      const [di, dj] = DIRECTION[b.cote];
      const cel = n.cases[0]!;
      entrees.push({
        noeud: n.id,
        case: { i: cel.i + di, j: cel.j + dj },
        dehors: [c.x + di, c.z + dj],
        sortie: [di, dj],
        seuil: [
          { x: c.x + di * 0.6, z: c.z + dj * 0.6, h: 0, etage: 1, cache: false },
          pointCentre(n, origine),
        ],
      });
    }
  }
  return entrees;
}

/** Ce que le cochon d'Inde fait dans chaque sorte de pièce (jeuxScene `GenreJeu`). */
export const ACTION_PIECE = {
  dormir: 'sieste',
  manger: 'manger',
  jouer: 'ronger',
} as const;

/**
 * Sa place dans la pièce (repère du côté droit, depuis le centre), et la direction de son regard :
 * dormir au milieu entre les deux lits, manger devant le râtelier, jouer au milieu des balles.
 */
export const PLACE_PIECE: Readonly<
  Record<keyof typeof ACTION_PIECE, { x: number; z: number; regard: readonly [number, number] }>
> = {
  dormir: { x: 0.02, z: 0.02, regard: [0, 1] },
  manger: { x: -0.15, z: -0.2, regard: [0, -1] },
  jouer: { x: -0.1, z: 0.05, regard: [-1, 0] },
};

/** La place du cochon d'Inde dans la pièce `n` (repère de la maison) et son regard. */
export function placeDansPiece(
  n: NoeudMaison,
  noeuds: readonly NoeudMaison[],
): { point: PointMaison; regard: readonly [number, number] } | null {
  if (n.sorte !== 'dormir' && n.sorte !== 'manger' && n.sorte !== 'jouer') return null;
  const origine = origineMaison(noeuds);
  const c = centreElement(n, origine);
  const angle = n.dessus ? ANGLE_COTE[coteRampe(n)] : 0;
  const place = PLACE_PIECE[n.sorte];
  const [x, z] = tourner(place.x, place.z, angle);
  const regard = tourner(place.regard[0], place.regard[1], angle);
  return {
    point: { x: c.x + x, z: c.z + z, h: hauteurSol(n), etage: n.etage, cache: false },
    regard,
  };
}
