import { CABANE_NIVEAUX, CABANE_PAR_NIVEAU, modeleModule, type SorteModule } from '@foliii/content';
import type { CaseFerme, Ferme, ModuleMaison, Pose } from './types';

/*
 * Maison en modules : les cases qu'occupent les modules (sans dépendre du placement, pour que
 * placement.ts et maison.ts puissent tous deux s'en servir sans s'importer en boucle).
 */

/** Les modules posés de cette ferme (aucun si `maison` est absent). */
export const modulesDe = (ferme: Ferme): readonly ModuleMaison[] => ferme.maison?.modules ?? [];

/** Les cases d'un module de cette sorte, coin sur (i, j) (selon i, puis selon j). */
export function casesModule(m: { sorte: SorteModule; i: number; j: number }): CaseFerme[] {
  const { largeur, profondeur } = modeleModule(m.sorte).taille;
  const cases: CaseFerme[] = [];
  for (let dj = 0; dj < profondeur; dj++) {
    for (let di = 0; di < largeur; di++) cases.push({ i: m.i + di, j: m.j + dj });
  }
  return cases;
}

/** Les cases au sol des modules (étage 1, tunnels compris), sans la cabane de base. */
export function casesSolModules(ferme: Ferme): CaseFerme[] {
  return modulesDe(ferme)
    .filter((m) => m.etage === 1)
    .flatMap(casesModule);
}

/** La même maison, tous les modules décalés de (di, dj) (la cabane a bougé d'autant). */
export function maisonDecalee(ferme: Ferme, di: number, dj: number): Ferme {
  if (!ferme.maison || (di === 0 && dj === 0)) return ferme;
  return {
    ...ferme,
    maison: {
      ...ferme.maison,
      modules: ferme.maison.modules.map((m) => ({ ...m, i: m.i + di, j: m.j + dj })),
    },
  };
}

/** Taille de la cabane de base à la rotation 0 (2 × 2 à tous les niveaux). */
type TailleCabane = { largeur: number; profondeur: number };
const CABANE_BASE: TailleCabane = CABANE_PAR_NIVEAU[0]!;

/**
 * Où va la case `c` de la maison quand la cabane passe de la pose `depuis` à la pose `vers` :
 * autant de quarts de tour horaires (vus de dessus) que d'écart de rotation, autour du centre de
 * la cabane (comme sa porte, `porteCabane`), puis le décalage de son coin. Un quart de tour envoie
 * la case (a, b), relative au coin d'une cabane l × p, sur (p − 1 − b, a) ; l et p s'échangent.
 */
export function caseTournee(
  c: CaseFerme,
  depuis: Pose,
  vers: Pose,
  cabane: TailleCabane = CABANE_BASE,
): CaseFerme {
  const tours = (((vers.rotation - depuis.rotation) % 4) + 4) % 4;
  let p = depuis.rotation % 2 === 0 ? cabane.profondeur : cabane.largeur;
  let l = depuis.rotation % 2 === 0 ? cabane.largeur : cabane.profondeur;
  let a = c.i - depuis.i;
  let b = c.j - depuis.j;
  for (let k = 0; k < tours; k++) {
    [a, b] = [p - 1 - b, a];
    [l, p] = [p, l];
  }
  return { i: vers.i + a, j: vers.j + b };
}

/**
 * La même maison quand la cabane passe de la pose `depuis` à la pose `vers` (déplacée et tournée
 * d'un bloc) : chaque module garde son id, sa sorte et son étage, et son coin (aux plus petits i,
 * j) est recalculé depuis ses cases tournées (`caseTournee`). Quatre quarts de tour redonnent
 * exactement la maison de départ.
 */
export function maisonTournee(
  ferme: Ferme,
  depuis: Pose,
  vers: Pose,
  cabane: TailleCabane = CABANE_BASE,
): Ferme {
  if (!ferme.maison) return ferme;
  if (depuis.rotation === vers.rotation) {
    return maisonDecalee(ferme, vers.i - depuis.i, vers.j - depuis.j);
  }
  return {
    ...ferme,
    maison: {
      ...ferme.maison,
      modules: ferme.maison.modules.map((m) => {
        const cases = casesModule(m).map((c) => caseTournee(c, depuis, vers, cabane));
        return {
          ...m,
          i: Math.min(...cases.map((c) => c.i)),
          j: Math.min(...cases.map((c) => c.j)),
        };
      }),
    },
  };
}

/**
 * Évolutions de terrain (CABANE_NIVEAUX) déjà achetées, dans l'ordre, jusqu'au premier trou
 * (comme `niveauCabane` − 1). C'est le nombre de modules offerts d'une ferme sans `maison`.
 */
export function evolutionsTerrain(ferme: Ferme): number {
  let n = 0;
  for (const id of CABANE_NIVEAUX) {
    if (!ferme.achats.includes(id)) break;
    n += 1;
  }
  return n;
}

/**
 * Modules offerts qui restent à poser : `maison.offerts` (absent = 0) ; sans `maison` (ancien
 * joueur, pas encore passé), un par évolution de terrain déjà achetée.
 */
export function modulesOfferts(ferme: Ferme): number {
  if (!ferme.maison) return evolutionsTerrain(ferme);
  const n = ferme.maison.offerts;
  return n !== undefined && Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * La ferme avec son champ `maison`, figé : sans `maison`, une maison vide avec les modules offerts
 * (`modulesOfferts`). Appelé à la visite (l'annonce de Piquou) et avant d'agrandir le terrain
 * (un nouvel agrandissement ne donne pas de module offert).
 */
export function figerMaison(ferme: Ferme): Ferme {
  if (ferme.maison) return ferme;
  const offerts = evolutionsTerrain(ferme);
  return { ...ferme, maison: offerts > 0 ? { modules: [], offerts } : { modules: [] } };
}
