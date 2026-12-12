/**
 * Monde plus grand (décision de Fabio, 12 décembre 2026, plan « Un monde plus grand ») : une seule
 * île qui grandit. La ferme (la cabane, son enclos et la bande du village) reste au centre ; on y
 * colle des zones de terrain, de n'importe quel côté, sans couture ni pont.
 *
 * Repère des zones : une grille grossière dont chaque case est une zone entière. La ferme est la
 * case (0, 0) ; `colonne` suit l'axe x de la scène (vers la droite de l'écran au départ), `rangee`
 * l'axe z (vers la caméra). Une zone neuve doit toucher par un côté (pas seulement par un coin) une
 * zone déjà là, sans en recouvrir aucune, à `portee` cases de zone au plus du centre.
 *
 * La taille d'une case de zone à l'écran est l'affaire de la scène (la ferme grandit avec la
 * cabane, 8 → 14 cases, et ses voisines s'écartent d'autant) : les règles ne voient que la grille.
 */
import type { AchatId } from './marche';

/** Une case de la grille des zones (la ferme est en (0, 0)). */
export interface CaseZone {
  colonne: number;
  rangee: number;
}

/** La grille des zones. */
export const ZONES = {
  /** Nombre de cases de zone de chaque côté de la ferme : de −portee à +portee (5 × 5). */
  portee: 2,
  /**
   * Côté d'une zone neuve, en cases de la grille de la ferme (une case = une unité de la scène).
   * Le long de la ferme, une zone prend toute la longueur du côté qu'elle touche.
   */
  cote: 6,
} as const;

/** Les zones qui s'achètent (ACHATS dont `ou` vaut 'zone'). */
export type ZoneId = Extract<AchatId, 'enclos'>;

/** Ce que la scène et l'interface savent d'une zone achetable. */
export interface ZoneAchetable {
  /** Id de l'achat (ACHATS) : la zone existe dès qu'il est fait. */
  id: ZoneId;
  /** Pastille de la vue de loin et de la brume. */
  emoji: string;
  /**
   * Case de zone proposée en premier dans la brume (et prise si le joueur ne choisit pas) :
   * à gauche de la ferme, côté opposé au village.
   */
  caseDepart: CaseZone;
}

/** Les zones achetables, dans l'ordre où la brume les propose. */
export const ZONES_ACHETABLES: readonly ZoneAchetable[] = [
  { id: 'enclos', emoji: '🐹', caseDepart: { colonne: -1, rangee: 0 } },
];

/** Le pré des copains (2e enclos) : nombre de cochons d'Inde qui peuvent y vivre. */
export const ENCLOS_COPAINS = { places: 2 } as const;
