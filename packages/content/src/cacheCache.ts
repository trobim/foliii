/* ============================================================================
 * Mini-jeu : cache-cache avec Chocolat (direction A, « dans ta ferme »), idée du fils de Fabio.
 * Règle pour un enfant : « Chocolat file se cacher dans ta ferme. Touche les cachettes pour la
 * trouver avant la fin du temps. Coincé ? Une carotte te donne un indice. »
 * Raté ? Chocolat sort toute seule en rigolant : rien n'est perdu, on rejoue.
 *
 * Tous les chiffres et tous les textes du cache-cache vivent ici (game-core, le mini-jeu et
 * l'interface les lisent, jamais ailleurs). Équilibrage : `node tools/simulateur/marche.ts`
 * (voir docs/game-design.md, section 10.3).
 *
 * Ce fichier n'importe que des types (pas de valeur) : index.ts le réexporte.
 * ========================================================================== */
import { traduire } from '@foliii/langues';
import type { ObjetId } from './placement';

export const CACHE_CACHE = {
  /** Niveau du joueur qui débloque le bouton « Jouer » dans le menu de Chocolat (~10 min de jeu). */
  niveauDeblocage: 2,
  /**
   * Démo de départ : Chocolat court se cacher sous les yeux du joueur, éclairée (contrat du
   * tutoriel, 19/12 : 5 s au lieu de 3 s, compte à rebours compris).
   */
  dureeDemoMs: 5000,
  /** Compte à rebours « 3, 2, 1 » pendant les dernières ms de la démo (une seconde par chiffre). */
  compteAReboursMs: 3000,
  /**
   * Première partie seulement : après ce temps de recherche sans trouver, la première carotte
   * clignote et le bandeau dit `bandeaux.carotteGuidee`.
   */
  delaiCarotteGuideeMs: 15_000,
  /** Première partie seulement : au début de la recherche, le doigt montre une cachette. */
  doigtPremierePartieMs: 2000,
  /** Temps pour la trouver. */
  dureeRechercheMs: 40_000,
  /** Carottes (indices à la demande) au début de chaque partie. */
  indices: 3,
  /** Une carotte : la bonne cachette tremble fort et laisse voir un bout de Chocolat. */
  dureeIndiceCarotteMs: 2000,
  /**
   * Indices automatiques (la bonne cachette frémit et un « couic » apparaît), en ms depuis le
   * début de la recherche. Rien pendant les 12 premières secondes, puis de plus en plus
   * souvent : écarts de 8, 7, 5, 4 et 3 s. Le dernier tombe 1 s avant la fin.
   */
  indicesAutoMs: [12_000, 20_000, 27_000, 32_000, 36_000, 39_000],
  /** Durée d'un frémissement automatique (et du « couic » affiché). */
  dureeIndiceAutoMs: 1000,
  /**
   * Nombre de cachettes de la partie, tiré avec la graine entre `min` et `max`. Toutes les
   * vraies cachettes posées à la ferme (OBJETS_CACHETTES) jouent ; on complète avec des bottes
   * de paille temporaires sur des cases libres. Plus de vraies cachettes que `max` : la graine
   * en choisit `max`.
   */
  cachettes: { min: 6, max: 8 },
  /**
   * Pièces pour une partie gagnée, dans la limite de `partiesRecompenseesParJour`.
   * 15 = un cochon d'Inde commun confié pour une commande remplie (10 + 50 %).
   */
  pieces: 15,
  /**
   * Pas d'XP : le cache-cache est un jeu pour le plaisir et un petit bonus de pièces ; la
   * courbe des niveaux reste celle du marché (et les plafonds du classement ne bougent pas).
   */
  xp: 0,
  /**
   * Parties gagnées qui rapportent des pièces chaque jour (45 pièces au plus par jour). Au-delà,
   * on joue autant qu'on veut, pour le plaisir.
   */
  partiesRecompenseesParJour: 3,
  /** Fuseau qui définit « aujourd'hui » (le même que les copains : minuit à Zurich). */
  fuseau: 'Europe/Zurich',
} as const;

/**
 * Objets de la ferme où Chocolat peut se cacher (crédibles pour un cochon d'Inde : on peut
 * entrer dedans, dessous ou derrière). Jamais le nid (une sieste s'y prépare), Piquou, la boîte
 * aux lettres, ni les coins repas (foin, gamelle, biberon, mangeoire, abreuvoir).
 */
export const OBJETS_CACHETTES = [
  'cabane',
  'cachetteMaison',
  'cachetteFoin',
  'tunnel',
  'aireJeu',
  'solDoux',
  'jouets',
] as const satisfies readonly ObjetId[];

/** Consigne visuelle de la botte de paille temporaire (formes en code, style « jouet en feutrine »). */
export const VISUEL_BOTTE_CACHE_CACHE =
  'Botte de paille ronde et dodue (1 case), feutre jaune paille à brins cousus, ficelle corail en croix.';

/**
 * Textes du cache-cache. Public 10-13 ans : courts, un peu d'humour, jamais de punition.
 * Bandeaux : 30 caractères au plus (un bandeau en haut d'un téléphone) ; messages : 60 au plus.
 * Boutons : un seul mot (règle de Fabio). Sans émoji système : les carottes et le « couic »
 * sont dessinés.
 */
export const TEXTES_CACHE_CACHE = traduire({
  boutons: {
    /** Menu en cercle de Chocolat, à partir du niveau de déblocage. */
    jouer: 'Jouer',
    /** Écran de fin, gagné ou raté. */
    rejouer: 'Rejouer',
    /** Écran de fin : retour à la ferme. */
    fermer: 'Fermer',
  },
  bandeaux: {
    /** Pendant la démo (avec le compte à rebours 3-2-1). */
    demo: 'Regarde bien où elle va…',
    /** Pendant la recherche : chaque cachette possible porte une pastille « ? ». */
    recherche: 'Où est Chocolat ? Touche un ?',
    /** Première partie, après `delaiCarotteGuideeMs` sans trouver : la 1re carotte clignote. */
    carotteGuidee: 'Touche une carotte : indice !',
    /** Bonne cachette. */
    trouvee: 'Trouvée !',
  },
  /** Petite bulle sur une mauvaise cachette (elle tremble, puis reste grisée). */
  vide: 'Personne !',
  /** Bulle près de la bonne cachette pendant un indice automatique. */
  couic: 'Couic !',
  fin: {
    /** Trouvée, avec pièces. {n} = pièces gagnées. */
    gagne: '+{n} pièces ! Chocolat est bluffée',
    /** Trouvée, mais les parties récompensées du jour sont faites. */
    gagneSansPieces: 'Plus de pièces aujourd’hui, mais Chocolat adore jouer !',
    /** Temps écoulé : Chocolat sort toute seule en riant. Rien de perdu. */
    rate: 'Chocolat sort en rigolant : imbattable ? Revanche !',
  },
  /** Libellés accessibles (30 caractères au plus). */
  libelles: {
    /** Nom accessible du minuteur rond. */
    minuteur: 'Temps qui reste',
    /** Nom accessible du bouton carotte (« Carotte indice, reste 3 »). {n} = carottes restantes. */
    carotte: 'Carotte indice, reste {n}',
    /** Nom accessible d'une cachette touchable. {nom} = nom de l'objet. */
    cachette: 'Fouiller : {nom}',
    /** Nom de la botte de paille temporaire (pour `cachette`). */
    botte: 'Botte de paille',
    /** Nom accessible d'une cachette déjà fouillée. */
    fouillee: '{nom} : déjà fouillée',
  },
  /** Piquou annonce le déblocage (en plus de TEXTES_MARCHE.niveaux). 70 caractères au plus. */
  debloque: 'Nouveau : cache-cache ! Touche Chocolat, puis Jouer.',
  /** Chocolat touchée avant le niveau de déblocage : la raison, gentiment. {n} = niveau. */
  pasEncore: 'Chocolat prépare ses cachettes. Rendez-vous au niveau {n} !',
});
