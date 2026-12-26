/** Les lettres de l'admin : réponses aux avis et cadeaux (textes : packages/content/src/lettres.ts). */
import { z } from 'zod';
import { HorodatageSchema, HumeurSchema } from './compte';

export const LETTRE_MAX_CARACTERES = 300;

/** Un cadeau : pièces ou objet pour la ferme, indices pour Popcorn Machine. */
export const CadeauLettreSchema = z.discriminatedUnion('quoi', [
  z.object({ quoi: z.literal('pieces'), nombre: z.number().int().min(1).max(1000) }),
  z.object({ quoi: z.literal('indices'), nombre: z.number().int().min(1).max(10) }),
  /** Une construction de la ferme (OBJETS_CADEAU, vérifié par l'API et par game-core). */
  z.object({ quoi: z.literal('objet'), objet: z.string().min(1).max(40) }),
]);
export type CadeauLettre = z.infer<typeof CadeauLettreSchema>;

export const LettreSchema = z.object({
  id: z.number().int().positive(),
  /** Pseudo de l'admin ; null : son compte n'existe plus. */
  de: z.string().nullable(),
  texte: z.string(),
  creeLe: HorodatageSchema,
  lue: z.boolean(),
  /** Réponse : l'avis du joueur. */
  avis: z.object({ humeur: HumeurSchema, texte: z.string() }).nullable(),
  cadeau: CadeauLettreSchema.nullable(),
});
export type Lettre = z.infer<typeof LettreSchema>;

/** `GET /api/lettres` : les plus récentes d'abord (`POST /api/lettres/:id/lue` → `OkSchema`). */
export const ListeLettresSchema = z.object({ lettres: z.array(LettreSchema) });
export type ListeLettres = z.infer<typeof ListeLettresSchema>;

/**
 * `POST /api/lettres/indices` : cet appareil prend les indices que personne n'a encore pris. Rend
 * tous ceux qu'il a pris, [numéro de la lettre, nombre] : le redemander ne donne rien de plus.
 */
export const PrendreIndicesSchema = z.object({ appareil: z.uuid() });
export const IndicesPrisSchema = z.object({
  indices: z.array(z.tuple([z.number().int().positive(), z.number().int().positive()])),
});
export type IndicesPris = z.infer<typeof IndicesPrisSchema>;

const Texte = z.string().trim().max(LETTRE_MAX_CARACTERES);

/** `POST /api/admin/avis/:id/reponse` → `OkSchema` (404 : avis absent ou déjà répondu). */
export const RepondreAvisSchema = z.object({ texte: Texte.min(1) });

/** `POST /api/admin/cadeaux`. */
export const EnvoyerCadeauSchema = z.object({
  /** Tiré une fois par cadeau : renvoyer le même ne donne rien de plus. */
  envoi: z.uuid(),
  /** null : tous les joueurs. */
  joueurId: z.uuid().nullable(),
  texte: Texte,
  cadeau: CadeauLettreSchema,
});
export type EnvoyerCadeau = z.infer<typeof EnvoyerCadeauSchema>;
export const CadeauEnvoyeSchema = z.object({ joueurs: z.number().int().min(1) });
export type CadeauEnvoye = z.infer<typeof CadeauEnvoyeSchema>;
