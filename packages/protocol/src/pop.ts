/**
 * Popcorn Pop : la progression rangée dans le compte, le loto du jour, le puzzle du jour et le
 * classement entre amis. Le jeu et l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const POP_MAX_OCTETS = 64 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 50 Ko). */
export const NIVEAUX_POP_MAX = 5000;
/**
 * Plafond d'un score : une très bonne partie en fait moins de 40 000. Le score vient du
 * navigateur : le plafond empêche seulement les nombres absurdes (décision 0006).
 */
export const SCORE_POP_MAX = 200_000;
/** Une fleur par loto ouvert ; la dernière de la guirlande apporte le bouquet. */
export const FLEURS_PAR_BOUQUET = 7;

const Score = z.number().int().min(0).max(SCORE_POP_MAX);
const Entier = z.number().int().min(0);

/** Un jour, AAAA-MM-JJ, à l'heure de Zurich (c'est le serveur qui le dit). */
export const JourPopSchema = z.iso.date();

export const ProgressionPopSchema = z
  .object({
    version: z.literal(1),
    /** Le prochain niveau à gagner. */
    niveau: z
      .number()
      .int()
      .min(1)
      .max(NIVEAUX_POP_MAX + 1),
    /** Graines de tournesol (1 à 3) des niveaux gagnés, dans l'ordre. */
    graines: z.array(z.number().int().min(1).max(3)).readonly(),
    /** Meilleur score de chaque niveau gagné. */
    scores: z.array(Score).readonly(),
    /** Échecs de suite au niveau en cours. */
    echecs: z.number().int().min(0).max(1_000_000),
  })
  .refine((p) => p.graines.length === p.niveau - 1 && p.scores.length === p.niveau - 1);
export type ProgressionPop = Readonly<z.infer<typeof ProgressionPopSchema>>;

/** Les points des niveaux gagnés. */
export const pointsPop = (p: Pick<ProgressionPop, 'scores'>): number =>
  p.scores.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chaque niveau. Rien ne se
 * perd et l'ordre ne compte pas, donc il n'y a jamais de conflit à régler.
 */
export function fusionnerPop(a: ProgressionPop, b: ProgressionPop): ProgressionPop {
  const [loin, autre] = a.niveau >= b.niveau ? [a, b] : [b, a];
  return {
    version: 1,
    niveau: loin.niveau,
    graines: loin.graines.map((g, i) => Math.max(g, autre.graines[i] ?? 0)),
    scores: loin.scores.map((s, i) => Math.max(s, autre.scores[i] ?? 0)),
    echecs: a.niveau === b.niveau ? Math.max(a.echecs, b.echecs) : loin.echecs,
  };
}

/** Ce qu'un cadeau contient. */
export const GainPopSchema = z.object({ points: Entier, gouters: Entier });
export type GainPop = z.infer<typeof GainPopSchema>;

/** Le loto ouvert aujourd'hui : son cadeau, et celui du bouquet s'il a fini la guirlande. */
export const LotoPopSchema = z.object({
  gain: GainPopSchema,
  /** Le grain doré, le plus rare. */
  dore: z.boolean(),
  bouquet: GainPopSchema.nullable(),
});
export type LotoPop = z.infer<typeof LotoPopSchema>;

/** Réponse de toutes les routes du joueur : son état complet. */
export const EtatPopSchema = z.object({
  jour: JourPopSchema,
  /** null : rien de sauvegardé. */
  progression: ProgressionPopSchema.nullable(),
  /** Points gagnés hors des niveaux (loto, bouquets, puzzles). */
  bonus: Entier,
  /** Goûters en réserve : chacun donne des coups en plus quand on n'en a plus. */
  gouters: Entier,
  /** Fleurs gagnées depuis le début. */
  fleurs: Entier,
  /** null : le loto du jour attend. */
  loto: LotoPopSchema.nullable(),
  /** Meilleur score au puzzle du jour (0 : pas encore gagné). */
  puzzle: Entier,
});
export type EtatPop = z.infer<typeof EtatPopSchema>;

/** PUT /api/pop/progression */
export const EnregistrerPopSchema = z.object({ progression: ProgressionPopSchema });

/** POST /api/pop/puzzle : `jour` est celui du puzzle joué (minuit a pu passer entre-temps). */
export const PuzzlePopSchema = z.object({ jour: JourPopSchema, score: Score.min(1) });

/**
 * POST /api/pop/gouter : `reserve` est ce que le jeu avait avant de le manger. Si la réponse s'est
 * perdue, redemander avec le même nombre n'en mange pas un deuxième.
 */
export const GouterPopSchema = z.object({ reserve: Entier.min(1) });

/** Une ligne du classement : moi ou un ami accepté. */
export const LigneClassementPopSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  /** Points gagnés depuis lundi. */
  semaine: Entier,
  /** Tous les points. */
  toujours: Entier,
  /** Score au puzzle du jour. */
  puzzle: Entier,
});
export type LigneClassementPop = z.infer<typeof LigneClassementPopSchema>;

/** GET /api/pop/classement : moi et mes amis, dans aucun ordre (le jeu trie par onglet). */
export const ClassementPopSchema = z.object({ lignes: z.array(LigneClassementPopSchema) });
