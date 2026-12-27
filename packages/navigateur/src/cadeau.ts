import { CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import type { JeuId } from '@foliii/content/jeux';
import type { Stockage } from './compte';

/**
 * Le numéro du cadeau du jour que ce jeu n'a pas encore donné, une seule fois ; 0 : aucun. La page
 * des jeux note le dernier cadeau ouvert ; s'il y en a plusieurs, c'est le dernier qui compte.
 */
export function prendreCadeauDuJour(s: Stockage, joueurId: string | null, jeu: JeuId): number {
  const numero = cadeauOuvert(s, joueurId);
  const cle = `popcorn-${jeu}.cadeau.${joueurId}`;
  try {
    if (numero === 0 || numero <= Number(s.getItem(cle) ?? 0)) return 0;
    // Noté d'abord : sans place pour le retenir, le cadeau reviendrait à chaque niveau.
    s.setItem(cle, String(numero));
    return numero;
  } catch {
    return 0;
  }
}

/** Le numéro du dernier cadeau que ce joueur a ouvert sur la page des jeux ; 0 : aucun. */
export function cadeauOuvert(s: Stockage, joueurId: string | null): number {
  try {
    const ouvert = JSON.parse(s.getItem(CLE_CADEAU_JOUR) ?? 'null') as {
      joueurId?: unknown;
      numero?: unknown;
    } | null;
    const numero = Number(ouvert?.numero);
    if (joueurId === null || ouvert?.joueurId !== joueurId) return 0;
    return Number.isSafeInteger(numero) && numero > 0 ? numero : 0;
  } catch {
    return 0;
  }
}
