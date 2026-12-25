import { COUP_DE_POUCE, ETOILES } from './reglages';
import type { Partie } from './types';

/** Ce que le jeu retient d'un joueur. */
export interface Progression {
  readonly version: 1;
  /** Le prochain niveau à gagner. */
  readonly niveau: number;
  /** Étoiles (1 à 3) des niveaux gagnés, dans l'ordre. */
  readonly etoiles: readonly number[];
  /** Échecs de suite au niveau en cours. */
  readonly echecs: number;
}
export const DEBUT: Progression = { version: 1, niveau: 1, etoiles: [], echecs: 0 };

export function etoilesDe(p: Partie): number {
  if (p.fin !== 'gagne') return 0;
  const bottes = p.bottes.filter((b) => !b.partie).length;
  return bottes >= ETOILES.trois ? 3 : bottes >= ETOILES.deux ? 2 : 1;
}

export function noter(avant: Progression, partie: Partie): Progression {
  const n = partie.niveau.numero;
  if (n > avant.niveau || partie.fin === null) return avant;
  const nouveau = n === avant.niveau;
  if (partie.fin === 'perdu') return nouveau ? { ...avant, echecs: avant.echecs + 1 } : avant;
  const etoiles = [...avant.etoiles];
  etoiles[n - 1] = Math.max(etoiles[n - 1] ?? 0, etoilesDe(partie));
  return {
    version: 1,
    niveau: nouveau ? n + 1 : avant.niveau,
    etoiles,
    echecs: nouveau ? 0 : avant.echecs,
  };
}

export const popcornEnPlus = (p: Progression, numero: number): number =>
  numero === p.niveau ? Math.min(COUP_DE_POUCE.max, p.echecs * COUP_DE_POUCE.parEchec) : 0;

/** Relit une sauvegarde ; tout ce qui est bizarre fait repartir de zéro plutôt que planter. */
export function relire(texte: string | null): Progression {
  try {
    const p = JSON.parse(texte ?? '') as Progression;
    if (
      p.version === 1 &&
      Number.isInteger(p.niveau) &&
      p.niveau > 0 &&
      Array.isArray(p.etoiles) &&
      p.etoiles.length === p.niveau - 1 &&
      p.etoiles.every(Number.isFinite)
    )
      return { ...DEBUT, ...p, echecs: Number.isInteger(p.echecs) ? p.echecs : 0 };
  } catch {
    // Pas encore de sauvegarde, ou illisible.
  }
  return DEBUT;
}
