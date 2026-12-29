/**
 * Popcorn Metal : les parties sauvegardées dans le compte du joueur (trois emplacements).
 * Le jeu et l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { HorodatageSchema, PseudoSchema, RevisionSchema } from './compte';

export const EMPLACEMENTS_METAL = 3;
/** Taille maximale d'une partie envoyée (JSON, en octets) : une vraie partie en fait moins de 1 Ko. */
export const PARTIE_METAL_MAX_OCTETS = 8 * 1024;

export const HerosMetalSchema = z.enum(['popcorn', 'chocolat', 'mimou', 'poupi']);

/** Les niveaux, dans leur ordre d'arrivée (celui de la carte est `MONDES_METAL`) : on ajoute à la fin. */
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
  'recif',
  'algues',
  'crique',
  'epave',
  'courants',
  'port',
  'abysses',
  'palais',
  'fougeres',
  'nids',
  'cascade',
  'geysers',
  'cavalcade',
  'falaise',
  'goudron',
  'cratere',
  'ruelle',
  'toits',
  'marche',
  'metro',
  'autoroute',
  'atelier',
  'tour',
  'gratteciel',
  'dunes',
  'oasis',
  'souk',
  'temple',
  'tombeau',
  'fleuve',
  'tresor',
  'pyramide',
  'pontlevis',
  'foret',
  'cuisines',
  'cachots',
  'sortileges',
  'remparts',
  'banquet',
  'donjon',
  'autos',
  'stands',
  'manoir',
  'roue',
  'miroirs',
  'montagnes',
  'voyance',
  'chapiteau',
  // Ajoutés après coup aux deux premiers mondes : à la fin, car les défis comptent sur cet ordre.
  'grange',
  'cave',
  'cuisine',
  'ski',
  'western',
] as const;
export const NiveauMetalSchema = z.enum(NIVEAUX_METAL);
export type NiveauMetal = z.infer<typeof NiveauMetalSchema>;

/** Les niveaux de chaque monde, dans l'ordre de la carte, une page par monde. */
export const MONDES_METAL: readonly (readonly NiveauMetal[])[] = [
  ['potager', 'grange', 'serre', 'cave', 'grotte', 'cuisine', 'frigo', 'volcan'],
  ['train', 'western', 'pirates', 'marais', 'usine', 'ski', 'ciel', 'espace'],
  NIVEAUX_METAL.slice(11, 19),
  NIVEAUX_METAL.slice(19, 27),
  NIVEAUX_METAL.slice(27, 35),
  NIVEAUX_METAL.slice(35, 43),
  NIVEAUX_METAL.slice(43, 51),
  NIVEAUX_METAL.slice(51, 59),
];

/** Les trois citrouilles d'un niveau : le finir, sans chute, en écrasant assez de légumes. */
export const MEDAILLES_METAL = ['fini', 'sansChute', 'legumes'] as const;
export type MedailleMetal = (typeof MEDAILLES_METAL)[number];

/**
 * Facile, moyen, difficile (demande de Fabio, 25 décembre 2026), de la plus douce à la plus dure.
 * Tout ce qui a été joué avant ce choix l'a été en moyen : absent veut dire moyen.
 */
export const DIFFICULTES_METAL = ['facile', 'moyen', 'difficile'] as const;
export const DifficulteMetalSchema = z.enum(DIFFICULTES_METAL);
export type DifficulteMetal = z.infer<typeof DifficulteMetalSchema>;

const Score = z.number().int().min(0).max(99_999_999);
const Compteur = z.number().int().min(0).max(1_000_000);

/** Armes gagnées (cadeau du jour, missions) qui attendent un début de niveau, au plus. */
export const CAISSES_METAL_MAX = 6;

/** La mission du jour. `defi` et `but` : voir apps/metal/src/regles/jour.ts. */
export const MissionMetalSchema = z.object({
  jour: z.iso.date(),
  niveau: NiveauMetalSchema,
  /** Libre : un défi ajouté plus tard ne rend pas la partie illisible sur un vieil onglet. */
  defi: z.string().min(1).max(20),
  but: Score,
  faite: z.boolean(),
});
export type MissionMetal = z.infer<typeof MissionMetalSchema>;

/** Ce qui change chaque jour dans une partie. */
export const JourMetalSchema = z.object({
  /** Numéro du dernier cadeau du jour reçu par cette partie (0 : aucun). */
  cadeau: z.number().int().min(0).max(1_000_000),
  /** Armes en attente : leur rang (1 à 7) dans CADEAUX_JOUR, la prochaine d'abord. */
  caisses: z.array(z.number().int().min(1).max(7)).max(CAISSES_METAL_MAX),
  mission: MissionMetalSchema.nullable(),
  /** Missions réussies depuis le début. */
  reussies: Compteur,
});
export type JourMetal = z.infer<typeof JourMetalSchema>;

const NiveauCommenceSchema = z.object({
  niveau: NiveauMetalSchema,
  reprise: z.number().int().min(0).max(50),
  score: Score,
  legumes: Compteur,
  chutes: Compteur,
  /** Pas de jeu (60 par seconde) depuis le début du niveau. */
  t: z.number().int().min(0).max(100_000_000),
  difficulte: DifficulteMetalSchema.optional(),
});

export const PartieMetalSchema = z.object({
  /** Tiré au sort à la création : deux parties d'un même emplacement ne se confondent jamais. */
  id: z.uuid(),
  heros: HerosMetalSchema,
  /** La difficulté choisie pour les prochains niveaux. */
  difficulte: DifficulteMetalSchema.optional(),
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
      /** La plus dure où ce niveau a été fini. */
      difficulte: DifficulteMetalSchema.optional(),
      /** Son boss battu, pour un niveau qui n'en avait pas au début (absent : fini avant lui). */
      boss: z.boolean().optional(),
    }),
  ),
  /** Un niveau commencé, à reprendre au dernier point de passage. */
  enCours: NiveauCommenceSchema.nullable(),
  /** Un autre niveau commencé, mis de côté le temps d'aller battre un nouveau boss. */
  enPause: NiveauCommenceSchema.optional(),
  /** Cadeau et mission du jour ; absent d'une partie d'avant le 26 décembre 2026. */
  jour: JourMetalSchema.optional(),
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
 * Plafond d'un record montré aux amis : une très bonne partie en fait bien moins. Le score vient du
 * navigateur : le plafond empêche seulement les nombres absurdes (décision 0005).
 */
export const RECORD_METAL_MAX = 400_000;

/** Un record : le meilleur score sur un niveau fini, et le héros de la partie quand il est arrivé. */
export const RecordMetalSchema = z.object({
  score: z.number().int().min(1).max(RECORD_METAL_MAX),
  heros: HerosMetalSchema,
  /** La plus dure où le joueur a fini ce niveau. */
  difficulte: DifficulteMetalSchema.optional(),
});
export type RecordMetal = z.infer<typeof RecordMetalSchema>;

/** Une ligne du classement : moi ou un ami accepté, avec ses records. */
export const LigneClassementMetalSchema = z.object({
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  moi: z.boolean(),
  records: z.partialRecord(NiveauMetalSchema, RecordMetalSchema),
});
export type LigneClassementMetal = z.infer<typeof LigneClassementMetalSchema>;

/** GET /api/metal/classement : moi et mes amis, dans aucun ordre (le jeu trie par niveau). */
export const ClassementMetalSchema = z.object({ lignes: z.array(LigneClassementMetalSchema) });
export type ClassementMetal = z.infer<typeof ClassementMetalSchema>;
