import { cadeauNumero, CLE_CADEAU_JOUR, type SpecialCadeau } from '@foliii/content/cadeauJour';

type Stockage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * La part de Popcorn Pop dans le cadeau du jour. La page des jeux, par où l'on passe toujours, note
 * le dernier cadeau ouvert ; il sert une fois, au début du prochain niveau. S'il y en a plusieurs,
 * c'est le dernier qui compte.
 */
export function prendreCadeau(s: Stockage, joueurId: string | null): readonly SpecialCadeau[] {
  if (joueurId === null) return [];
  const cle = `popcorn-pop.cadeau.${joueurId}`;
  try {
    const ouvert = JSON.parse(s.getItem(CLE_CADEAU_JOUR) ?? 'null') as {
      joueurId?: unknown;
      numero?: unknown;
    } | null;
    const numero = Number(ouvert?.numero);
    if (ouvert?.joueurId !== joueurId || !Number.isSafeInteger(numero)) return [];
    if (numero < 1 || numero <= Number(s.getItem(cle) ?? 0)) return [];
    // Noté d'abord : sans place pour le retenir, le cadeau reviendrait à chaque niveau.
    s.setItem(cle, String(numero));
    return cadeauNumero(numero).pop;
  } catch {
    return [];
  }
}
