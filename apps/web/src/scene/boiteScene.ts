/**
 * Drapeau de la boîte aux lettres (J5) : module pur (sans Three.js), testé seul.
 *
 * Le drapeau tourne autour d'un axe perpendiculaire au côté de la boîte : couché le long de la
 * boîte (vers la porte) quand rien n'attend, dressé à la verticale quand une lettre est arrivée.
 * Il rejoint sa place avec un ressort doux (un petit dépassement, puis il se pose).
 */

/**
 * Angle du drapeau baissé (radians) : couché vers l'avant de la boîte (la porte), pour ne pas
 * dépasser du bord gauche de la ferme sur téléphone.
 */
export const ANGLE_BAISSE = -Math.PI / 2;
/** Angle du drapeau levé : à la verticale. */
export const ANGLE_LEVE = 0;

/** Raideur et amortissement du ressort : un seul petit rebond, posé en moins d'une seconde. */
export const RESSORT_DRAPEAU = { raideur: 90, amortissement: 9 } as const;

/** Pas de temps maximal d'une étape (s) : un onglet revenu au premier plan ne fait pas exploser le ressort. */
const PAS_MAX = 1 / 30;

export interface EtatDrapeau {
  /** Angle actuel (radians). */
  angle: number;
  /** Vitesse de rotation (radians par seconde). */
  vitesse: number;
}

/** Angle visé selon qu'une lettre attend (`drapeau`) ou non. */
export function angleDrapeau(drapeau: boolean): number {
  return drapeau ? ANGLE_LEVE : ANGLE_BAISSE;
}

/**
 * Fait avancer le ressort du drapeau de `dt` secondes vers `cible` (modifie `etat`, sans
 * allocation). Mouvement réduit : le drapeau saute directement à sa place, immobile.
 */
export function avancerDrapeau(
  etat: EtatDrapeau,
  cible: number,
  dt: number,
  mouvementReduit: boolean,
): EtatDrapeau {
  if (mouvementReduit || !Number.isFinite(dt)) {
    etat.angle = cible;
    etat.vitesse = 0;
    return etat;
  }
  let reste = Math.max(0, dt);
  while (reste > 1e-9) {
    const pas = Math.min(reste, PAS_MAX);
    const force =
      -RESSORT_DRAPEAU.raideur * (etat.angle - cible) -
      RESSORT_DRAPEAU.amortissement * etat.vitesse;
    etat.vitesse += force * pas;
    etat.angle += etat.vitesse * pas;
    reste -= pas;
  }
  // Posé : on s'arrête net (plus de calcul ni de micro-tremblement).
  if (Math.abs(etat.angle - cible) < 1e-3 && Math.abs(etat.vitesse) < 1e-2) {
    etat.angle = cible;
    etat.vitesse = 0;
  }
  return etat;
}
