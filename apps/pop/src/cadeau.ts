import { cadeauNumero, type SpecialCadeau } from '@foliii/content/cadeauJour';
import { prendreCadeauDuJour } from '@foliii/navigateur/cadeau';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Pop dans le cadeau du jour. La page des jeux, par où l'on passe toujours, note
 * le dernier cadeau ouvert ; il sert une fois, au début du prochain niveau. S'il y en a plusieurs,
 * c'est le dernier qui compte.
 */
export function prendreCadeau(s: Stockage, joueurId: string | null): readonly SpecialCadeau[] {
  const numero = prendreCadeauDuJour(s, joueurId, 'pop');
  return numero ? cadeauNumero(numero).pop : [];
}
