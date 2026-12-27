/**
 * Popcorn Tricycle : la progression rangée dans le compte et le classement entre amis. Le jeu et
 * l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const TRICYCLE_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_TRICYCLE_MAX = 5000;

const Entier = z.number().int().min(0);

export const ProgressionTricycleSchema = z.object({
  version: z.literal(1),
  /** Étoiles (1 à 3) des niveaux gagnés, dans l'ordre. */
  etoiles: z.array(z.number().int().min(1).max(3)).max(NIVEAUX_TRICYCLE_MAX).readonly(),
});
export type ProgressionTricycle = Readonly<z.infer<typeof ProgressionTricycleSchema>>;

/** Toutes les étoiles gagnées : ce que compte le classement. */
export const pointsTricycle = (p: ProgressionTricycle): number =>
  p.etoiles.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chaque niveau. Rien ne se
 * perd et l'ordre ne compte pas, donc il n'y a jamais de conflit à régler.
 */
export function fusionnerTricycle(
  a: ProgressionTricycle,
  b: ProgressionTricycle,
): ProgressionTricycle {
  const [loin, autre] = a.etoiles.length >= b.etoiles.length ? [a, b] : [b, a];
  return { version: 1, etoiles: loin.etoiles.map((e, i) => Math.max(e, autre.etoiles[i] ?? 0)) };
}

/** GET /api/tricycle/moi, PUT /api/tricycle/progression. null : rien de sauvegardé. */
export const EtatTricycleSchema = z.object({ progression: ProgressionTricycleSchema.nullable() });
export type EtatTricycle = z.infer<typeof EtatTricycleSchema>;

/** PUT /api/tricycle/progression */
export const EnregistrerTricycleSchema = z.object({ progression: ProgressionTricycleSchema });

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementTricycleSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /** Étoiles gagnées depuis lundi. */
  semaine: Entier,
  /** Toutes les étoiles. */
  toujours: Entier,
});
export type LigneClassementTricycle = z.infer<typeof LigneClassementTricycleSchema>;

/** GET /api/tricycle/classement : moi et mes amis, dans aucun ordre (le jeu trie). */
export const ClassementTricycleSchema = z.object({
  lignes: z.array(LigneClassementTricycleSchema),
});
