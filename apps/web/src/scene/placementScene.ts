/**
 * Placement libre des objets de la ferme vu par la scène (J3, décision de Fabio du
 * 12 décembre 2026). Module pur (pas de Three.js) : testé seul.
 *
 * Repère (le même que CHEMIN dans plan.ts et GRILLE dans @foliii/content) : l'île fait 8 × 8 cases
 * d'une unité ; colonne i et rangée j de 0 à 7, centre de case x = i − 3,5, z = j − 3,5. La case
 * d'un objet est son coin aux plus petits i et j ; l'objet couvre `largeur` cases selon i (x) et
 * `profondeur` selon j (z).
 */
import { GRILLE, OBJETS_DEPLACABLES, type ObjetId } from '@foliii/content';
import type { CaseFerme, Disposition } from '@foliii/game-core';
import type { AchatEmplacement, EtatEmplacement } from './marcheScene';

export type { ObjetId };
export type { CaseFerme, Disposition };

/** Où sont les objets déplaçables, et lesquels sont dans la scène maintenant. */
export interface PlacementEnScene {
  disposition: Readonly<Disposition>;
  /** Objets présents (`objetsPresents(ferme)`), dans l'ordre de OBJETS_DEPLACABLES. */
  presents: readonly ObjetId[];
}

/**
 * Déplacement en cours (l'interface s'occupe des gestes ; la scène ne fait que montrer) :
 * l'objet levé, la case de coin visée sous le doigt (`null` : hors de l'île), si elle est
 * acceptée (`peutPoser`), et toutes les cases de coin possibles (`casesPossibles`).
 */
export interface DeplacementEnScene {
  objet: ObjetId;
  coin: CaseFerme | null;
  valide: boolean;
  possibles: readonly CaseFerme[];
}

/** Hauteur à laquelle l'objet déplacé flotte au-dessus de l'herbe. */
export const HAUTEUR_LEVE = 0.25;

/** Taille d'un objet en cases (largeur selon i, profondeur selon j). */
export function tailleObjet(objet: ObjetId): { largeur: number; profondeur: number } {
  return OBJETS_DEPLACABLES.find((o) => o.id === objet)?.taille ?? { largeur: 1, profondeur: 1 };
}

/** Centre d'une case (x, z). */
export function centreCase(c: CaseFerme): [number, number] {
  return [c.i + 0.5 - GRILLE.colonnes / 2, c.j + 0.5 - GRILLE.rangees / 2];
}

/** Centre de l'emprise d'un objet posé avec son coin sur `coin` (x, z). */
export function centreObjet(objet: ObjetId, coin: CaseFerme): [number, number] {
  const { largeur, profondeur } = tailleObjet(objet);
  return [coin.i + largeur / 2 - GRILLE.colonnes / 2, coin.j + profondeur / 2 - GRILLE.rangees / 2];
}

/**
 * La case sous un point du sol (x, z), ou `null` hors de l'île. Pour le doigt : intersecter le
 * rayon de la caméra avec le plan y = 0 (le dessus de l'herbe), puis appeler cette fonction.
 */
export function caseSousPoint(x: number, z: number): CaseFerme | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  const i = Math.floor(x + GRILLE.colonnes / 2);
  const j = Math.floor(z + GRILLE.rangees / 2);
  if (i < 0 || j < 0 || i >= GRILLE.colonnes || j >= GRILLE.rangees) return null;
  return { i, j };
}

/** Les cases couvertes par l'objet posé avec son coin sur `coin`. */
export function casesObjet(objet: ObjetId, coin: CaseFerme): CaseFerme[] {
  const { largeur, profondeur } = tailleObjet(objet);
  const cases: CaseFerme[] = [];
  for (let dj = 0; dj < profondeur; dj++) {
    for (let di = 0; di < largeur; di++) cases.push({ i: coin.i + di, j: coin.j + dj });
  }
  return cases;
}

/** Clé d'une case (« i,j »). */
export const cleCase = (c: CaseFerme): string => `${c.i},${c.j}`;

/** Les cases prises par les objets présents (clés « i,j »). */
export function casesOccupees(p: PlacementEnScene): Set<string> {
  const prises = new Set<string>();
  for (const id of p.presents) {
    for (const c of casesObjet(id, p.disposition[id])) prises.add(cleCase(c));
  }
  return prises;
}

/**
 * Vrai si le point (x, z) tombe sur une case prise, agrandie de `marge` de chaque côté (le corps
 * d'un cochon d'Inde : son centre reste à `marge` du bord de l'objet).
 */
export function surCaseOccupee(
  prises: ReadonlySet<string>,
  x: number,
  z: number,
  marge = 0,
): boolean {
  if (prises.size === 0) return false;
  const i0 = Math.floor(x - marge + GRILLE.colonnes / 2);
  const i1 = Math.floor(x + marge + GRILLE.colonnes / 2);
  const j0 = Math.floor(z - marge + GRILLE.rangees / 2);
  const j1 = Math.floor(z + marge + GRILLE.rangees / 2);
  for (let i = i0; i <= i1; i++) {
    for (let j = j0; j <= j1; j++) if (prises.has(`${i},${j}`)) return true;
  }
  return false;
}

/** Objet de départ que remplace chaque achat (l'emplacement le suit avant l'achat). */
export const REMPLACE_PAR: Readonly<Record<AchatEmplacement, ObjetId>> = {
  mangeoire: 'foin',
  abreuvoir: 'biberon',
};

/**
 * Décalage du petit panneau d'achat par rapport au centre de sa case : dans le coin de la case à
 * droite de l'écran (la caméra regarde depuis +x, +z : la droite de l'écran est (+x, −z)), à côté
 * de l'objet sans le cacher.
 */
const PANNEAU = { d: 0.4, demiLargeur: 0.25 } as const;
/** Le panneau reste en deçà de la clôture (3,85), même sur une case du bord. */
const BORD_PANNEAU = 3.8;
/** Coins de la case essayés dans l'ordre : droite de l'écran, gauche, fond, devant. */
const COINS_PANNEAU: ReadonlyArray<readonly [number, number]> = [
  [1, -1],
  [-1, 1],
  [-1, -1],
  [1, 1],
];

/**
 * Où planter le petit panneau en bois d'un emplacement d'achat sur la case de centre (x, z) :
 * à droite de l'objet vu de la caméra ; sur une case du bord, dans un autre coin de la case, pour
 * rester dans la clôture.
 */
export function panneauSur(x: number, z: number): [number, number] {
  const max = BORD_PANNEAU - PANNEAU.demiLargeur;
  for (const [sx, sz] of COINS_PANNEAU) {
    const px = x + sx * PANNEAU.d;
    const pz = z + sz * PANNEAU.d;
    if (Math.abs(px) < max && Math.abs(pz) < max) return [px, pz];
  }
  return [x, z];
}

/**
 * Placement quand l'interface n'en donne pas : chaque objet sur sa case de départ, présents
 * selon les achats faits (`emplacements` du marché, ou aucun achat).
 */
export function placementDepart(
  emplacements?: Readonly<Record<AchatEmplacement, EtatEmplacement>>,
): PlacementEnScene {
  const achetes = new Set(
    (Object.keys(emplacements ?? {}) as AchatEmplacement[]).filter(
      (a) => emplacements?.[a] === 'achete',
    ),
  );
  const remplaces = new Set(
    OBJETS_DEPLACABLES.filter(
      (o) => o.achat !== undefined && achetes.has(o.achat as AchatEmplacement),
    ).flatMap((o) => o.remplace ?? []),
  );
  return {
    disposition: Object.fromEntries(
      OBJETS_DEPLACABLES.map((o) => [o.id, { i: o.caseDepart.i, j: o.caseDepart.j }]),
    ) as Disposition,
    presents: OBJETS_DEPLACABLES.filter(
      (o) =>
        (o.achat === undefined || achetes.has(o.achat as AchatEmplacement)) && !remplaces.has(o.id),
    ).map((o) => o.id),
  };
}

/**
 * Où dessiner un objet présent : à sa case, posé ; ou, s'il est en train d'être déplacé, à la
 * case visée (à sa case si le doigt est hors de l'île), soulevé.
 */
export function poseObjet(
  objet: ObjetId,
  placement: PlacementEnScene,
  deplacement: DeplacementEnScene | null | undefined,
): { x: number; z: number; leve: boolean } {
  const leve = deplacement?.objet === objet;
  const coin = (leve ? deplacement.coin : null) ?? placement.disposition[objet];
  const [x, z] = centreObjet(objet, coin);
  return { x, z, leve };
}
