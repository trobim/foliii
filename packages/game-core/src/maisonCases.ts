import { CABANE_NIVEAUX, modeleModule, type SorteModule } from '@foliii/content';
import type { CaseFerme, Ferme, ModuleMaison } from './types';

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
