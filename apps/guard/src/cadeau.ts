import { cadeauNumero } from '@foliii/content/cadeauJour';
import { prendreCadeauDuJour } from '@foliii/navigateur/cadeau';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Guard dans le cadeau du jour : des popcorns en plus au départ du prochain
 * niveau, une seule fois. La page des jeux note le dernier cadeau ouvert ; s'il y en a plusieurs,
 * c'est le dernier qui compte.
 */
export function prendreCadeau(s: Stockage, joueurId: string | null): number {
  const numero = prendreCadeauDuJour(s, joueurId, 'guard');
  return numero ? cadeauNumero(numero).guard.popcorns : 0;
}
