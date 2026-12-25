/**
 * Popcorn Metal : les parties sauvegardées dans le compte du joueur (trois emplacements).
 * Le jeu et l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { HorodatageSchema, PseudoSchema, RevisionSchema } from './compte';

export const EMPLACEMENTS_METAL = 3;
/** Taille maximale d'une partie envoyée (JSON, en octets) : une vraie partie en fait moins de 1 Ko. */
export const PARTIE_METAL_MAX_OCTETS = 8 * 1024;

export const HerosMetalSchema = z.enum(['popcorn', 'chocolat']);

/** Les niveaux, dans l'ordre de la carte : le monde 1, puis le monde 2. */
export const NIVEAUX_METAL = [
  'potager',
  'serre',
  'grotte',
  'frigo',
  'volcan',
  'train',
  'pirates',
  'marais',
  'usine',
  'ciel',
  'espace',
] as const;
export const NiveauMetalSchema = z.enum(NIVEAUX_METAL);
export type NiveauMetal = z.infer<typeof NiveauMetalSchema>;

/** Les trois citrouilles d'un niveau : le finir, sans chute, en écrasant assez de légumes. */
export const MEDAILLES_METAL = ['fini', 'sansChute', 'legumes'] as const;
export type MedailleMetal = (typeof MEDAILLES_METAL)[number];

const Score = z.number().int().min(0).max(99_999_999);
const Compteur = z.number().int().min(0).max(1_000_000);

export const PartieMetalSchema = z.object({
  /** Tiré au sort à la création : deux parties d'un même emplacement ne se confondent jamais. */
  id: z.uuid(),
  heros: HerosMetalSchema,
  /** Temps de jeu, en secondes. */
  joue: z.number().int().min(0).max(100_000_000),
  /** Niveaux finis : les citrouilles gagnées et le meilleur score. */
  niveaux: z.partialRecord(
    NiveauMetalSchema,
    z.object({
      medailles: z
        .array(z.enum(MEDAILLES_METAL))
        .max(MEDAILLES_METAL.length)
        .refine((m) => new Set(m).size === m.length),
      score: Score,
    }),
  ),
  /** Un niveau commencé, à reprendre au dernier point de passage. */
  enCours: z
    .object({
      niveau: NiveauMetalSchema,
      reprise: z.number().int().min(0).max(50),
      score: Score,
      legumes: Compteur,
      chutes: Compteur,
      /** Pas de jeu (60 par seconde) depuis le début du niveau. */
      t: z.number().int().min(0).max(100_000_000),
    })
    .nullable(),
});
export type PartieMetal = z.infer<typeof PartieMetalSchema>;

export const EmplacementMetalSchema = z.number().int().min(1).max(EMPLACEMENTS_METAL);

/** Une partie rangée sur le serveur. `revision` change à chaque enregistrement. */
export const PartieMetalServeurSchema = z.object({
  emplacement: EmplacementMetalSchema,
  revision: RevisionSchema,
  majLe: HorodatageSchema,
  partie: PartieMetalSchema,
});
export type PartieMetalServeur = z.infer<typeof PartieMetalServeurSchema>;

/** GET /api/metal/parties */
export const PartiesMetalSchema = z.object({
  parties: z.array(PartieMetalServeurSchema).max(EMPLACEMENTS_METAL),
});
export type PartiesMetal = z.infer<typeof PartiesMetalSchema>;

/** PUT /api/metal/parties/:emplacement (révision 0 : l'emplacement était vide). */
export const EnregistrerPartieMetalSchema = z.object({
  partie: PartieMetalSchema,
  revision: RevisionSchema,
});
export const EnregistrerPartieMetalReponseSchema = z.object({ revision: RevisionSchema });
export type EnregistrerPartieMetalReponse = z.infer<typeof EnregistrerPartieMetalReponseSchema>;

/** 409 : un autre appareil a joué. `actuelle` est ce que le serveur garde (null : effacée). */
export const ConflitMetalSchema = z.object({
  erreur: z.literal('conflit'),
  actuelle: PartieMetalServeurSchema.nullable(),
});
export type ConflitMetal = z.infer<typeof ConflitMetalSchema>;

/**
 * Plafond d'un record montré aux amis : une très bonne partie en fait moins de 30 000. Le score vient
 * du navigateur : le plafond empêche seulement les nombres absurdes (décision 0005).
 */
export const RECORD_METAL_MAX = 200_000;

/** Un record : le meilleur score sur un niveau fini, et le héros de la partie quand il est arrivé. */
export const RecordMetalSchema = z.object({
  score: z.number().int().min(1).max(RECORD_METAL_MAX),
  heros: HerosMetalSchema,
});
export type RecordMetal = z.infer<typeof RecordMetalSchema>;

/** Une ligne du classement : moi ou un ami accepté, avec ses records. */
export const LigneClassementMetalSchema = z.object({
  pseudo: PseudoSchema,
  moi: z.boolean(),
  records: z.partialRecord(NiveauMetalSchema, RecordMetalSchema),
});
export type LigneClassementMetal = z.infer<typeof LigneClassementMetalSchema>;

/** GET /api/metal/classement : moi et mes amis, dans aucun ordre (le jeu trie par niveau). */
export const ClassementMetalSchema = z.object({ lignes: z.array(LigneClassementMetalSchema) });
export type ClassementMetal = z.infer<typeof ClassementMetalSchema>;
