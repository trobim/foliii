import { cadeauNumero, CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * La part de Popcorn Tricycle dans le cadeau du jour : des popcorns en plus au départ du prochain
 * niveau, une seule fois. La page des jeux note le dernier cadeau ouvert ; s'il y en a plusieurs,
 * c'est le dernier qui compte.
 */
export function prendreCadeau(s: Stockage, joueurId: string | null): number {
  if (joueurId === null) return 0;
  const cle = `popcorn-tricycle.cadeau.${joueurId}`;
  try {
    const ouvert = JSON.parse(s.getItem(CLE_CADEAU_JOUR) ?? 'null') as {
      joueurId?: unknown;
      numero?: unknown;
    } | null;
    const numero = Number(ouvert?.numero);
    if (ouvert?.joueurId !== joueurId || !Number.isSafeInteger(numero)) return 0;
    if (numero < 1 || numero <= Number(s.getItem(cle) ?? 0)) return 0;
    // Noté d'abord : sans place pour le retenir, le cadeau reviendrait à chaque niveau.
    s.setItem(cle, String(numero));
    return cadeauNumero(numero).tricycle.popcorns;
  } catch {
    return 0;
  }
}
