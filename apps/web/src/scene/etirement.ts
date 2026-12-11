/**
 * Squash & stretch du cochon d'Inde (animation « dessin animé ») : il s'écrase un peu avant de
 * sauter, s'étire en l'air, s'écrase à l'atterrissage puis rebondit. Le volume reste le même
 * (quand il s'aplatit, il s'élargit). `u` = temps du saut divisé par sa durée (0 → 1 en l'air,
 * jusqu'à FIN_SAUT pour l'atterrissage) ; au-delà, il est posé.
 */
export const FIN_SAUT = 1.35;
const ELAN = 0.14;
const ATTERRISSAGE = 1.0;

export interface PoseSaut {
  /** Hauteur au-dessus du sol (unités de la scène), pour une hauteur de saut de 1. */
  hauteur: number;
  /** Étirement vertical (1 = normal) ; l'horizontal vaut 1/√(vertical). */
  vertical: number;
}

/** `sortie` est réutilisé (aucune allocation par image) et renvoyé. */
export function poseSaut(u: number, sortie: PoseSaut = { hauteur: 0, vertical: 1 }): PoseSaut {
  sortie.hauteur = 0;
  sortie.vertical = 1;
  if (!(u >= 0) || u >= FIN_SAUT) return sortie;
  if (u < ELAN) {
    // Élan : il se tasse.
    sortie.vertical = 1 - 0.16 * Math.sin((u / ELAN) * Math.PI * 0.5);
  } else if (u < ATTERRISSAGE) {
    // En l'air : étiré quand il va vite (départ et arrivée), rond au sommet.
    const p = (u - ELAN) / (ATTERRISSAGE - ELAN);
    const vitesse = Math.abs(Math.cos(p * Math.PI));
    const sortieElan = Math.min(1, p * 6); // sort doucement du tassement
    sortie.hauteur = Math.sin(p * Math.PI);
    sortie.vertical = 0.84 + 0.16 * sortieElan + 0.16 * vitesse * sortieElan;
  } else {
    // Atterrissage : écrasé, puis petit rebond amorti ; l'étirement de la chute se relâche.
    const q = (u - ATTERRISSAGE) / (FIN_SAUT - ATTERRISSAGE);
    const etire = 0.16 * Math.max(0, 1 - q * 5);
    sortie.vertical = 1 + etire - 0.2 * Math.sin(q * Math.PI * 1.5) * (1 - q);
  }
  return sortie;
}

/** Échelle horizontale (x et z) qui garde le volume pour un étirement vertical donné. */
export function echelleVolume(vertical: number): number {
  return 1 / Math.sqrt(Math.max(vertical, 0.05));
}
