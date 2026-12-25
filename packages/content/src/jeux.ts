/**
 * Les jeux de la collection Foliii (décision de Fabio, 25 décembre 2026) : on entre dans son
 * compte, puis on choisit son jeu. Chaque jeu a sa page et ne charge que ses propres fichiers.
 * Un nouveau jeu = une ligne de plus dans `JEUX` (et ses images dans ui/portail/Portail.tsx).
 */
export type JeuId = 'farm' | 'metal';

export interface Jeu {
  id: JeuId;
  nom: string;
  /** Adresse de sa page. */
  adresse: string;
  /** Faux : pas encore jouable, sa scène porte « Bientôt » au lieu de « Jouer ». */
  ouvert: boolean;
}

export const JEUX: readonly Jeu[] = [
  { id: 'farm', nom: 'Popcorn Farm', adresse: '/farm/', ouvert: true },
  { id: 'metal', nom: 'Popcorn Metal', adresse: '/metal/', ouvert: false },
];

/** Places « Bientôt » montrées sous les jeux, pour les prochains. */
export const PLACES_LIBRES = 2;

/** Adresse de la page des jeux (connexion et choix). */
export const ADRESSE_PORTAIL = '/';

export const TEXTES_PORTAIL = {
  /** Nom de la collection (trois i). */
  titre: 'Foliii',
  choisir: 'Choisis ton jeu',
  jouer: 'Jouer',
  bientot: 'Bientôt',
  /** Nom accessible d'une place libre. */
  placeLibre: 'Prochain jeu : bientôt',
  /** Bouton rond du compte, en haut à droite, et son petit panneau. */
  compte: 'Compte',
  connecte: 'Connecté : {pseudo}',
  /** Bouton des Réglages d'un jeu qui ramène au choix du jeu. */
  retour: 'Jeux',
} as const;
