import { CLE_CADEAU_JOUR } from '@foliii/content/cadeauJour';
import type { Stockage } from '@foliii/navigateur/compte';

/**
 * Le numéro du dernier cadeau du jour que ce joueur a ouvert sur la page des jeux ; 0 : aucun.
 * Le compte retient le dernier dont il a reçu les pièces (`cadeau`), pour tous ses appareils.
 */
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
