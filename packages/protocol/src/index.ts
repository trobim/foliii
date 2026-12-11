import { z } from 'zod';

/** Réponse de GET /api/health. */
export const SanteSchema = z.object({
  ok: z.literal(true),
  jeu: z.literal('Guinea Pig Foliii'),
  version: z.string(),
  env: z.enum(['production', 'preview', 'development']),
});
export type Sante = z.infer<typeof SanteSchema>;
