import { TEXTES } from '@foliii/content';

/** Les libellés de l'écran (tous dans @foliii/content). */
export const TI = TEXTES.interface;

/** Remplit un modèle de TEXTES : `{nom}`, `{n}`, et toute autre clé donnée (`{a}`, `{monde}`…). */
export function remplir(
  modele: string,
  valeurs: Record<string, string | number | undefined>,
): string {
  let texte = modele;
  for (const [cle, valeur] of Object.entries(valeurs)) {
    if (valeur !== undefined) texte = texte.replaceAll(`{${cle}}`, String(valeur));
  }
  return texte;
}
