/**
 * Champions Foliii (décision de Fabio, 25 décembre 2026) : un seul classement entre amis pour
 * tous les jeux, ouvert depuis la page des jeux et montré comme une course.
 */
import { JEUX, type Jeu, type JeuId } from './jeux';

/**
 * Les jeux qui comptent dans la course. Popcorn Guard n'y est pas encore : sa progression reste sur
 * l'appareil, le serveur ne la connaît pas.
 */
export type JeuChampion = Exclude<JeuId, 'guard'>;

/**
 * Points d'un niveau gagné dans chaque jeu. Réglés pour qu'une dizaine d'heures pèsent à peu près
 * autant à la ferme (niveau 10 vers 9 h, simulateur) que dans Popcorn Pop (100 à 150 niveaux,
 * estimation à vérifier). Popcorn Metal a peu de niveaux, plus longs à gagner.
 */
export const POINTS_CHAMPIONS: Readonly<Record<JeuChampion, number>> = {
  farm: 20,
  metal: 30,
  pop: 2,
};

/** Dans l'ordre de la page des jeux. */
export const JEUX_CHAMPIONS = JEUX.filter(
  (j): j is Jeu & { id: JeuChampion } => j.id in POINTS_CHAMPIONS,
);

export const TEXTES_CHAMPIONS = {
  titre: 'Champions',
  fermer: 'Fermer',
  moi: 'Toi',
  chargement: 'Les coureurs se préparent…',
  seul: 'Ajoute des copains dans Popcorn Farm pour lancer la course !',
  erreur: 'La course n’arrive pas jusqu’ici.',
  reessayer: 'Réessayer',
  regle: 'Un niveau gagné rapporte :',
  points: '{n} points',
  /** Détail lu au lecteur d'écran, un par jeu. */
  detail: '{jeu} : {n} points',
} as const;
