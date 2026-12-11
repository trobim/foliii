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

export function poseSaut(u: number): PoseSaut {
  if (!(u >= 0) || u >= FIN_SAUT) return { hauteur: 0, vertical: 1 };
  if (u < ELAN) {
    // Élan : il se tasse.
    return { hauteur: 0, vertical: 1 - 0.16 * Math.sin((u / ELAN) * Math.PI * 0.5) };
  }
  if (u < ATTERRISSAGE) {
    const p = (u - ELAN) / (ATTERRISSAGE - ELAN);
    // En l'air : étiré quand il va vite (départ et arrivée), rond au sommet.
    const vitesse = Math.abs(Math.cos(p * Math.PI));
    const sortie = Math.min(1, p * 6); // sort doucement du tassement
    return {
      hauteur: Math.sin(p * Math.PI),
      vertical: 0.84 + 0.16 * sortie + 0.16 * vitesse * sortie,
    };
  }
  // Atterrissage : écrasé, puis petit rebond amorti.
  const q = (u - ATTERRISSAGE) / (FIN_SAUT - ATTERRISSAGE);
  const etire = 0.16 * Math.max(0, 1 - q * 5); // l'étirement de la chute se relâche
  return { hauteur: 0, vertical: 1 + etire - 0.2 * Math.sin(q * Math.PI * 1.5) * (1 - q) };
}

/** Échelle (x, y, z) qui garde le volume pour un étirement vertical donné. */
export function echelleVolume(vertical: number): [number, number, number] {
  const h = 1 / Math.sqrt(Math.max(vertical, 0.05));
  return [h, vertical, h];
}
