import { traduire } from '@foliii/langues';

/**
 * Les jeux de la collection Foliii (décision de Fabio, 25 décembre 2026) : on entre dans son
 * compte, puis on choisit son jeu. Chaque jeu a sa page et ne charge que ses propres fichiers.
 * Un nouveau jeu = une ligne de plus dans `JEUX` (et ses images dans ui/portail/Portail.tsx).
 */
export type JeuId = 'farm' | 'metal' | 'pop' | 'guard';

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
  { id: 'metal', nom: 'Popcorn Metal', adresse: '/metal/', ouvert: true },
  { id: 'pop', nom: 'Popcorn Pop', adresse: '/pop/', ouvert: true },
  { id: 'guard', nom: 'Popcorn Guard', adresse: '/guard/', ouvert: true },
];

/** Places « Bientôt » montrées sous les jeux, pour les prochains. */
export const PLACES_LIBRES = 1;

/** Adresse de la page des jeux (connexion et choix). */
export const ADRESSE_PORTAIL = '/';

export const TEXTES_PORTAIL = traduire({
  /** Nom de la collection (trois i). */
  titre: 'Foliii',
  jouer: 'Jouer',
  bientot: 'Bientôt',
  /** À la place de « Jouer », sans réseau, pour un jeu pas encore gardé sur l'appareil. */
  internet: 'Avec Internet',
  /** Note en bas du menu : les jeux sont-ils tous gardés sur l'appareil ? */
  horsLigne: {
    pret: 'Prêt hors ligne',
    encours: 'Synchro hors ligne…',
    absent: 'Pas prêt hors ligne',
  },
  /** La fenêtre du compte : le même menu, rangé pareil, que dans chaque jeu. */
  menu: 'Menu',
  /** Nom accessible du choix de la langue, dans la même fenêtre. */
  langue: 'Langue',
  /** Nom accessible d'une place libre. */
  placeLibre: 'Prochain jeu : bientôt',
  /** Nom accessible du bouton du menu (roue dentée), en haut à droite. */
  compte: 'Compte de {pseudo}',
  /*
   * Navigation (décision de Fabio, 25 décembre 2026) : une seule sortie dans chaque jeu, et la
   * déconnexion seulement sur la page des jeux. Exceptions voulues aux boutons d'un seul mot :
   * « Sortir » laissait croire qu'on revenait au choix du jeu.
   */
  deconnecter: 'Se déconnecter',
  retour: 'Changer de jeu',
});
