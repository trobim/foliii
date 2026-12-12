import { TEXTES } from '@foliii/content';
import type { Message, Valeurs } from './types';

const CLES: readonly (keyof Valeurs)[] = ['nom', 'nom2', 'n', 'type', 'a', 'b', 'noms', 'duree'];

/**
 * Remplit un modèle de TEXTES. Avec une chaîne, remplace `{nom}` (usage J1) ; avec des valeurs,
 * remplace `{nom}`, `{nom2}`, `{n}`, `{type}`, `{a}`, `{b}`, `{noms}`, `{duree}`. Une valeur absente laisse le modèle.
 */
export function remplirTexte(modele: string, valeurs?: string | Valeurs): string {
  if (valeurs === undefined) return modele;
  const v: Valeurs = typeof valeurs === 'string' ? { nom: valeurs } : valeurs;
  let texte = modele;
  for (const cle of CLES) {
    const val = v[cle];
    if (val !== undefined) texte = texte.replaceAll(`{${cle}}`, String(val));
  }
  return texte;
}

/** Le texte prêt à afficher d'un message (résultat d'action, événement, nid). */
export function texteDe(message: Message): string {
  const groupe = TEXTES[message.groupe] as Record<string, string>;
  const texte = remplirTexte(groupe[message.cle] ?? '', message.valeurs);
  return message.suite ? `${texte} ${texteDe(message.suite)}` : texte;
}
