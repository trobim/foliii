import { COUP_DE_POUCE, RESERVE_GRAINES } from './reglages';
import type { Partie } from './types';

/** Ce que le jeu retient d'un joueur. */
export interface Progression {
  readonly version: 1;
  /** Le prochain niveau à gagner. */
  readonly niveau: number;
  /** Graines de tournesol (1 à 3) des niveaux gagnés, dans l'ordre. */
  readonly graines: readonly number[];
  /** Meilleur score de chaque niveau gagné ; les points du joueur sont leur somme. */
  readonly scores: readonly number[];
  /** Échecs de suite au niveau en cours. */
  readonly echecs: number;
}

export const DEBUT: Progression = { version: 1, niveau: 1, graines: [], scores: [], echecs: 0 };

export const pointsDe = (p: Progression): number => p.scores.reduce((a, b) => a + b, 0);

export function grainesGagnees(p: Partie): number {
  if (p.fin !== 'gagne') return 0;
  const reserve = p.coups / p.niveau.coups;
  return reserve >= RESERVE_GRAINES.trois ? 3 : reserve >= RESERVE_GRAINES.deux ? 2 : 1;
}

export function noter(avant: Progression, partie: Partie): Progression {
  const n = partie.niveau.numero;
  if (n > avant.niveau || partie.fin === null) return avant;
  if (partie.fin === 'perdu')
    return n === avant.niveau ? { ...avant, echecs: avant.echecs + 1 } : avant;
  const graines = [...avant.graines];
  const scores = [...avant.scores];
  graines[n - 1] = Math.max(graines[n - 1] ?? 0, grainesGagnees(partie));
  scores[n - 1] = Math.max(scores[n - 1] ?? 0, partie.score);
  const nouveau = n === avant.niveau;
  return {
    version: 1,
    niveau: nouveau ? n + 1 : avant.niveau,
    graines,
    scores,
    echecs: nouveau ? 0 : avant.echecs,
  };
}

export const coupsEnPlus = (p: Progression, numero: number): number =>
  numero === p.niveau && p.echecs >= COUP_DE_POUCE.echecs ? COUP_DE_POUCE.coups : 0;

/** Relit une sauvegarde ; tout ce qui est bizarre fait repartir de zéro plutôt que planter. */
export function relire(texte: string | null): Progression {
  try {
    const p = JSON.parse(texte ?? '') as Progression;
    const listes = [p.graines, p.scores].every(
      (l) => Array.isArray(l) && l.length === p.niveau - 1 && l.every(Number.isFinite),
    );
    if (p.version === 1 && Number.isInteger(p.niveau) && p.niveau > 0 && listes)
      return { ...DEBUT, ...p, echecs: Number.isInteger(p.echecs) ? p.echecs : 0 };
  } catch {
    // Pas encore de sauvegarde, ou illisible.
  }
  return DEBUT;
}
