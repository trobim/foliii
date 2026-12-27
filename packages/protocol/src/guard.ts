/**
 * Popcorn Guard : la progression rangée dans le compte (le reste est commun, voir jeu.ts).
 */
import { z } from 'zod';
import {
  EtoilesSchema,
  meilleuresEtoiles,
  NIVEAUX_GARDES_MAX,
  totalEtoiles,
  type Sauvegarde,
} from './jeu';

export const ProgressionGuardSchema = z
  .object({
    version: z.literal(1),
    /** Le prochain niveau à gagner. */
    niveau: z
      .number()
      .int()
      .min(1)
      .max(NIVEAUX_GARDES_MAX + 1),
    /** Popcorns dorés (1 à 3) des niveaux gagnés, dans l'ordre. */
    etoiles: EtoilesSchema,
    /** Échecs de suite au niveau en cours. */
    echecs: z.number().int().min(0).max(1_000_000),
  })
  .refine((p) => p.etoiles.length === p.niveau - 1);
export type ProgressionGuard = Readonly<z.infer<typeof ProgressionGuardSchema>>;

export const SAUVEGARDE_GUARD: Sauvegarde<ProgressionGuard> = {
  schema: ProgressionGuardSchema,
  fusionner(a, b) {
    const loin = a.niveau >= b.niveau ? a : b;
    return {
      version: 1,
      niveau: loin.niveau,
      etoiles: meilleuresEtoiles(a.etoiles, b.etoiles),
      echecs: a.niveau === b.niveau ? Math.max(a.echecs, b.echecs) : loin.echecs,
    };
  },
  gagnes: (p) => p.niveau - 1,
  points: totalEtoiles,
};
