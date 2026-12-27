import type { JeuId } from '@foliii/content/jeux';
import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { renvoyerSiFerme } from './acces';

/**
 * Le début de tous les jeux : retour à la page des jeux si l'admin a fermé celui-ci, sinon ses
 * textes dans la langue du joueur, puis le jeu lui-même.
 */
export function demarrer(
  jeu: JeuId,
  textes: Record<string, () => Promise<Dictionnaire>>,
  ouvrir: () => Promise<unknown>,
): void {
  if (!renvoyerSiFerme(jeu)) void ouvrirEnLangue(textes, ouvrir);
}
