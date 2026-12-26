/**
 * Les lettres de l'admin (demande de Fabio, 26 décembre 2026) : sa réponse à un avis, ou un cadeau.
 * Le joueur les lit sur la page des jeux, avec le bouton des avis (« Messages »).
 *
 * Un cadeau arrive dans son jeu à la prochaine visite, une seule fois : pièces et objets à la ferme
 * (elle retient la dernière lettre reçue), indices dans Popcorn Machine (qui lit `CLE_LETTRES`).
 *
 * Importé seul par `@foliii/content/lettres` dans Popcorn Machine : aucun autre fichier ici.
 */
import { traduire, traduireListe } from '@foliii/langues';

/** Ce que l'admin peut choisir. */
export const CADEAUX_ADMIN = {
  pieces: [50, 100, 200, 500],
  indices: [1, 2, 3, 5],
} as const;

/** Les constructions de la ferme qu'on peut offrir (mêmes noms que dans ACHATS, vérifié par un test). */
export const OBJETS_CADEAU = traduireListe([
  { id: 'cachetteMaison', nom: 'Cachette' },
  { id: 'cachetteFoin', nom: 'Hutte de foin' },
  { id: 'jouets', nom: 'Jouets à ronger' },
  { id: 'tunnel', nom: 'Tunnel étoilé' },
  { id: 'solDoux', nom: 'Sol tout doux' },
  { id: 'aireJeu', nom: 'Aire de jeu' },
  { id: 'fontaine', nom: 'Fontaine carotte' },
  { id: 'grandeRoue', nom: 'Grande roue' },
  { id: 'serre', nom: 'Serre à champignons' },
] as const);
export type ObjetCadeauId = (typeof OBJETS_CADEAU)[number]['id'];

/**
 * Où la page des jeux note les indices offerts (`IndicesOfferts`, stockage du navigateur), pour
 * Popcorn Machine qui ne redemande rien au serveur.
 */
export const CLE_LETTRES = 'foliii.lettres.v1';
/** Le nom de cet appareil pour le serveur : les indices offerts ne vont qu'à un seul. */
export const CLE_APPAREIL = 'foliii.appareil.v1';
export interface IndicesOfferts {
  joueurId: string;
  /** [numéro de la lettre, nombre d'indices]. */
  indices: [number, number][];
}

export const TEXTES_LETTRES = traduire({
  /** Le bouton du haut de la page des jeux, et la fenêtre qu'il ouvre. */
  titre: 'Messages',
  /** Nom accessible du bouton quand des lettres attendent. */
  nouvelles: 'Messages, {n} {n|nouveau|nouveaux}',
  nouveau: 'Nouveau !',
  reponse: 'Réponse',
  cadeau: 'Cadeau',
  donner: 'Donner ton avis',
  retour: 'Retour',
  /** Au-dessus de l'avis auquel l'admin répond. */
  tuAsEcrit: 'Tu as écrit',
  attend: 'Il t’attend dans le jeu.',
  /** Piquou, à l'arrivée dans la ferme. {n} = pièces. */
  fermePieces: 'Un cadeau pour toi : {n} pièces !',
  fermeObjet: 'Un cadeau pour toi t’attend dans ta réserve !',
  fermeTout: 'Des cadeaux pour toi : {n} pièces, et regarde ta réserve !',
});
