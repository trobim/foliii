import { TEXTES } from '@foliii/content';

/** Les textes des mini-défis (tous dans @foliii/content). */
export const TM = TEXTES.miniDefis;

/**
 * Textes qui manquent encore dans `TEXTES.miniDefis` de @foliii/content.
 * Provisoire : le game-designer les déplacera dans packages/content, puis cet objet disparaîtra.
 */
export const A_AJOUTER_AU_CONTENU = {
  /** Petit bouton discret pour sortir du défi (compte comme raté, jamais bloquant). */
  passer: 'Passer',
  /** Gros bouton du biberon : on garde le doigt dessus. */
  maintenir: 'Garde le doigt appuyé',
  /** Bacs du tri (libellé sous l'icône). */
  gauche: 'Carottes',
  droite: 'Salades',
  /** Nom accessible de la zone où arrive le légume (glisser à gauche ou à droite). */
  legume: 'Légume à trier : {nom}. Glisse-le, ou touche un bac.',
  carotte: 'carotte',
  salade: 'salade',
  /** Nom accessible de la jauge de temps. */
  temps: 'Temps qui reste',
  /** Nom accessible du compteur de légumes triés. */
  progression: '{n} légumes triés',
  /** Nom accessible de la démonstration. */
  demo: 'Regarde, c’est comme ça !',
  /** Sous le message de fin. */
  continuer: 'Touche pour continuer',
  /** Nom accessible du biberon. */
  biberon: 'Biberon rempli à {n} %',
} as const;

/** Remplit `{nom}` et `{n}` dans un modèle. */
export function remplir(modele: string, valeurs: { nom?: string; n?: number }): string {
  let texte = modele;
  if (valeurs.nom !== undefined) texte = texte.replaceAll('{nom}', valeurs.nom);
  if (valeurs.n !== undefined) texte = texte.replaceAll('{n}', String(valeurs.n));
  return texte;
}
