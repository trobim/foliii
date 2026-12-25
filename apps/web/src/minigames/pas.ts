/** Outils communs aux règles des jeux des mondes (pures : le temps est passé en paramètre). */
import type { Progression } from '@foliii/content';

/** Pas de temps le plus long d'un calcul (un onglet qui dort ne fait pas perdre). */
const PAS_MAX = 0.05;

/** Découpe `dt` en petits pas : le jeu donne le même résultat à 30 ou 120 images par seconde. */
export function enPas<E>(
  etat: E,
  dt: number,
  avancer: (e: E, dt: number) => E,
  pasMax = PAS_MAX,
): E {
  let e = etat;
  let reste = Math.min(Math.max(0, dt), 0.25);
  while (reste > 1e-6) {
    const pas = Math.min(pasMax, reste);
    e = avancer(e, pas);
    reste -= pas;
  }
  return e;
}

/** Valeur d'une progression au niveau `niveau` (nombre de sauvages déjà adoptés), sur `max`. */
export function auNiveau([debut, fin]: Progression, niveau: number, max: number): number {
  const p = Math.max(0, Math.min(1, niveau / max));
  return debut + (fin - debut) * p;
}
