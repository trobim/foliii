import { cadeauNumero } from '@foliii/content/cadeauJour';
import { prendreCadeauDuJour } from '@foliii/navigateur/cadeau';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Steam dans le cadeau du jour : des rouages en poche au départ du prochain
 * niveau, une seule fois. La page des jeux note le dernier cadeau ouvert ; s'il y en a plusieurs,
 * c'est le dernier qui compte.
 */
export function prendreCadeau(s: Stockage, joueurId: string | null): number {
  const numero = prendreCadeauDuJour(s, joueurId, 'steam');
  return numero ? cadeauNumero(numero).steam.rouages : 0;
}
