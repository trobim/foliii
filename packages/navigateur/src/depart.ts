import './zodSansJit';
import type { JeuId } from '@foliii/content/jeux';
import type { Dictionnaire } from '@foliii/langues';
import { ouvrirEnLangue } from '@foliii/langues/page';
import { renvoyerSiFerme } from './acces';
import { guetterPlantages } from './plantages';

/**
 * Le début de tous les jeux : l'admin saura s'il plante, puis retour à la page des jeux s'il a fermé
 * celui-ci, sinon ses textes dans la langue du joueur, puis le jeu lui-même.
 */
export function demarrer(
  jeu: JeuId,
  textes: Record<string, () => Promise<Dictionnaire>>,
  ouvrir: () => Promise<unknown>,
): void {
  const { ouvert } = guetterPlantages({ jeu });
  if (!renvoyerSiFerme(jeu)) void ouvrirEnLangue(textes, ouvrir).then(ouvert);
}
