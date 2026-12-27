/**
 * Champions Foliii (décision de Fabio, 25 décembre 2026) : un seul classement entre amis pour
 * tous les jeux, ouvert depuis la page des jeux : un onglet pour tous les jeux, puis un par jeu.
 */
import { traduire } from '@foliii/langues';
import type { JeuId } from './jeux';

/**
 * Un niveau de Metal compte une fois, au tarif de la plus dure difficulté où il a été fini (« The
 * harder they chose the more points », Fabio, 25 décembre 2026). Le moyen vaut ce que valait un
 * niveau avant ce choix : personne n'a perdu de points.
 */
export const POINTS_METAL = { facile: 20, moyen: 30, difficile: 45 } as const;

/**
 * Points d'un niveau gagné dans chaque jeu. Réglés pour qu'une dizaine d'heures pèsent à peu près
 * autant à la ferme (niveau 10 vers 9 h, simulateur) que dans Popcorn Pop (100 à 150 niveaux,
 * estimation à vérifier). Popcorn Guard va au même rythme que Pop (deux à trois minutes par niveau,
 * à vérifier aussi), Popcorn Tricycle et Popcorn Machine comme eux. Un niveau de Popcorn Steam dure
 * trois minutes, le plus long des jeux sans fin : un point de plus ; un duel de Popcorn Cannon aussi. Popcorn Metal a peu de niveaux,
 * plus longs à gagner.
 */
export const POINTS_CHAMPIONS: Readonly<Record<JeuId, number>> = {
  farm: 20,
  metal: POINTS_METAL.moyen,
  pop: 2,
  guard: 2,
  tricycle: 2,
  machine: 2,
  steam: 3,
  cannon: 3,
};

export const TEXTES_CHAMPIONS = traduire({
  titre: 'Champions',
  fermer: 'Fermer',
  moi: 'Toi',
  chargement: 'Le classement arrive…',
  seul: 'Ajoute des copains avec le bouton Amis pour te mesurer à eux !',
  erreur: 'Le classement n’arrive pas jusqu’ici.',
  reessayer: 'Réessayer',
  /** L'onglet de tous les jeux ensemble, et la phrase au-dessus de sa liste. */
  tous: 'Tous',
  regleTous: 'Les points de tous les jeux',
  /** Au-dessus de la liste d'un jeu : ce qu'il rapporte. */
  regle: '1 niveau gagné = {n} points',
  /** Popcorn Metal : la valeur dépend de la difficulté choisie. */
  regleMetal: '1 niveau gagné = {min} à {max} points, selon la difficulté',
  /** Après le nombre d'une ligne, lu au lecteur d'écran seulement. */
  points: 'points',
  /** Personne n'a encore de points dans ce jeu. */
  personne: 'Personne n’a encore gagné de niveau ici. À toi de jouer !',
});
