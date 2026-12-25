/** Le cadeau du jour de la page des jeux (chiffres : packages/content/src/cadeauJour.ts). */
import { z } from 'zod';

/** GET /api/cadeau-jour et POST /api/cadeau-jour/ouvrir. */
export const CadeauJourSchema = z.object({
  /** Combien de cadeaux le joueur a ouverts depuis le début (0 : aucun). */
  numero: z.number().int().min(0).max(1_000_000),
  /** Celui d'aujourd'hui attend encore (jour de Zurich). */
  aOuvrir: z.boolean(),
});
export type EtatCadeauJour = z.infer<typeof CadeauJourSchema>;
