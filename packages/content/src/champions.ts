/**
 * Champions Foliii (décision de Fabio, 25 décembre 2026) : un seul classement entre amis pour
 * tous les jeux, ouvert depuis la page des jeux et montré comme une course.
 */
import { traduire } from '@foliii/langues';
import type { JeuId } from './jeux';

/**
 * Points d'un niveau gagné dans chaque jeu. Réglés pour qu'une dizaine d'heures pèsent à peu près
 * autant à la ferme (niveau 10 vers 9 h, simulateur) que dans Popcorn Pop (100 à 150 niveaux,
 * estimation à vérifier). Popcorn Guard va au même rythme que Pop (deux à trois minutes par niveau,
 * à vérifier aussi). Popcorn Metal a peu de niveaux, plus longs à gagner.
 */
export const POINTS_CHAMPIONS: Readonly<Record<JeuId, number>> = {
  farm: 20,
  metal: 30,
  pop: 2,
  guard: 2,
};

export const TEXTES_CHAMPIONS = traduire({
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
});
