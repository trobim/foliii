/**
 * Ce que tous les jeux à niveaux rangent pareil dans le compte : la progression du joueur et le
 * classement entre amis. Le jeu et l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const SAUVEGARDE_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_GARDES_MAX = 5000;

const Entier = z.number().int().min(0);

/** Ce qu'un jeu dit de sa sauvegarde. Le reste (compte, serveur, classement) est commun. */
export interface Sauvegarde<P> {
  readonly schema: z.ZodType<P>;
  /**
   * Deux progressions du même joueur (deux appareils) : le meilleur des deux, donc jamais de
   * conflit à régler. Les choix qui ne se comparent pas sont ceux de `recente`.
   */
  fusionner(autre: P, recente: P): P;
  /** Niveaux gagnés, pour les Champions. */
  gagnes(p: P): number;
  /** Ce que compte le classement entre amis. */
  points(p: P): number;
}

/** 1 à 3 étoiles par niveau gagné, dans l'ordre. */
export const EtoilesSchema = z
  .array(z.number().int().min(1).max(3))
  .max(NIVEAUX_GARDES_MAX)
  .readonly();
export const totalEtoiles = (p: { readonly etoiles: readonly number[] }): number =>
  p.etoiles.reduce((a, b) => a + b, 0);
/** Le meilleur de chaque niveau. */
export const meilleuresEtoiles = (a: readonly number[], b: readonly number[]): number[] =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, i) => Math.max(a[i] ?? 0, b[i] ?? 0));

/** La progression la plus simple : les étoiles (ou rouages, ou popcorns) de chaque niveau. */
export const ProgressionEtoilesSchema = z.object({
  version: z.literal(1),
  etoiles: EtoilesSchema,
});
export type ProgressionEtoiles = Readonly<z.infer<typeof ProgressionEtoilesSchema>>;
export const SAUVEGARDE_ETOILES: Sauvegarde<ProgressionEtoiles> = {
  schema: ProgressionEtoilesSchema,
  fusionner: (a, b) => ({ version: 1, etoiles: meilleuresEtoiles(a.etoiles, b.etoiles) }),
  gagnes: (p) => p.etoiles.length,
  points: totalEtoiles,
};

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementJeuSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /** Points gagnés depuis lundi. */
  semaine: Entier,
  /** Tous les points. */
  toujours: Entier,
});
export type LigneClassementJeu = z.infer<typeof LigneClassementJeuSchema>;

/** GET /api/<jeu>/classement : moi et mes amis, dans aucun ordre (le jeu trie). */
export const ClassementJeuSchema = z.object({ lignes: z.array(LigneClassementJeuSchema) });

/**
 * GET /api/<jeu>/moi, et PUT /api/<jeu>/progression à l'aller et au retour. null : rien de
 * sauvegardé (jamais à l'aller).
 */
export type EtatJeu<P> = { progression: P | null };
export const lireEtatJeu = <P>(s: Sauvegarde<P>, json: unknown): EtatJeu<P> | null =>
  z.object({ progression: s.schema.nullable() }).safeParse(json).data ?? null;
