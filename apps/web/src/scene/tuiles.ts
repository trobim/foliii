/**
 * Jeu de tuiles du sol (choix de Fabio du 12 décembre 2026 : « mosaïque plate ») : le sol de
 * l'île est une mosaïque de carrés tout plats, une tuile par case, collés sans joint, sans
 * biseau et sans ombre cuite. Chaque genre de tuile a deux teintes très proches posées en damier,
 * pour sentir la grille sans voir de trait.
 *
 * Le jeu est réutilisable : une culture, la neige ou la roche du volcan, c'est seulement un genre
 * de plus ici et ses deux teintes dans `palette.sol.tuiles`. Les plantes, cailloux et autres
 * reliefs sont des objets posés par-dessus, jamais dans la tuile.
 */
import type { Palette } from './palettes';
import { BANDE_VILLAGE, type Ile } from './plan';
import { aventureDe, dans, type PlanAventure } from './aventurePlan';

/** Les genres de tuiles, du monde de départ (prairie, ferme) aux mondes à venir. */
export const GENRES_TUILE = [
  'herbe',
  'chemin',
  'terre',
  'sable',
  'eau',
  'paille',
  'plancher',
  'neige',
  'glace',
  'roche',
  'mousse',
  'friche',
  'dalle',
  'piste',
] as const;
export type GenreTuile = (typeof GENRES_TUILE)[number];

/** Deux teintes par genre : [case paire, case impaire] du damier. */
export type TeintesTuiles = Readonly<Record<GenreTuile, readonly [string, string]>>;

/**
 * Genre de la case (colonne i, rangée j) d'une île de ferme de côté `taille` : les deux rangées
 * de la bande du village et les pavés du chemin intérieur (`chemin`, en tuiles : `tuilesDuChemin`
 * de placementScene.ts, calculé par game-core depuis la porte de la cabane) sont en chemin, le
 * reste en herbe.
 */
export function genreDeCase(
  plan: { taille: number; chemin: ReadonlyArray<readonly [number, number]> },
  i: number,
  j: number,
) {
  const { taille, chemin } = plan;
  const bande =
    (i >= taille && i < taille + BANDE_VILLAGE) || (j >= taille && j < taille + BANDE_VILLAGE);
  if (bande || chemin.some(([ci, cj]) => ci === i && cj === j)) return 'chemin' as const;
  return 'herbe' as const;
}

/**
 * Genre de la tuile de centre (x, z) sur l'île carrée (19 décembre 2026) : la route des
 * villageois (l'anneau entre `ile.interieur` et `ile.route`) et les pavés du chemin intérieur
 * (`chemin`, clés « i,j » du repère des poses : la case (i, j) est centrée en x = i − 3,5) sont en
 * chemin ; au fond, les dalles de la place des cristaux et le sable de la piste de la course
 * (aventurePlan.ts) ; le reste en herbe.
 */
export function genreSurIle(
  ile: Ile,
  chemin: ReadonlySet<string>,
  x: number,
  z: number,
  aventure: PlanAventure = aventureDe(ile),
): GenreTuile {
  if (dans(ile.route, x, z) && !dans(ile.interieur, x, z)) return 'chemin';
  if (dans(aventure.place, x, z)) return 'dalle';
  if (dans(aventure.piste, x, z)) return 'piste';
  return chemin.has(`${Math.floor(x + 4)},${Math.floor(z + 4)}`) ? 'chemin' : 'herbe';
}

/**
 * Teinte (0 ou 1) d'une case au point (x, z) de son centre : un damier calé sur le repère du
 * monde, pour qu'une tuile garde sa teinte quand l'île grandit.
 */
export function teinteDamier(x: number, z: number): 0 | 1 {
  const i = Math.round(x - 0.5);
  const j = Math.round(z - 0.5);
  return ((((i + j) % 2) + 2) % 2) as 0 | 1;
}

/** Couleur d'une tuile du genre donné, posée au point (x, z) (centre de sa case). */
export function couleurTuile(palette: Palette, genre: GenreTuile, x: number, z: number): string {
  return palette.sol.tuiles[genre][teinteDamier(x, z)];
}
