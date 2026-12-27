/** Le temps de jeu, et la page des parents (docs/decisions/0022-page-des-parents.md). */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';
import { JeuANiveauxSchema } from './statistiques';

/** Les jeux dont on compte le temps : tous. */
export const JeuCompteSchema = z.enum(['farm', ...JeuANiveauxSchema.options]);
export type JeuCompte = z.infer<typeof JeuCompteSchema>;

const Minutes = z.number().int().min(1).max(1440);
const Heure = z.number().int().min(0).max(23);

/** Ce que les parents règlent. `null` : pas de limite. */
export const LimitesSchema = z.object({
  /** Minutes par jour, du lundi au vendredi, puis le samedi et le dimanche. */
  semaine: Minutes.nullable(),
  weekend: Minutes.nullable(),
  /** Pas de jeux de `debut` à `fin`, à l'heure de l'appareil de l'enfant ; peut passer minuit. */
  calme: z.object({ debut: Heure, fin: Heure }).nullable(),
});
export type Limites = z.infer<typeof LimitesSchema>;

export const ReglesTempsSchema = LimitesSchema.extend({
  /** « Juste pour aujourd'hui » : des minutes en plus ce jour-là, et jouer permis jusqu'à `jusqua` (ms). */
  plus: z
    .object({ jour: z.iso.date(), minutes: z.number().int().min(0), jusqua: z.number().int() })
    .nullable(),
  /** L'enfant a demandé plus aujourd'hui, et attend la réponse. */
  demande: z.boolean(),
  /** Les parents ont un code, à taper dans le menu de l'enfant. Absent des limites déjà gardées. */
  code: z.boolean().default(false),
});
export type ReglesTemps = z.infer<typeof ReglesTempsSchema>;

export const LIGNES_TEMPS_MAX = 100;
/** `POST /api/temps` → `TempsReponseSchema`. Le total du jour de cet appareil, jamais l'ajout. */
export const NoterTempsSchema = z.object({
  /** Tiré au hasard et gardé sur l'appareil. */
  appareil: z.uuid(),
  /** Aujourd'hui, pour l'appareil. */
  jour: z.iso.date(),
  lignes: z
    .array(
      z.object({
        jour: z.iso.date(),
        jeu: JeuCompteSchema,
        secondes: z.number().int().min(0).max(86_400),
      }),
    )
    .max(LIGNES_TEMPS_MAX),
});
export type NoterTemps = z.infer<typeof NoterTempsSchema>;

export const TempsReponseSchema = z.object({
  /** L'heure du serveur (ms) : une horloge avancée sur l'appareil ne change rien. */
  maintenant: z.number().int(),
  /** Secondes jouées ce jour-là sur ses autres appareils. */
  ailleurs: z.number().int().min(0),
  /** `null` : pas de parents reliés, donc aucune limite. */
  regles: ReglesTempsSchema.nullable(),
});
export type TempsReponse = z.infer<typeof TempsReponseSchema>;

/** Le secret du lien des parents. */
export const JetonParentsSchema = z.string().regex(/^[A-Z0-9]{24}$/);

/** `GET`, `PUT` (crée) et `DELETE` `/api/admin/joueurs/:id/parents`. `null` : pas de lien. */
export const LienParentsSchema = z.object({ jeton: JetonParentsSchema.nullable() });
export type LienParents = z.infer<typeof LienParentsSchema>;

/**
 * Le code des parents : `PUT /api/compte/parents` (juste après la création du compte, → 201
 * `LienParentsSchema`), `POST /api/compte/parents` (→ `CodeEssayeSchema`) et `PUT /api/parents/code`.
 */
export const CodeParentsSchema = z.object({ code: z.string().regex(/^\d{4}$/) });
export const CodeEssayeSchema = z.object({
  /** `null` : ce n'est pas le bon code. */
  jeton: JetonParentsSchema.nullable(),
  /** Trop d'erreurs : il faut attendre. */
  bloque: z.boolean(),
});
export type CodeEssaye = z.infer<typeof CodeEssayeSchema>;

/**
 * `GET /api/parents`, `PUT /api/parents/limites` et `POST /api/parents/plus`, avec
 * `Authorization: Parents <jeton>`. Un lien coupé : 404.
 */
export const PageParentsSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  /** Les sept derniers jours ; seulement ce qui a été joué. */
  temps: z.array(
    z.object({
      jour: z.iso.date(),
      jeu: z.string(),
      secondes: z.number().int().min(0),
    }),
  ),
  amis: z.array(z.object({ pseudo: z.string(), avatar: AvatarLuSchema })),
  regles: ReglesTempsSchema,
});
export type PageParents = z.infer<typeof PageParentsSchema>;

/** 0 : la réponse à l'enfant est non. `jour` : « aujourd'hui » chez les parents, pas chez le serveur. */
export const DonnerPlusSchema = z.object({
  minutes: z.number().int().min(0).max(1440),
  jour: z.iso.date().optional(),
});
