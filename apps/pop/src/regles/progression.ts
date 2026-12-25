import { ProgressionPopSchema, SCORE_POP_MAX, type ProgressionPop } from '@foliii/protocol';
import { COUP_DE_POUCE, RESERVE_GRAINES } from './reglages';
import type { Partie } from './types';

/** Ce que le jeu retient d'un joueur (le compte garde la même chose). */
export type Progression = ProgressionPop;

export const DEBUT: Progression = { version: 1, niveau: 1, graines: [], scores: [], echecs: 0 };

export function grainesGagnees(p: Partie): number {
  if (p.fin !== 'gagne') return 0;
  // Avec un goûter, on a gagné, mais sans coups en réserve.
  if (p.gouter) return 1;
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
  scores[n - 1] = Math.max(scores[n - 1] ?? 0, Math.min(partie.score, SCORE_POP_MAX));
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
    return ProgressionPopSchema.safeParse(JSON.parse(texte ?? '')).data ?? DEBUT;
  } catch {
    // Pas encore de sauvegarde, ou illisible.
    return DEBUT;
  }
}
