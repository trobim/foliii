import { TEXTES } from '@foliii/content';

/** Les libellés de l'écran (tous dans @foliii/content). */
export const TI = TEXTES.interface;

/**
 * Textes qui manquent encore dans `TEXTES.interface` de @foliii/content.
 * Provisoire : le game-designer les déplacera dans packages/content, puis cet objet disparaîtra.
 */
export const A_AJOUTER_AU_CONTENU = {
  /** Bouton ⚙️ en haut à droite (nom accessible). */
  reglages: 'Réglages',
  /** Interrupteur du panneau des réglages. */
  mouvementsReduits: 'Mouvements réduits',
  /** Gros bouton « + » en bas à droite (nom accessible). */
  plus: 'Plus d’actions',
  construire: 'Construire',
  carnet: 'Carnet',
  boutique: 'Boutique',
  /** Bulle de Piquou pour ce qui n'existe pas encore. */
  bientot: 'Bientôt ! Ça se prépare en coulisses 🌵',
  emojis: {
    reglages: '⚙️',
    plus: '+',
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
