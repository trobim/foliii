/**
 * Popcorn Cannon : la progression rangée dans le compte et le classement entre amis. Le jeu et
 * l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const CANNON_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_CANNON_MAX = 5000;

const Entier = z.number().int().min(0);
const Palier = Entier.max(9);

export const ProgressionCannonSchema = z.object({
  version: z.literal(1),
  /** Étoiles (1 à 3) des niveaux gagnés, dans l'ordre. */
  etoiles: z.array(z.number().int().min(1).max(3)).max(NIVEAUX_CANNON_MAX).readonly(),
  /** Toutes les pièces gagnées depuis le début ; ce qui reste se déduit des achats. */
  gagnees: Entier.max(1e9),
  ameliorations: z.object({ murs: Palier, taille: Palier, canon: Palier, munitions: Palier }),
  equipe: z
    .array(z.enum(['popcorn', 'chocolat', 'mimou', 'poupi']))
    .min(1)
    .max(2)
    .refine((e) => new Set(e).size === e.length),
  /** Le numéro du dernier cadeau du jour reçu : une seule fois, quel que soit l'appareil. */
  cadeau: Entier.default(0),
});
export type ProgressionCannon = z.infer<typeof ProgressionCannonSchema>;

/** Toutes les étoiles gagnées : ce que compte le classement. */
export const pointsCannon = (p: ProgressionCannon): number => p.etoiles.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chacune, donc jamais de
 * conflit à régler. L'équipe est celle de `recente`.
 */
export function fusionnerCannon(
  autre: ProgressionCannon,
  recente: ProgressionCannon,
): ProgressionCannon {
  const long = Math.max(autre.etoiles.length, recente.etoiles.length);
  const [a, b] = [autre.ameliorations, recente.ameliorations];
  return {
    version: 1,
    etoiles: Array.from({ length: long }, (_, i) =>
      Math.max(autre.etoiles[i] ?? 0, recente.etoiles[i] ?? 0),
    ),
    gagnees: Math.max(autre.gagnees, recente.gagnees),
    ameliorations: {
      murs: Math.max(a.murs, b.murs),
      taille: Math.max(a.taille, b.taille),
      canon: Math.max(a.canon, b.canon),
      munitions: Math.max(a.munitions, b.munitions),
    },
    equipe: recente.equipe,
    cadeau: Math.max(autre.cadeau, recente.cadeau),
  };
}

/** GET /api/cannon/moi, PUT /api/cannon/progression. null : rien de sauvegardé. */
export const EtatCannonSchema = z.object({ progression: ProgressionCannonSchema.nullable() });
export type EtatCannon = z.infer<typeof EtatCannonSchema>;

/** PUT /api/cannon/progression */
export const EnregistrerCannonSchema = z.object({ progression: ProgressionCannonSchema });

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementCannonSchema = z.object({
  pseudo: PseudoSchema,
  moi: z.boolean(),
  /** Étoiles gagnées depuis lundi. */
  semaine: Entier,
  /** Toutes les étoiles. */
  toujours: Entier,
});
export type LigneClassementCannon = z.infer<typeof LigneClassementCannonSchema>;

/** GET /api/cannon/classement : moi et mes amis, dans aucun ordre (le jeu trie). */
export const ClassementCannonSchema = z.object({
  lignes: z.array(LigneClassementCannonSchema),
});
