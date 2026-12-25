import { DERNIER_NIVEAU } from './niveau';

/** Le meilleur de chaque niveau déjà gagné : 1 à 3 étoiles. */
export interface Progression {
  readonly version: 1;
  readonly etoiles: readonly number[];
}
export const VIDE: Progression = { version: 1, etoiles: [] };

/** Le niveau à jouer ensuite ; après le dernier, on y reste. */
export const niveauEnCours = (p: Progression): number =>
  Math.min(DERNIER_NIVEAU, p.etoiles.length + 1);

export function noter(p: Progression, numero: number, etoiles: number): Progression {
  if (etoiles < 1 || numero > p.etoiles.length + 1) return p;
  const suite = [...p.etoiles];
  suite[numero - 1] = Math.max(suite[numero - 1] ?? 0, etoiles);
  return { version: 1, etoiles: suite };
}

/** Relit une sauvegarde ; tout ce qui n'est pas clair repart de zéro. */
export function lire(brut: string | null): Progression {
  try {
    const { version, etoiles } = JSON.parse(brut ?? '') as Progression;
    if (version !== 1 || !Array.isArray(etoiles)) return VIDE;
    if (!etoiles.every((n) => Number.isInteger(n) && n >= 1 && n <= 3)) return VIDE;
    return { version: 1, etoiles };
  } catch {
    return VIDE;
  }
}
