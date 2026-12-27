import { JetonParentsSchema } from '@foliii/protocol';
import type { Stockage } from '../sauvegarde';

const CLE = 'foliii.parents.v1';
const lire = (texte: string) =>
  texte.split('.').filter((j) => JetonParentsSchema.safeParse(j).success);

/** Les secrets sont derrière le « # » : ils ne partent jamais avec l'adresse, ni dans un journal. */
const dansLAdresse = (jetons: readonly string[]) => `#p=${jetons.join('.')}`;
export const lienParents = (jetons: readonly string[]) =>
  `${location.origin}/parents/${dansLAdresse(jetons)}`;

/** Les enfants de ce téléphone : ceux du lien d'abord ouvert, et ceux d'avant. */
export function lireEnfants(hash: string, stockage: Stockage) {
  const dansLeLien = hash.startsWith('#p=') ? lire(hash.slice(3)) : [];
  const avant = lire(stockage.getItem(CLE) ?? '');
  return {
    jetons: [...new Set([...avant, ...dansLeLien])],
    choisi: dansLeLien.find((j) => !avant.includes(j)) ?? dansLeLien[0] ?? avant[0] ?? null,
    /** Un lien ouvert ici pour la première fois. */
    nouveau: dansLeLien.some((j) => !avant.includes(j)),
  };
}

/** Garde les enfants sur ce téléphone, et dans l'adresse : un favori les retrouve tous. */
export function garderEnfants(jetons: readonly string[], stockage: Stockage): void {
  try {
    stockage.setItem(CLE, jetons.join('.'));
  } catch {
    // Stockage refusé : l'adresse suffit.
  }
  history.replaceState(null, '', jetons.length ? dansLAdresse(jetons) : location.pathname);
}
