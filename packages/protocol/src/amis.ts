/**
 * J5 « Les copains » : messages des routes des amis, des cadeaux, des émojis et du classement
 * (contrat J5, section « API »). Joueur connecté obligatoire pour toutes ces routes. Les erreurs
 * gardent la forme `{ erreur: CodeErreur }` (codes J5 ajoutés dans compte.ts).
 *
 * Tout ce qui passe d'un joueur à l'autre est strict : un champ inconnu est refusé.
 */
import { AvatarLuSchema } from './avatars';
import { z } from 'zod';
import { HorodatageSchema, IdLigneSchema, PseudoSchema, RevisionSchema } from './compte';
import { FermeSchema } from './ferme';

/* ---------- Limites techniques du protocole (pas des chiffres de jeu) ---------- */

/** Longueur maximale du nom d'un cochon d'Inde offert (game-core applique REGLES_NOM). */
export const NOM_CADEAU_MAX = 24;
/** Âge maximal d'un bébé offert (ms) : une journée, bien au-delà de l'âge adulte. */
export const AGE_CADEAU_MAX_MS = 24 * 60 * 60 * 1000;
/** Nombre maximal d'émojis marqués lus en une fois. */
export const EMOJIS_LUS_MAX = 100;

/* ---------- Champs ---------- */

/** Id d'un joueur (uuid) : un ami, une demande d'ami (id du joueur qui demande). */
export const IdJoueurSchema = z.uuid();
export type IdJoueur = z.infer<typeof IdJoueurSchema>;

/** Pseudo d'un autre joueur, tel que l'API le renvoie (déjà validé à la création du compte). */
const PseudoAmi = z.string().min(1).max(16);

/**
 * Les 6 émojis dessinés (= EMOJIS_AMIS de packages/content, vérifié par un test : protocol ne
 * dépend pas de content).
 */
export const EMOJIS_AMIS_PROTOCOLE = [
  'coeur',
  'bravo',
  'rire',
  'waouh',
  'cochon',
  'champignon',
] as const;
export const EmojiAmiSchema = z.enum(EMOJIS_AMIS_PROTOCOLE);
export type EmojiAmi = z.infer<typeof EmojiAmiSchema>;

const Sur100 = z.number().min(0).max(100);

/**
 * Un bébé tel qu'il voyage d'une ferme à l'autre (`CochonCadeau` de game-core) : ni id ni
 * parents (locaux à la ferme du donneur), âge au départ en ms. Strict : aucun autre champ.
 */
export const CochonCadeauSchema = z.strictObject({
  nom: z
    .string()
    .min(1)
    .max(NOM_CADEAU_MAX)
    .regex(/^\p{L}+$/u),
  /** Un TypeId de packages/content (game-core vérifie qu'il existe et qu'il peut voyager). */
  type: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[a-z][a-z0-9-]*$/),
  sexe: z.enum(['male', 'femelle']),
  ageMs: z.number().int().min(0).max(AGE_CADEAU_MAX_MS),
  satiete: Sur100,
  hydratation: Sur100,
  bonheur: Sur100,
  nomDonne: z.boolean().optional(),
});
export type CochonCadeauMessage = z.infer<typeof CochonCadeauSchema>;

/** Le cadeau enregistré et livré (`Cadeau` de game-core). */
export const CadeauSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('cochon'), cochon: CochonCadeauSchema }),
  z.strictObject({ type: z.literal('champignon') }),
]);
export type CadeauMessage = z.infer<typeof CadeauSchema>;

/** Ce que le joueur choisit d'offrir (`ContenuCadeau` de game-core). */
export const ContenuCadeauSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('cochon'), cochonId: z.string().min(1).max(64) }),
  z.strictObject({ type: z.literal('champignon') }),
]);
export type ContenuCadeauMessage = z.infer<typeof ContenuCadeauSchema>;

/* ---------- Amis et demandes ---------- */

export const AmiSchema = z.object({
  id: IdJoueurSchema,
  pseudo: PseudoAmi,
  avatar: AvatarLuSchema,
  niveau: z.number().int().min(1),
  /** Pages du carnet (valeur retenue du classement). */
  carnet: z.number().int().min(0),
});
export type Ami = z.infer<typeof AmiSchema>;

/** Une demande d'ami : `id` = id du joueur qui demande (reçue) ou à qui on demande (envoyée). */
export const DemandeSchema = z.object({
  id: IdJoueurSchema,
  pseudo: PseudoAmi,
  avatar: AvatarLuSchema,
});
export type Demande = z.infer<typeof DemandeSchema>;

/** Longueur du nom d'un groupe, que ses joueurs voient. */
export const GROUPE_NOM_MAX = 24;

/** Un groupe (famille, judo) vu par un de ses joueurs : ceux de ses amis qui y sont. */
export const GroupeAmisSchema = z.object({
  id: IdLigneSchema,
  nom: z.string().min(1).max(GROUPE_NOM_MAX),
  amis: z.array(IdJoueurSchema),
});
export type GroupeAmis = z.infer<typeof GroupeAmisSchema>;

/** `GET /api/amis`. */
export const ListeAmisSchema = z.object({
  amis: z.array(AmiSchema),
  demandesRecues: z.array(DemandeSchema),
  demandesEnvoyees: z.array(DemandeSchema),
  /** Absent d'une réponse gardée d'avant les groupes. */
  groupes: z.array(GroupeAmisSchema).default([]),
});
export type ListeAmis = z.infer<typeof ListeAmisSchema>;

/**
 * `POST /api/amis/demandes` → `OkSchema`. Pseudo exact (la clé `clePseudo` ignore majuscules et
 * accents). Erreurs : `joueurInconnu`, `soiMeme`, `dejaAmis`, `tropDAmis`, `tropDeDemandes`.
 * Accepter, refuser (`POST /api/amis/demandes/:id/accepter|refuser`) et retirer
 * (`DELETE /api/amis/:id`) n'ont pas de corps : `:id` suit `IdJoueurSchema`, réponse `OkSchema`.
 */
export const DemandeAmiSchema = z.strictObject({ pseudo: PseudoSchema });
export type DemandeAmi = z.infer<typeof DemandeAmiSchema>;

/** `POST /api/amis/numero` : le numéro à dire à son ami, bon jusqu'à `expireLe`. */
export const NumeroAmiSchema = z.object({
  numero: z.string().regex(/^\d{5}$/),
  expireLe: HorodatageSchema,
});
export type NumeroAmi = z.infer<typeof NumeroAmiSchema>;

/**
 * `POST /api/amis/ajouter` : le numéro d'un ami (cinq chiffres, espaces permis) ou son pseudo exact.
 * Avec un numéro : amis tout de suite. Avec un pseudo : une demande. Mêmes erreurs que
 * `POST /api/amis/demandes`.
 */
export const AjouterAmiSchema = z.strictObject({ qui: z.string().trim().min(1).max(40) });
export const AjouterAmiReponseSchema = z.object({
  /** Le nouvel ami ; null : la demande est partie. */
  ami: DemandeSchema.nullable(),
});
export type AjouterAmiReponse = z.infer<typeof AjouterAmiReponseSchema>;

/** `GET /api/amis/suggestions` : des amis de mes amis. `par` : le pseudo d'un ou deux amis communs. */
export const SuggestionsSchema = z.object({
  suggestions: z.array(DemandeSchema.extend({ par: z.array(PseudoAmi).min(1) })),
});
export type Suggestions = z.infer<typeof SuggestionsSchema>;

/* ---------- Boîte aux lettres ---------- */

export const CadeauRecuSchema = z.object({
  id: IdLigneSchema,
  dePseudo: PseudoAmi,
  cadeau: CadeauSchema,
  creeLe: HorodatageSchema,
});
export type CadeauRecu = z.infer<typeof CadeauRecuSchema>;

export const EmojiRecuSchema = z.object({
  id: IdLigneSchema,
  dePseudo: PseudoAmi,
  emoji: EmojiAmiSchema,
  creeLe: HorodatageSchema,
  /** Déjà vu dans la boîte : il y reste (AMIS.dessinsGardesHeures) sans lever le drapeau. */
  lu: z.boolean(),
});
export type EmojiRecu = z.infer<typeof EmojiRecuSchema>;

/** `GET /api/amis/nouvelles` : `demandes` = nombre de demandes d'ami reçues en attente. */
export const NouvellesSchema = z.object({
  cadeaux: z.array(CadeauRecuSchema),
  emojis: z.array(EmojiRecuSchema),
  demandes: z.number().int().min(0),
  cadeauDuJourFait: z.boolean(),
});
export type Nouvelles = z.infer<typeof NouvellesSchema>;

/* ---------- Émojis ---------- */

/** `POST /api/amis/:id/emoji` → `OkSchema`. Erreurs : `pasAmis`, `tropDEmojis`. */
export const EnvoyerEmojiSchema = z.strictObject({ emoji: EmojiAmiSchema });
export type EnvoyerEmoji = z.infer<typeof EnvoyerEmojiSchema>;

/** `POST /api/amis/emojis/lus` → `OkSchema`. */
export const EmojisLusSchema = z.strictObject({
  ids: z.array(IdLigneSchema).min(1).max(EMOJIS_LUS_MAX),
});
export type EmojisLus = z.infer<typeof EmojisLusSchema>;

/** `POST /api/amis/emojis/vider` (sans corps) → `OkSchema` : efface mes dessins déjà vus. */

/* ---------- Cadeaux ---------- */

/**
 * `POST /api/amis/:id/cadeau`. `revision` = dernière révision de la ferme lue par l'appareil.
 * Réponse `CadeauReponseSchema` ; 409 `ConflitSchema` ; erreurs `cadeauDejaFait`,
 * `cadeauImpossible`, `pasAmis`.
 */
export const OffrirCadeauSchema = z.strictObject({
  contenu: ContenuCadeauSchema,
  revision: RevisionSchema,
});
export type OffrirCadeau = z.infer<typeof OffrirCadeauSchema>;

/**
 * `POST /api/cadeaux/:id/ouvrir` (`:id` suit `IdLigneSchema`). Réponse `CadeauReponseSchema` ;
 * 409 `ConflitSchema` ; erreur `cabanePleine` (le cadeau attend) ou `cadeauImpossible`.
 */
export const OuvrirCadeauSchema = z.strictObject({ revision: RevisionSchema });
export type OuvrirCadeau = z.infer<typeof OuvrirCadeauSchema>;

/** Réponse d'offrir et d'ouvrir : la ferme enregistrée sur le serveur, que le jeu adopte. */
export const CadeauReponseSchema = z.object({ ferme: FermeSchema, revision: RevisionSchema });
export type CadeauReponse = z.infer<typeof CadeauReponseSchema>;

/* ---------- Visite et classement ---------- */

/** `GET /api/amis/:id/ferme` (ami seulement, sinon `pasAmis`). Lecture seule. */
export const FermeAmiSchema = z.object({ pseudo: PseudoAmi, ferme: FermeSchema });
export type FermeAmi = z.infer<typeof FermeAmiSchema>;

/**
 * Une ligne du classement entre amis (moi compris). Valeurs retenues par `retenirProgression`
 * de game-core, arrondies à l'entier inférieur par l'API.
 */
export const LigneClassementSchema = z.object({
  pseudo: PseudoAmi,
  avatar: AvatarLuSchema,
  niveau: z.number().int().min(1),
  xp: z.number().int().min(0),
  carnet: z.number().int().min(0),
  moi: z.boolean(),
});
export type LigneClassement = z.infer<typeof LigneClassementSchema>;

/** `GET /api/amis/classement`. */
export const ClassementSchema = z.object({ lignes: z.array(LigneClassementSchema) });
export type Classement = z.infer<typeof ClassementSchema>;
