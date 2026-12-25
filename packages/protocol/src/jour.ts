/** Ce que le joueur a déjà fait aujourd'hui, pour les coches de la page des jeux. */
import { z } from 'zod';

/** GET /api/jour (le cadeau, lui, a sa route : voir cadeauJour.ts). */
export const FaitDuJourSchema = z.object({
  /** Le puzzle du jour de Popcorn Pop est gagné. */
  puzzle: z.boolean(),
  /** La mission du jour de Popcorn Metal est réussie, dans une de ses parties. */
  mission: z.boolean(),
});
export type FaitDuJour = z.infer<typeof FaitDuJourSchema>;
