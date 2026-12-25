/**
 * Appui long sur un objet de la ferme (décision de Fabio, 19 décembre 2026) : un toucher court
 * n'ouvre plus aucun menu ; un appui long soulève l'objet et montre jusqu'à 3 boutons :
 * « Bouger », « Vendre +N » (revendre l'objet) et « Ranger » (le mettre dans la réserve, pour le
 * reposer plus tard, gratuitement). Rendu : OBJ-A-anneau.
 *
 * Ce que chaque objet déplaçable permet (`GESTES_OBJETS`) :
 * - 'revendable' : bouger, vendre et ranger. Les objets achetés au marché ou dans Construire, un
 *   achat = un objet de même id (mangeoire, abreuvoir, cachettes, jouets, tunnel, sol doux, aire de
 *   jeu, fontaine, grande roue, serre). Vendre retire l'achat (on peut le racheter) ; ranger le garde acheté (pas de rachat).
 *   Leur effet (confort, mangeoire ou abreuvoir automatiques) part avec eux, vendus ou rangés ; ce
 *   qu'ils remplaçaient (foin et gamelle, biberon) revient dans la ferme.
 * - 'rangeable' : bouger et ranger. Les objets gratuits : les petites plantes du décor.
 * - 'bouger' : bouger seulement. Ce qui porte une règle forte ou fait le décor du jeu : la cabane,
 *   les nids, Piquou, la boîte aux lettres, l'arche de course, le garde-manger, le foin, la gamelle
 *   et le biberon (les repas de départ), et les cultures (petits pots, bacs du potager, arbres du
 *   verger : ils portent ce qui pousse ; les pots achetés se suivent en chaîne).
 */
import { traduire } from '@foliii/langues';
import type { ObjetId } from './placement';

/** Ce qu'un appui long permet sur un objet (voir plus haut). */
export type GestesPermis = 'revendable' | 'rangeable' | 'bouger';

export const GESTES_OBJETS: Readonly<Record<ObjetId, GestesPermis>> = {
  cabane: 'bouger',
  foin: 'bouger',
  gamelle: 'bouger',
  biberon: 'bouger',
  mangeoire: 'revendable',
  abreuvoir: 'revendable',
  cachetteMaison: 'revendable',
  cachetteFoin: 'revendable',
  jouets: 'revendable',
  tunnel: 'revendable',
  solDoux: 'revendable',
  aireJeu: 'revendable',
  fontaine: 'revendable',
  grandeRoue: 'revendable',
  serre: 'revendable',
  gardeManger: 'bouger',
  pot1: 'bouger',
  pot2: 'bouger',
  pot3: 'bouger',
  pot4: 'bouger',
  pot5: 'bouger',
  pot6: 'bouger',
  nid: 'bouger',
  nid2: 'bouger',
  nid3: 'bouger',
  nid4: 'bouger',
  parcelle1: 'bouger',
  parcelle2: 'bouger',
  parcelle3: 'bouger',
  parcelle4: 'bouger',
  parcelle5: 'bouger',
  parcelle6: 'bouger',
  arbre1: 'bouger',
  arbre2: 'bouger',
  arbre3: 'bouger',
  piquou: 'bouger',
  boite: 'bouger',
  course: 'bouger',
  fleur1: 'rangeable',
  fleur2: 'rangeable',
  fleur3: 'rangeable',
  fleur4: 'rangeable',
  fleur5: 'rangeable',
  fleur6: 'rangeable',
  buisson1: 'rangeable',
  buisson2: 'rangeable',
  buisson3: 'rangeable',
  buisson4: 'rangeable',
  champignons1: 'rangeable',
  champignons2: 'rangeable',
  champignons3: 'rangeable',
  champignons4: 'rangeable',
};

/**
 * Revente : un objet vendu rend `part` de son prix d'achat (ACHATS[].prix), arrondi à l'entier le
 * plus proche (`prixRevente` de game-core). Ex. tunnel 60 → +30.
 */
export const REVENTE = { part: 0.5 } as const;

/** Textes de l'appui long et de la réserve (10-13 ans ; boutons d'un seul mot). */
export const TEXTES_RESERVE = traduire({
  /** Les boutons autour de l'objet soulevé, et celui de la réserve. */
  boutons: {
    bouger: 'Bouger',
    vendre: 'Vendre',
    ranger: 'Ranger',
    /** Dans la réserve : reposer l'objet dans la ferme. */
    sortir: 'Reposer',
  },
  /** « Vendre » touché une fois : son mot devient celui-ci, un second toucher vend. */
  confirmer: 'Sûr ?',
  /** Sous le bouton « Vendre » : les pièces rendues. {n} = prix de revente. */
  prix: '+{n}',
  /** Titre de la réserve. */
  titre: 'Réserve',
  /** Réserve vide. */
  vide: 'Ta réserve est vide.',
  messages: {
    /** {n} = pièces rendues. */
    vendu: 'Vendu ! +{n}',
    range: 'Rangé dans la réserve.',
    sorti: 'Hop, de retour !',
  },
  refus: {
    /** Objet qui ne se vend pas (gratuit, ou qui ne fait que bouger). */
    pasVendable: 'Celui-là, on le garde !',
    /** Objet qui ne se range pas (cabane, nid, Piquou…). */
    pasRangeable: 'Celui-là reste dans la ferme.',
    /** L'objet n'est ni posé ni dans la réserve. */
    absent: 'Cet objet n’est pas là.',
    /** « Sortir » un objet qui n'est pas dans la réserve. */
    pasEnReserve: 'Il n’est pas dans la réserve.',
    /** Ce qui revient (foin et gamelle, biberon) ne trouve pas de place. */
    pasDePlace: 'Pas la place ! Libère une case.',
  },
});
