import {
  CADEAUX_EN_ATTENTE,
  cadeauNumero,
  cadeauxNonRecus,
  TEXTES_CADEAU_JOUR,
} from '@foliii/content';
import type { Ferme, Message } from './types';

/**
 * La part de la ferme dans les cadeaux du jour ouverts sur la page des jeux. `numero` : combien le
 * joueur en a ouverts (le serveur les compte). La ferme retient le dernier reçu : redemander ne
 * donne rien de plus, et une ferme relue d'avant le cadeau le reçoit à nouveau, une seule fois.
 */
export function recevoirCadeauxJour(
  f: Ferme,
  numero: number,
): { ok: boolean; ferme: Ferme; message: Message } {
  const recus = Number.isSafeInteger(numero)
    ? cadeauxNonRecus(f.cadeauJour ?? 0, numero, CADEAUX_EN_ATTENTE.farm)
    : [];
  const parts = recus.map((n) => cadeauNumero(n).farm);
  const pieces = parts.reduce((s, p) => s + p.pieces, 0);
  const champignons = parts.reduce((s, p) => s + (p.champignons ?? 0), 0);
  const message: Message = {
    groupe: 'cadeauJour',
    cle: champignons === 0 ? 'ferme' : champignons === 1 ? 'fermeChampignon' : 'fermeChampignons',
    valeurs: { n: pieces, nom: String(champignons) },
  };
  if (recus.length === 0) return { ok: false, ferme: f, message };
  return {
    ok: true,
    ferme: {
      ...f,
      pieces: f.pieces + pieces,
      // Comme les autres cadeaux, il peut dépasser le stock maximal.
      champignons: f.champignons + champignons,
      cadeauJour: numero,
    },
    message,
  };
}

/** Clés des phrases de la ferme dans TEXTES_CADEAU_JOUR. */
export type CleCadeauJour = Extract<keyof typeof TEXTES_CADEAU_JOUR, `ferme${string}`>;
