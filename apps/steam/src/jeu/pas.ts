/** Un pas du jeu, en secondes. */
export const PAS = 1 / 60;

/** Au plus quatre pas par image : après un à-coup, le jeu ralentit au lieu de sauter. */
const PAS_MAX = 4;

/**
 * Combien de pas du jeu dans cette image, et le temps gardé pour la suivante : le jeu va à la même
 * vitesse sur tous les écrans, de 50 à 165 images par seconde. Un pas presque dû compte, pour qu'un
 * écran à 60 n'alterne pas entre zéro et deux.
 */
export function compterPas(reste: number, ecoule: number): { n: number; reste: number } {
  const du = Math.min(PAS * PAS_MAX, reste + ecoule);
  const n = Math.max(0, Math.min(PAS_MAX, Math.floor(du / PAS + 0.1)));
  return { n, reste: du - n * PAS };
}
