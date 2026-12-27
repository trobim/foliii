/**
 * J4 « Ma ferme partout » : messages des comptes, de la sauvegarde sur le serveur, des avis et
 * de l'administration (routes décrites dans docs/architecture.md et le contrat J4).
 *
 * Toute réponse d'erreur de l'API a la forme `{ erreur: CodeErreur }` ; le jeu traduit le code en
 * texte (TEXTES.compte dans packages/content). Seul le conflit (409) porte en plus la ferme du
 * serveur.
 */
import { z } from 'zod';
import { AvatarLuSchema, AvatarSchema } from './avatars';
import { FermeSchema } from './ferme';

/* ---------- Limites techniques du protocole (pas des chiffres de jeu) ---------- */

/** Longueur maximale du texte libre d'un avis. */
export const AVIS_MAX_CARACTERES = 300;
/** Nombre d'avis qu'un joueur peut envoyer par jour. */
export const AVIS_PAR_JOUR = 5;
/** Taille maximale d'une ferme sauvegardée (JSON, en octets) : 256 Ko. */
export const FERME_MAX_OCTETS = 256 * 1024;

/* ---------- Erreurs ---------- */

export const CODES_ERREUR = [
  'pseudoPris',
  'pseudoInvalide',
  'pseudoRefuse',
  /** Trop d'essais de changement de pseudo aujourd'hui. */
  'tropDePseudos',
  'codeSecretCourt',
  'codeSecretFacile',
  'invitationInvalide',
  'identifiantsFaux',
  'nonConnecte',
  'fermeInvalide',
  'conflit',
  'tropDAvis',
  'pasAdmin',
  /** L'admin a mis ce compte en pause : tout attend sur l'appareil. */
  'enPause',
  /** Plus de place libre pour rendre une partie de Popcorn Metal. */
  'placesPrises',
  'reseau',
  'interne',
  /* J5 : les copains (voir amis.ts). */
  'pasAmis',
  'dejaAmis',
  'joueurInconnu',
  /** Demande d'ami à son propre pseudo. */
  'soiMeme',
  'tropDAmis',
  'tropDeDemandes',
  'cadeauDejaFait',
  'cadeauImpossible',
  'cabanePleine',
  'tropDEmojis',
  /* Popcorn Metal (voir metal.ts). */
  'partieInvalide',
  /* Popcorn Pop (voir pop.ts). */
  'plusDeGouter',
] as const;
export const CodeErreurSchema = z.enum(CODES_ERREUR);
export type CodeErreur = z.infer<typeof CodeErreurSchema>;

/** Toute réponse d'erreur de l'API. (`reseau` n'est jamais envoyé : le jeu le pose lui-même.) */
export const ErreurSchema = z.object({ erreur: CodeErreurSchema });
export type Erreur = z.infer<typeof ErreurSchema>;

/** Révision d'une ferme sur le serveur (augmente à chaque enregistrement). */
export const RevisionSchema = z.number().int().min(0);
const Revision = RevisionSchema;

/** 409 sur `PUT /api/ferme` : l'autre appareil a joué ; le jeu adopte cette ferme. */
export const ConflitSchema = z.object({
  erreur: z.literal('conflit'),
  ferme: FermeSchema,
  revision: Revision,
});
export type Conflit = z.infer<typeof ConflitSchema>;

/* ---------- Champs ---------- */

/**
 * Pseudo : 3 à 16 caractères, lettres latines (accents compris), chiffres, tiret. Espaces autour
 * retirés, accents ramenés à leur forme composée (NFC). Les autres alphabets sont refusés : une
 * lettre cyrillique peut imiter une lettre latine et usurper un pseudo.
 */
export const PseudoSchema = z
  .string()
  .trim()
  .normalize('NFC')
  .min(3)
  .max(16)
  .regex(/^[\p{Script=Latin}0-9-]+$/u);
export type Pseudo = z.infer<typeof PseudoSchema>;

/**
 * Clé d'unicité d'un pseudo : minuscules, sans accents, espaces autour retirés. Deux pseudos de
 * même clé (« Zoé » et « zoe ») sont le même pseudo. Fonction pure, partagée par le jeu et l'API.
 */
export function clePseudo(pseudo: string): string {
  return pseudo.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Code secret : 6 à 64 caractères, gardé tel quel (jamais retouché). */
export const CodeSecretSchema = z.string().min(6).max(64);

/** Longueur du nom qu'un admin donne à une invitation. */
export const INVITATION_NOM_MAX = 24;

/** Code d'invitation : espaces autour retirés, en majuscules, 4 à 40 caractères. */
export const InvitationSchema = z.string().trim().toUpperCase().min(4).max(40);

/** Un instant renvoyé par la base (ISO 8601 avec fuseau, ex. `2026-12-12T15:00:00.123+00:00`). */
export const HorodatageSchema = z.iso.datetime({ offset: true });
const Horodatage = HorodatageSchema;

/** Id d'une ligne de la base : uuid ou entier (identity). */
export const IdLigneSchema = z.union([z.uuid(), z.number().int().positive()]);
const IdLigne = IdLigneSchema;

/* ---------- Session et joueur ---------- */

/** Jetons Supabase Auth rendus par l'API ; `expireLe` en millisecondes depuis 1970. */
export const SessionSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expireLe: z.number().int().min(0),
});
export type Session = z.infer<typeof SessionSchema>;

export const JoueurSchema = z.object({
  id: z.uuid(),
  pseudo: z.string().min(1),
  /** Absent d'un compte noté sur l'appareil avant les avatars : `avatarParDefaut`. */
  avatar: AvatarSchema.optional().catch(undefined),
  admin: z.boolean(),
});
export type Joueur = z.infer<typeof JoueurSchema>;

/* ---------- Comptes ---------- */

/**
 * `POST /api/compte/creer`. `ferme` (facultative) est la ferme de l'appareil : n'importe quel
 * objet JSON est accepté ici, car elle peut être ancienne (v1 à v5). Le serveur la passe par
 * `migrerFerme` de game-core puis `FermeSchema`, et vérifie sa taille (FERME_MAX_OCTETS) ;
 * invalide, il répond `fermeInvalide`. Absente, le compte reçoit une ferme neuve.
 */
export const CreerCompteSchema = z.object({
  pseudo: PseudoSchema,
  codeSecret: CodeSecretSchema,
  invitation: InvitationSchema,
  avatar: AvatarSchema.optional(),
  ferme: z.record(z.string(), z.unknown()).optional(),
});
export type CreerCompte = z.infer<typeof CreerCompteSchema>;

export const CreerCompteReponseSchema = z.object({
  session: SessionSchema,
  joueur: JoueurSchema,
  ferme: FermeSchema,
  revision: Revision,
  /** Le groupe de son invitation, et les amis qui l'y attendent. */
  groupe: z
    .object({
      nom: z.string(),
      amis: z.array(z.object({ pseudo: z.string(), avatar: AvatarLuSchema })),
    })
    .optional(),
});
export type CreerCompteReponse = z.infer<typeof CreerCompteReponseSchema>;

/** `POST /api/compte/entrer`. */
export const EntrerSchema = z.object({ pseudo: PseudoSchema, codeSecret: CodeSecretSchema });
export type Entrer = z.infer<typeof EntrerSchema>;
export const EntrerReponseSchema = z.object({ session: SessionSchema, joueur: JoueurSchema });
export type EntrerReponse = z.infer<typeof EntrerReponseSchema>;

/** `POST /api/compte/rafraichir`. */
export const RafraichirSchema = z.object({ refreshToken: z.string().min(1) });
export type Rafraichir = z.infer<typeof RafraichirSchema>;
export const RafraichirReponseSchema = z.object({ session: SessionSchema });
export type RafraichirReponse = z.infer<typeof RafraichirReponseSchema>;

/** `GET /api/compte/moi`. */
export const MoiSchema = z.object({ joueur: JoueurSchema });
export type Moi = z.infer<typeof MoiSchema>;

/** `PUT /api/compte/avatar` → `MoiSchema`. */
export const ChangerAvatarSchema = z.strictObject({ avatar: AvatarSchema });

/** `PUT /api/compte/pseudo` → `MoiSchema`. C'est aussi avec lui qu'on entre ensuite. */
export const ChangerPseudoSchema = z.strictObject({ pseudo: PseudoSchema });

/* ---------- Ferme sur le serveur ---------- */

/** `GET /api/ferme` : `ferme` est null tant que le compte n'a rien enregistré. */
export const FermeServeurSchema = z.object({
  ferme: FermeSchema.nullable(),
  revision: Revision,
});
export type FermeServeur = z.infer<typeof FermeServeurSchema>;

/** `PUT /api/ferme` : `revision` est celle que l'appareil a lue en dernier. */
export const EnregistrerFermeSchema = z.object({ ferme: FermeSchema, revision: Revision });
export type EnregistrerFerme = z.infer<typeof EnregistrerFermeSchema>;
/** Réponse 200 ; en cas de conflit, 409 avec `ConflitSchema`. */
export const EnregistrerFermeReponseSchema = z.object({ revision: Revision });
export type EnregistrerFermeReponse = z.infer<typeof EnregistrerFermeReponseSchema>;

/* ---------- Avis ---------- */

export const HumeurSchema = z.enum(['adore', 'bof', 'bug']);
export type Humeur = z.infer<typeof HumeurSchema>;

/** Petit texte technique joint à un avis (écran ouvert, version du jeu). */
const Etiquette = z.string().trim().max(40);

/** `POST /api/avis` → `OkSchema`. L'humeur suffit : le texte peut rester vide. */
export const AvisSchema = z.object({
  humeur: HumeurSchema,
  texte: z.string().trim().max(AVIS_MAX_CARACTERES).default(''),
  ecran: Etiquette.optional(),
  version: Etiquette.optional(),
});
export type Avis = z.infer<typeof AvisSchema>;

/** Réponse sans contenu (avis envoyé, avis marqué lu). */
export const OkSchema = z.object({ ok: z.literal(true) });
export type Ok = z.infer<typeof OkSchema>;

/* ---------- Administration ---------- */

/** `POST /api/admin/invitations`. Les choix permis sont dans `COMPTE` (content). */
export const CreerInvitationSchema = z.object({
  /** Pour qui elle est, un mot que seul l'admin relit. */
  nom: z.string().trim().max(INVITATION_NOM_MAX).default(''),
  /** Combien de comptes elle peut créer. */
  places: z.number().int().optional(),
  jours: z.number().int().optional(),
  /** Cadeau de bienvenue ; null : aucun. */
  pieces: z.number().int().nullable().default(null),
  /** Amis dès le départ. */
  amis: z.array(z.uuid()).default([]),
  /** Le groupe où ils entrent en arrivant. */
  groupe: z.number().int().positive().nullable().default(null),
});
export type CreerInvitation = z.input<typeof CreerInvitationSchema>;

/** Sa réponse : le code en clair, et jusqu'à quand il marche. */
export const InvitationCreeeSchema = z.object({ code: z.string().min(4), expireLe: Horodatage });
export type InvitationCreee = z.infer<typeof InvitationCreeeSchema>;

/** `GET /api/admin/invitations`. Le code entier n'y est que s'il peut encore servir. */
export const ListeInvitationsSchema = z.object({
  invitations: z.array(
    z.object({
      id: IdLigne,
      apercu: z.string().max(4),
      nom: z.string().default(''),
      /** Pour la renvoyer. Absent : utilisée, expirée, ou créée avant qu'on garde les codes. */
      code: z.string().optional(),
      etat: z.enum(['libre', 'utilisee', 'expiree']),
      /** Pseudo du joueur qui l'a utilisée. */
      utiliseePar: z.string().optional(),
      utiliseeLe: Horodatage.optional(),
      places: z.number().int().default(1),
      /** Comptes déjà créés avec une invitation à plusieurs. */
      arrives: z.number().int().default(0),
      /** Le groupe où elle fait entrer. */
      groupe: z.number().int().optional(),
      creeLe: Horodatage,
      /** null : n'expire jamais (code fondateur). */
      expireLe: Horodatage.nullable(),
    }),
  ),
});
export type ListeInvitations = z.infer<typeof ListeInvitationsSchema>;

const NomGroupe = z.string().trim().min(1).max(INVITATION_NOM_MAX);

/** `POST /api/admin/groupes` : un nouveau groupe, où tout le monde devient ami. */
export const CreerGroupeSchema = z.object({ nom: NomGroupe, membres: z.array(z.uuid()) });
export type CreerGroupe = z.infer<typeof CreerGroupeSchema>;

/**
 * `PUT /api/admin/groupes/:id` → `OkSchema`. Seulement ce qui change : quelqu'un arrivé par le lien
 * pendant ce temps reste dans le groupe. (`DELETE` l'efface.)
 */
export const ReglerGroupeSchema = z.object({
  nom: NomGroupe,
  ajouter: z.array(z.uuid()),
  retirer: z.array(z.uuid()),
});
export type ReglerGroupe = z.infer<typeof ReglerGroupeSchema>;

/** `GET /api/admin/groupes`. */
export const ListeGroupesSchema = z.object({
  groupes: z.array(
    z.object({
      id: z.number().int(),
      nom: z.string(),
      membres: z.array(z.object({ id: z.uuid(), pseudo: z.string(), avatar: AvatarLuSchema })),
    }),
  ),
});
export type ListeGroupes = z.infer<typeof ListeGroupesSchema>;

/** `GET /api/admin/avis` (marquer lu : `POST /api/admin/avis/:id/lu` → `OkSchema`). */
export const ListeAvisSchema = z.object({
  avis: z.array(
    z.object({
      id: IdLigne,
      pseudo: z.string(),
      humeur: HumeurSchema,
      texte: z.string(),
      ecran: z.string().nullable(),
      version: z.string().nullable(),
      lu: z.boolean(),
      /** Plus rien à y faire (`POST /api/admin/avis/:id/fait` → `OkSchema`). */
      fait: z.boolean(),
      /** La réponse envoyée au joueur (une seule par avis). */
      reponse: z.string().nullable(),
      creeLe: Horodatage,
    }),
  ),
});
export type ListeAvis = z.infer<typeof ListeAvisSchema>;

/** `GET /api/admin/joueurs` : les comptes, les plus récents d'abord. */
export const ListeJoueursSchema = z.object({
  joueurs: z.array(
    JoueurSchema.extend({
      creeLe: Horodatage,
      /** Voit les jeux réservés aux testeurs (l'admin les voit toujours). */
      testeur: z.boolean(),
      pause: z.boolean(),
      /** Dernière sauvegarde dans un jeu ; null : aucune. */
      vuLe: Horodatage.nullable(),
      /** Niveaux gagnés par id de jeu, comme dans `LigneChampionsSchema`. */
      niveaux: z.record(z.string(), z.number().int().min(0)),
    }),
  ),
});
export type ListeJoueurs = z.infer<typeof ListeJoueursSchema>;

/** `POST /api/admin/joueurs/:pseudo/code-secret` : code temporaire à donner au joueur. */
export const CodeTemporaireSchema = z.object({ codeTemporaire: CodeSecretSchema });
export type CodeTemporaire = z.infer<typeof CodeTemporaireSchema>;
