/**
 * Popcorn Machine : la progression rangée dans le compte et le classement entre amis. Les niveaux
 * se gagnent dans l'ordre : un seul nombre dit tout, et le plus grand des deux côtés a raison.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const MACHINE_MAX_OCTETS = 1024;
/** Les niveaux sont sans fin ; aucun enfant n'ira jusque-là. */
export const NIVEAUX_MACHINE_MAX = 100_000;

const Entier = z.number().int().min(0);

/** GET /api/machine/moi ; PUT /api/machine/progression, à l'aller et au retour. */
export const ProgressionMachineSchema = z.object({
  /** Combien de niveaux sont gagnés. */
  finis: Entier.max(NIVEAUX_MACHINE_MAX),
});
export type ProgressionMachine = z.infer<typeof ProgressionMachineSchema>;

/** GET /api/machine/classement : moi et mes amis acceptés, dans aucun ordre (le jeu trie). */
export const ClassementMachineSchema = z.object({
  lignes: z.array(
    z.object({
      pseudo: PseudoSchema,
      avatar: AvatarLuSchema,
      moi: z.boolean(),
      /** Niveaux gagnés depuis lundi. */
      semaine: Entier,
      /** Tous les niveaux gagnés. */
      toujours: Entier,
    }),
  ),
});
export type LigneClassementMachine = z.infer<typeof ClassementMachineSchema>['lignes'][number];
