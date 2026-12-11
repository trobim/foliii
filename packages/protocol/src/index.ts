import { z } from 'zod';

/** Réponse de GET /api/health. */
export const SanteSchema = z.object({
  ok: z.literal(true),
  jeu: z.literal('Guinea Pig Foliii'),
  version: z.string(),
  env: z.enum(['production', 'preview', 'development']),
});
export type Sante = z.infer<typeof SanteSchema>;

/** Une valeur de besoin, sur 100 (peut être décimale : le temps s'écoule en continu). */
const Sur100 = z.number().min(0).max(100);
/** Un instant, en millisecondes. */
const Instant = z.number().min(0);

/** Un cochon d'Inde de la ferme (même forme que `Cochon` dans game-core). */
export const CochonSchema = z.object({
  id: z.string().min(1),
  nom: z.string().min(1),
  satiete: Sur100,
  hydratation: Sur100,
  bonheur: Sur100,
  /** 0 = jamais de câlin. */
  dernierCalinLe: Instant,
});

/**
 * La ferme sauvegardée (même forme que `Ferme` dans game-core), pour relire une sauvegarde.
 * Un cochon d'Inde n'est jamais à deux endroits : les ids sont uniques.
 */
export const FermeSchema = z.object({
  version: z.literal(1),
  creeLe: Instant,
  majLe: Instant,
  proprete: Sur100,
  champignons: z.number().int().min(0),
  champignonsMajLe: Instant,
  visites: z.number().int().min(1),
  cochons: z.array(CochonSchema).refine((cs) => new Set(cs.map((c) => c.id)).size === cs.length, {
    message: 'Deux cochons d’Inde ont le même id.',
  }),
});
export type FermeSauvegardee = z.infer<typeof FermeSchema>;
