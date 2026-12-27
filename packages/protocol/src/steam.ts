/**
 * Popcorn Steam : la progression rangée dans le compte et le classement entre amis. Le jeu et
 * l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const STEAM_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_STEAM_MAX = 5000;

const Entier = z.number().int().min(0);

export const ProgressionSteamSchema = z.object({
  version: z.literal(1),
  /** Rouages dorés (1 à 3) des niveaux gagnés, dans l'ordre. */
  etoiles: z.array(z.number().int().min(1).max(3)).max(NIVEAUX_STEAM_MAX).readonly(),
});
export type ProgressionSteam = Readonly<z.infer<typeof ProgressionSteamSchema>>;

/** Tous les rouages dorés gagnés : ce que compte le classement. */
export const pointsSteam = (p: ProgressionSteam): number => p.etoiles.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chaque niveau. Rien ne se
 * perd et l'ordre ne compte pas, donc il n'y a jamais de conflit à régler.
 */
export function fusionnerSteam(a: ProgressionSteam, b: ProgressionSteam): ProgressionSteam {
  const [loin, autre] = a.etoiles.length >= b.etoiles.length ? [a, b] : [b, a];
  return { version: 1, etoiles: loin.etoiles.map((e, i) => Math.max(e, autre.etoiles[i] ?? 0)) };
}

/** GET /api/steam/moi, PUT /api/steam/progression. null : rien de sauvegardé. */
export const EtatSteamSchema = z.object({ progression: ProgressionSteamSchema.nullable() });
export type EtatSteam = z.infer<typeof EtatSteamSchema>;

/** PUT /api/steam/progression */
export const EnregistrerSteamSchema = z.object({ progression: ProgressionSteamSchema });

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementSteamSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /** Rouages dorés gagnés depuis lundi. */
  semaine: Entier,
  /** Tous les rouages dorés. */
  toujours: Entier,
});
export type LigneClassementSteam = z.infer<typeof LigneClassementSteamSchema>;

/** GET /api/steam/classement : moi et mes amis, dans aucun ordre (le jeu trie). */
export const ClassementSteamSchema = z.object({
  lignes: z.array(LigneClassementSteamSchema),
});
