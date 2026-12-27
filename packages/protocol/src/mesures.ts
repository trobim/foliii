/**
 * Ce que chaque sauvegarde dit pour l'album d'autocollants (`@foliii/content/autocollants`) : des
 * nombres qui ne redescendent jamais. Le jeu et l'API comptent avec les mêmes fonctions. Celles de
 * la ferme sont dans game-core (`mesuresFerme`).
 */
import { z } from 'zod';
import type { ProgressionCannon } from './cannon';
import type { ProgressionMachine } from './machine';
import type { PartieMetal } from './metal';
import type { ProgressionPop } from './pop';

/** GET /api/autocollants : les identifiants de ceux que le compte a gagnés. */
export const AutocollantsSchema = z.object({ gagnes: z.array(z.string().max(40)).max(500) });
export type Autocollants = z.infer<typeof AutocollantsSchema>;

/** Trois étoiles (ou graines, ou rouages) : le maximum partout. */
const PARFAIT = 3;
const parfaits = (etoiles: readonly number[]): number => etoiles.filter((e) => e >= PARFAIT).length;

/** Popcorn Guard, Tricycle et Steam. */
export const mesuresEtoiles = ({ etoiles }: { readonly etoiles: readonly number[] }) => ({
  niveaux: etoiles.length,
  parfaits: parfaits(etoiles),
});
export const mesuresCannon = (p: Pick<ProgressionCannon, 'etoiles' | 'ameliorations'>) => ({
  ...mesuresEtoiles(p),
  canons: p.ameliorations.canons,
});
export const mesuresPop = (p: Pick<ProgressionPop, 'graines'>, fleurs: number) => ({
  ...mesuresEtoiles({ etoiles: p.graines }),
  fleurs,
});
export const mesuresMachine = (p: ProgressionMachine) => ({ niveaux: p.finis });

/** Toutes les parties ensemble : chaque niveau fini vaut 1 sous son nom. */
export function mesuresMetal(
  parties: readonly (Pick<PartieMetal, 'niveaux'> | null)[],
): Record<string, number> {
  const finis = parties.flatMap((p) => Object.entries(p?.niveaux ?? {}));
  const difficiles = finis.filter(([, n]) => n.difficulte === 'difficile').map(([nom]) => nom);
  return {
    ...Object.fromEntries(finis.map(([nom]) => [nom, 1])),
    difficiles: new Set(difficiles).size,
  };
}
