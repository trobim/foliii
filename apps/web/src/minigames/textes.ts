import { TEXTES } from '@foliii/content';

/** Les textes des mini-défis (tous dans @foliii/content). */
export const TM = TEXTES.miniDefis;

/** Textes de l'écran des mini-défis (boutons, noms accessibles), eux aussi dans @foliii/content. */
export const TME = TEXTES.miniDefis.ecran;

/** Remplit `{nom}` et `{n}` dans un modèle. */
export function remplir(modele: string, valeurs: { nom?: string; n?: number }): string {
  let texte = modele;
  if (valeurs.nom !== undefined) texte = texte.replaceAll('{nom}', valeurs.nom);
  if (valeurs.n !== undefined) texte = texte.replaceAll('{n}', String(valeurs.n));
  return texte;
}
