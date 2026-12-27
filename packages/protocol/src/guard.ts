/**
 * Popcorn Guard : la progression rangée dans le compte et le classement entre amis. Le jeu et l'API
 * relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const GUARD_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_GUARD_MAX = 5000;

const Entier = z.number().int().min(0);

export const ProgressionGuardSchema = z
  .object({
    version: z.literal(1),
    /** Le prochain niveau à gagner. */
    niveau: z
      .number()
      .int()
      .min(1)
      .max(NIVEAUX_GUARD_MAX + 1),
    /** Popcorns dorés (1 à 3) des niveaux gagnés, dans l'ordre. */
    etoiles: z.array(z.number().int().min(1).max(3)).readonly(),
    /** Échecs de suite au niveau en cours. */
    echecs: Entier.max(1_000_000),
  })
  .refine((p) => p.etoiles.length === p.niveau - 1);
export type ProgressionGuard = Readonly<z.infer<typeof ProgressionGuardSchema>>;

/** Tous les popcorns dorés gagnés : ce que compte le classement. */
export const pointsGuard = (p: Pick<ProgressionGuard, 'etoiles'>): number =>
  p.etoiles.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chaque niveau. Rien ne se
 * perd et l'ordre ne compte pas, donc il n'y a jamais de conflit à régler.
 */
export function fusionnerGuard(a: ProgressionGuard, b: ProgressionGuard): ProgressionGuard {
  const [loin, autre] = a.niveau >= b.niveau ? [a, b] : [b, a];
  return {
    version: 1,
    niveau: loin.niveau,
    etoiles: loin.etoiles.map((e, i) => Math.max(e, autre.etoiles[i] ?? 0)),
    echecs: a.niveau === b.niveau ? Math.max(a.echecs, b.echecs) : loin.echecs,
  };
}

/** GET /api/guard/moi, PUT /api/guard/progression. null : rien de sauvegardé. */
export const EtatGuardSchema = z.object({ progression: ProgressionGuardSchema.nullable() });
export type EtatGuard = z.infer<typeof EtatGuardSchema>;

/** PUT /api/guard/progression */
export const EnregistrerGuardSchema = z.object({ progression: ProgressionGuardSchema });

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementGuardSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /** Popcorns dorés gagnés depuis lundi. */
  semaine: Entier,
  /** Tous les popcorns dorés. */
  toujours: Entier,
});
export type LigneClassementGuard = z.infer<typeof LigneClassementGuardSchema>;

/** GET /api/guard/classement : moi et mes amis, dans aucun ordre (le jeu trie). */
export const ClassementGuardSchema = z.object({ lignes: z.array(LigneClassementGuardSchema) });
