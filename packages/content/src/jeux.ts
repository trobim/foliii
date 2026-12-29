import { traduire } from '@foliii/langues';

/**
 * Les jeux de la collection Foliii (décision de Fabio, 25 décembre 2026) : on entre dans son
 * compte, puis on choisit son jeu. Chaque jeu a sa page et ne charge que ses propres fichiers.
 * Un nouveau jeu = une ligne de plus dans `JEUX` (et ses images dans ui/portail/Portail.tsx).
 */
export type JeuId =
  'farm' | 'metal' | 'pop' | 'guard' | 'tricycle' | 'machine' | 'steam' | 'cannon';

export interface Jeu {
  id: JeuId;
  nom: string;
  /** Adresse de sa page. */
  adresse: string;
  /** Faux : pas encore jouable, sa scène porte « Bientôt » au lieu de « Jouer ». */
  ouvert: boolean;
  /**
   * Il y a du neuf dedans : sa carte porte « Nouveau ! » jusqu'à ce que le joueur y entre, et le
   * jeu montre une fois sa fenêtre « Du nouveau ! ». Règle de Fabio (26 décembre 2026) : changer ce
   * mot à chaque mise à jour, ce qui remontre les deux à tous ; l'enlever les éteint.
   */
  nouveau?: string;
}

export const JEUX: readonly Jeu[] = [
  { id: 'farm', nom: 'Popcorn Farm', adresse: '/farm/', ouvert: true, nouveau: 'ameliorations' },
  {
    id: 'metal',
    nom: 'Popcorn Metal',
    adresse: '/metal/',
    ouvert: true,
    nouveau: 'detours',
  },
  { id: 'pop', nom: 'Popcorn Pop', adresse: '/pop/', ouvert: true, nouveau: 'defis' },
  {
    id: 'guard',
    nom: 'Popcorn Guard',
    adresse: '/guard/',
    ouvert: true,
    nouveau: 'defis',
  },
  {
    id: 'tricycle',
    nom: 'Popcorn Tricycle',
    adresse: '/tricycle/',
    ouvert: true,
    nouveau: 'defis',
  },
  {
    id: 'machine',
    nom: 'Popcorn Machine',
    adresse: '/machine/',
    ouvert: true,
    nouveau: 'casse-tete',
  },
  {
    id: 'steam',
    nom: 'Popcorn Steam',
    adresse: '/steam/',
    ouvert: true,
    nouveau: 'defis',
  },
  {
    id: 'cannon',
    nom: 'Popcorn Cannon',
    adresse: '/cannon/',
    ouvert: true,
    nouveau: 'roues-et-falaises',
  },
];

/**
 * La nouveauté en une phrase, pour la notification qui part toute seule quand `nouveau` change (dix
 * minutes au plus après la mise en ligne). Sans phrase : « Viens voir ! ». À changer avec `nouveau`.
 */
export const NOUVEAUTES_EN_BREF: Readonly<Partial<Record<JeuId, string>>> = traduire({
  farm: 'Améliore ton garde-manger, ton abreuvoir et ta mangeoire !',
  metal: '5 niveaux de plus dans les mondes 1 et 2, 5 boss !',
  guard: 'Envoie tes attaquants chez un ami !',
  tricycle: 'Fais la course contre tes amis !',
  pop: 'Défie tes amis sur le même plateau !',
  machine: 'Invente un casse-tête pour un ami !',
  steam: 'Tiens plus longtemps que tes amis !',
  cannon: 'Des châteaux sur roues, et d’autres accrochés à une falaise !',
});

/** Le mot de la dernière nouveauté d'un jeu, pour sa fenêtre « Du nouveau ! ». */
export const nouveauDe = (id: JeuId): string | undefined => JEUX.find((j) => j.id === id)?.nouveau;

/** Ce que la fenêtre « Du nouveau ! » dit pareil dans tous les jeux. */
export const TEXTES_NOUVEAUTES = traduire({ titre: 'Du nouveau !', essayer: 'Essayer' });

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
  /** À la place de « Jouer », quand l'admin a fermé le jeu un moment. */
  travaux: 'En travaux',
  /** Titre de la nouvelle de l'admin, au-dessus des jeux. */
  annonce: 'Nouvelles',
  /** L'admin a mis le compte en pause : une carte par-dessus les jeux. */
  pause: {
    titre: 'Petite pause',
    texte: 'Ton compte fait une pause. Tout est bien gardé !',
    aide: 'Pour rejouer, parle à l’adulte qui t’a invité.',
  },
  /** Bandeau d'une carte dont le jeu a du neuf. */
  nouveau: 'Nouveau !',
  /** Lu au lecteur d'écran pour la pastille ronde d'une carte. */
  niveau: 'niveau {n}',
  /** Nom accessible d'un cochon d'Inde de la prairie : le toucher le fait sauter. */
  caresser: 'Caresser {nom}',
  /** La fenêtre du compte : le même menu, rangé pareil, que dans chaque jeu. */
  menu: 'Menu',
  /** Nom accessible du choix de la langue, dans la même fenêtre. */
  langue: 'Langue',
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
