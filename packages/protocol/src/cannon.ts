/**
 * Popcorn Cannon : la progression rangée dans le compte et le classement entre amis. Le jeu et
 * l'API relisent les deux côtés avec ces schémas.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';

/** Taille maximale d'une progression envoyée (JSON, en octets). */
export const CANNON_MAX_OCTETS = 32 * 1024;
/** Les niveaux sont sans fin ; le compte en retient autant (environ 10 Ko). */
export const NIVEAUX_CANNON_MAX = 5000;

const Entier = z.number().int().min(0);
/** Les murs et la puissance n'ont pas de dernier niveau ; ceci arrête seulement une sauvegarde folle. */
const Palier = Entier.max(9999);
/** Arrivé après les premières parties : absent, il vaut zéro. */
const Nouveau = Palier.default(0);
const AmeliorationsSchema = z.object({
  murs: Palier,
  taille: Palier,
  canon: Palier,
  munitions: Palier,
  bouclier: Nouveau,
  cave: Nouveau,
  reparation: Nouveau,
  ventilateur: Nouveau,
  canons: Nouveau,
  vigie: Nouveau,
  boulet: Nouveau,
  mortier: Nouveau,
  grappe: Nouveau,
  foreuse: Nouveau,
  rebond: Nouveau,
  fusee: Nouveau,
  guide: Nouveau,
  popcorn: Nouveau,
  chocolat: Nouveau,
  mimou: Nouveau,
  poupi: Nouveau,
});
/** L'habillage d'un château : six choix chacun. */
const Choix = Entier.max(5).default(0);
export const StyleCannonSchema = z.object({
  drapeau: Choix,
  toit: Choix,
  murs: Choix,
  canon: Choix,
});
export type StyleCannon = z.infer<typeof StyleCannonSchema>;
const EquipeSchema = z
  .array(z.enum(['popcorn', 'chocolat', 'mimou', 'poupi']))
  .min(1)
  .max(2)
  .refine((e) => new Set(e).size === e.length);

export const ProgressionCannonSchema = z.object({
  version: z.literal(1),
  /** Étoiles (1 à 3) des niveaux gagnés, dans l'ordre. */
  etoiles: z.array(z.number().int().min(1).max(3)).max(NIVEAUX_CANNON_MAX).readonly(),
  /** Toutes les pièces gagnées depuis le début ; ce qui reste se déduit des achats. */
  gagnees: Entier.max(1e9),
  ameliorations: AmeliorationsSchema,
  style: StyleCannonSchema.prefault({}),
  /** Les habillages achetés (les trois premiers de chaque sorte sont offerts). */
  styles: z
    .array(z.string().regex(/^(drapeau|toit|murs|canon)-[345]$/))
    .max(12)
    .default([]),
  equipe: EquipeSchema,
  /** Le numéro du dernier cadeau du jour reçu : une seule fois, quel que soit l'appareil. */
  cadeau: Entier.default(0),
});
export type ProgressionCannon = z.infer<typeof ProgressionCannonSchema>;

/** Toutes les étoiles gagnées : ce que compte le classement. */
export const pointsCannon = (p: ProgressionCannon): number => p.etoiles.reduce((a, b) => a + b, 0);

/**
 * Deux progressions du même joueur (deux appareils) : le meilleur de chacune, donc jamais de
 * conflit à régler. L'équipe et l'habillage sont ceux de `recente`.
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
    ameliorations: AmeliorationsSchema.parse(
      Object.fromEntries(AmeliorationsSchema.keyof().options.map((q) => [q, Math.max(a[q], b[q])])),
    ),
    style: recente.style,
    styles: [...new Set([...autre.styles, ...recente.styles])].sort(),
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
  avatar: AvatarLuSchema,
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

/* ---------- Les duels entre amis ---------- */

/** Sans tir pendant ce temps, le duel s'arrête et personne ne perd. */
export const DUEL_CANNON_JOURS = 3;

/** Un tir. Les règles du jeu (apps/cannon/src/regles) disent s'il est permis. */
export const TirCannonSchema = z.object({
  sorte: z.enum(['boulet', 'mortier', 'foreuse', 'grappe', 'fusee', 'rebond', 'guide']),
  angle: z.number().min(-2).max(2),
  force: z.number().min(0).max(1),
  /** Le toucher qui guide le piment, tant de soixantièmes de seconde après le tir. */
  touche: z
    .object({
      pas: Entier.max(3600),
      x: z.number().min(-1000).max(1000),
      y: z.number().min(-1000).max(1000),
    })
    .optional(),
});
export type TirCannon = z.infer<typeof TirCannonSchema>;

/** De quoi rejouer un duel depuis le début. */
export const DonneesDuelCannonSchema = z.object({
  graine: Entier,
  /** Les deux du camp 0 (qui commence), puis ceux du camp 1. */
  equipes: z.tuple([EquipeSchema, EquipeSchema]),
  tirs: z.array(TirCannonSchema),
  /** Leurs châteaux, dans le même ordre : ça ne change que le dessin. */
  styles: z.tuple([StyleCannonSchema, StyleCannonSchema]).optional(),
});
export type DonneesDuelCannon = z.infer<typeof DonneesDuelCannonSchema>;
const AvecPremierSchema = DonneesDuelCannonSchema.extend({
  /** Qui a commencé : le camp 0. */
  premier: z.uuid(),
});
/** Tel que la base le garde. */
export const DuelRangeCannonSchema = AvecPremierSchema.extend({
  /** Un duel fini que l'autre n'a pas encore vu, quand la revanche a déjà commencé. */
  fin: AvecPremierSchema.optional(),
});
export type DuelRangeCannon = z.infer<typeof DuelRangeCannonSchema>;
/** L'ami, dans l'adresse. */
export const AmiDuelSchema = z.uuid().toLowerCase();
/** Le même, vu par un des deux joueurs. */
const DuelAJouerSchema = DonneesDuelCannonSchema.extend({
  camp: z.union([z.literal(0), z.literal(1)]),
});
export type DuelAJouerCannon = z.infer<typeof DuelAJouerSchema>;

export const LigneDuelCannonSchema = z.object({
  /** L'ami. */
  id: z.uuid(),
  pseudo: PseudoSchema,
  /** Duels gagnés contre lui, et par lui. */
  moi: Entier,
  lui: Entier,
  /** À moi de tirer, à lui, une fin que je n'ai pas encore vue, ou rien en cours. */
  etat: z.enum(['moi', 'lui', 'fini', 'libre']),
  /** Ce qui s'est passé juste avant mon tour. */
  dernier: z.enum(['debut', 'defi', 'touche', 'rate', 'rejoue']),
  /** Où il est dans le jeu en ce moment (`duel` : pris par quelqu'un d'autre) ; null : pas là. */
  ici: z.enum(['menu', 'niveau', 'duel']).nullable().default(null),
});
export type LigneDuelCannon = z.infer<typeof LigneDuelCannonSchema>;

/** GET /api/cannon/duels : tous mes amis. */
export const DuelsCannonSchema = z.object({ duels: z.array(LigneDuelCannonSchema) });

/**
 * GET ou POST /api/cannon/duels/:ami (POST : le défier, ou retrouver le duel en cours),
 * POST /api/cannon/duels/:ami/tirs et /vu. Erreurs : `pasAmis`, `partieInvalide`, `conflit`.
 */
export const DuelCannonSchema = LigneDuelCannonSchema.extend({
  /** Les règles avec lesquelles il se joue (VERSION_DUEL du jeu). */
  version: Entier,
  /** Le combientième entre ces deux amis ; 0 : jamais joué. */
  numero: Entier,
  /** Le duel en cours, ou celui qui vient de finir. */
  duel: DuelAJouerSchema.nullable(),
  /** Une fin pas encore vue, à montrer avant. */
  fin: DuelAJouerSchema.nullable(),
});
export type DuelCannon = z.infer<typeof DuelCannonSchema>;

/** POST /api/cannon/duels/:ami/tirs. `rang` : le nombre de tirs déjà faits, les deux joueurs ensemble. */
export const TirerCannonSchema = z.object({ numero: Entier, rang: Entier, tir: TirCannonSchema });

/* ---------- En direct ---------- */

/** Où est le joueur : un menu, un niveau, la salle d'attente ou un duel (avec `avec`). */
export const LieuCannonSchema = z.enum(['menu', 'niveau', 'salle', 'duel']);
export type LieuCannon = z.infer<typeof LieuCannonSchema>;
/** Sa visée, montrée à l'ami pendant qu'il la règle. */
export const ViseeCannonSchema = TirCannonSchema.omit({ touche: true });
export type ViseeCannon = z.infer<typeof ViseeCannonSchema>;

/** POST /api/cannon/pouls : « je suis là », répété tant que le jeu est à l'écran. */
export const PoulsCannonSchema = z.object({
  ou: LieuCannonSchema,
  avec: AmiDuelSchema.nullable(),
  /** L'ami à qui je viens de dire « plus tard ». */
  refus: AmiDuelSchema.nullable(),
  visee: ViseeCannonSchema.nullable(),
  /** Le duel tel que je le connais : la réponse ne le redonne que s'il a changé. */
  connu: z.object({ numero: Entier, tirs: Entier }).nullable(),
});
export type PoulsCannon = z.infer<typeof PoulsCannonSchema>;

export const NouvellesCannonSchema = z.object({
  /** Un ami m'attend dans la salle. */
  invite: z.object({ id: z.uuid(), pseudo: PseudoSchema }).nullable(),
  /** Celui avec qui je suis ; null : je ne suis avec personne. */
  lui: z
    .object({
      /** null : il n'est pas dans le jeu. */
      ou: LieuCannonSchema.nullable(),
      /** Il est avec moi, dans la salle ou devant notre duel. */
      la: z.boolean(),
      refuse: z.boolean(),
      visee: ViseeCannonSchema.nullable(),
      /** Ses deux héros, dans la salle seulement. */
      equipe: EquipeSchema.nullable(),
    })
    .nullable(),
  duel: DuelCannonSchema.nullable(),
});
export type NouvellesCannon = z.infer<typeof NouvellesCannonSchema>;
