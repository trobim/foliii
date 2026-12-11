import { TEXTES } from '@foliii/content';

/** Les libellés de l'écran (tous dans @foliii/content). */
export const TI = TEXTES.interface;

/**
 * Textes qui manquent encore dans `TEXTES.interface` de @foliii/content.
 * Provisoire : le game-designer les déplacera dans packages/content, puis cet objet disparaîtra.
 */
export const A_AJOUTER_AU_CONTENU = {
  /** Bouton des réglages en haut à droite (nom accessible). */
  reglages: 'Réglages',
  /** Interrupteur du panneau des réglages. */
  mouvementsReduits: 'Mouvements réduits',
  /** Gros bouton « + » en bas à droite (nom accessible). */
  plus: 'Plus d’actions',
  construire: 'Construire',
  carnet: 'Carnet',
  boutique: 'Boutique',
  /** Bouton de Piquou en haut à gauche (nom accessible) : il ouvre l'aide des gestes. */
  aide: 'Aide de Piquou',
  /** Titre de la bulle d'aide. */
  aideTitre: 'Comment jouer ?',
  /** Les gestes du jeu, une ligne chacun (icône + texte court). */
  gestes: [
    { emoji: '👆', texte: 'Touche un cochon d’Inde pour t’en occuper' },
    { emoji: '🧹', texte: 'Touche la cabane pour la nettoyer' },
    { emoji: '🔄', texte: 'Un doigt pour tourner la ferme' },
    { emoji: '🤏', texte: 'Deux doigts pour zoomer' },
  ],
  /** Bouton qui referme la bulle d'aide (nom accessible). */
  fermerAide: 'Fermer l’aide',
  /** Groupe caché (clavier, lecteur d'écran) : la cabane et son ménage. */
  cabane: 'La cabane',
  /** Bulle de Piquou pour ce qui n'existe pas encore. */
  bientot: 'Bientôt ! Ça se prépare en coulisses 🌵',
  emojis: {
    /** Câlin sans visage souriant (retour de Fabio : pas de smileys), en attendant le contenu. */
    calin: '💞',
    construire: '🔨',
    carnet: '📒',
    boutique: '🏪',
  },
} as const;

/** Remplit un modèle de TEXTES : `{nom}` et `{n}`. */
export function remplir(modele: string, valeurs: { nom?: string; n?: number }): string {
  let texte = modele;
  if (valeurs.nom !== undefined) texte = texte.replaceAll('{nom}', valeurs.nom);
  if (valeurs.n !== undefined) texte = texte.replaceAll('{n}', String(valeurs.n));
  return texte;
}
