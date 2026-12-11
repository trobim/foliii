import { creerFerme, nouvelleVisite, type Ferme } from '@foliii/game-core';
import { FermeSchema } from '@foliii/protocol';

/** Clé de la sauvegarde locale (contrat d'écran J1). */
export const CLE_SAUVEGARDE = 'foliii.ferme.v1';

/** Les cochons d'Inde attendus dans une ferme J1. */
const COCHONS_ATTENDUS = ['mimou', 'poupi'];

/** Ce dont la sauvegarde a besoin : `localStorage` ou un faux stockage pour les tests. */
export interface Stockage {
  getItem(cle: string): string | null;
  setItem(cle: string, valeur: string): void;
}

/** Stockage en mémoire, quand le navigateur refuse `localStorage` (navigation privée). */
export function stockageEnMemoire(): Stockage {
  const valeurs = new Map<string, string>();
  return {
    getItem: (cle) => valeurs.get(cle) ?? null,
    setItem: (cle, valeur) => {
      valeurs.set(cle, valeur);
    },
  };
}

export function stockageNavigateur(): Stockage {
  try {
    const s = window.localStorage;
    if (s) return s;
  } catch {
    // Accès refusé : on joue quand même, sans sauvegarde durable.
  }
  return stockageEnMemoire();
}

/** Relit la ferme sauvegardée ; `null` si absente, illisible ou sans les bons cochons d'Inde. */
export function lireFerme(stockage: Stockage): Ferme | null {
  try {
    const brut = stockage.getItem(CLE_SAUVEGARDE);
    if (brut === null) return null;
    const lu = FermeSchema.safeParse(JSON.parse(brut));
    if (!lu.success) return null;
    const ids = lu.data.cochons.map((c) => c.id).sort();
    const attendus = [...COCHONS_ATTENDUS].sort();
    if (ids.length !== attendus.length || ids.some((id, i) => id !== attendus[i])) return null;
    return lu.data;
  } catch {
    return null;
  }
}

/**
 * Ouvre la ferme au chargement : la sauvegarde comptée comme une nouvelle visite,
 * ou une ferme neuve. N'écrit rien (sûr à appeler deux fois) : voir `ecrireFerme`.
 */
export function ouvrirFerme(stockage: Stockage, maintenant: number): Ferme {
  const lue = lireFerme(stockage);
  return lue ? nouvelleVisite(lue, maintenant) : creerFerme(maintenant);
}

/** Sauvegarde la ferme. Une erreur (stockage plein, refusé) ne casse jamais le jeu. */
export function ecrireFerme(stockage: Stockage, ferme: Ferme): void {
  try {
    stockage.setItem(CLE_SAUVEGARDE, JSON.stringify(ferme));
  } catch {
    // Tant pis : le jeu continue.
  }
}
