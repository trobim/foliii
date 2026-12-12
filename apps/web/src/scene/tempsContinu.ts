/**
 * Temps d'animation qui ne recule jamais. L'horloge de React Three Fiber (`clock.elapsedTime`)
 * repart de 0 chaque fois que la boucle d'images change (carnet ou mini-défi ouvert : la 3D se
 * met en pause, puis repart). Un début d'animation retenu avec cette horloge se retrouverait
 * alors dans le futur : un bébé tout juste né restait à la taille 0 (invisible) pendant de
 * longues minutes. Chaque animation qui retient un début compte donc son propre temps, image
 * par image. Fonction pure, testée.
 */

/** Plus long pas de temps compté pour une image (une longue pause ne fait pas sauter l'animation). */
export const PAS_MAX = 0.25;

/** Temps suivant : `temps` plus la durée de l'image (jamais négative, au plus PAS_MAX). */
export function avancerTemps(temps: number, delta: number): number {
  return delta > 0 ? temps + Math.min(delta, PAS_MAX) : temps;
}
