/**
 * Les défis entre amis (choix de Fabio, 27 décembre 2026) : un joueur envoie son résultat sur un
 * niveau, son ami joue le même niveau avec les mêmes chances, le meilleur score gagne. Le même
 * service pour tous les jeux ; seul le résultat change d'un jeu à l'autre. Popcorn Cannon garde ses
 * duels (cannon.ts). Voir docs/decisions/0020-defis-entre-amis.md.
 */
import { z } from 'zod';
import { AvatarLuSchema } from './avatars';
import { PseudoSchema } from './compte';
import { HerosMetalSchema } from './metal';
import { NIVEAUX_GARDES_MAX } from './jeu';

/** Sans réponse depuis ce temps-là, le défi s'arrête : personne ne perd. */
export const DEFI_JOURS = 3;
/** Taille maximale d'un résultat envoyé (JSON, en octets). */
export const DEFI_MAX_OCTETS = 64 * 1024;
/** Le jeu redit « je suis là » à ce rythme, tant qu'il est à l'écran. */
export const DEFIS_POULS_MS = 30_000;

const Entier = z.number().int().min(0);
const NiveauSchema = z.number().int().min(1).max(NIVEAUX_GARDES_MAX);

/* ---------- Ce que chaque jeu envoie, et ce que l'ami en voit en jouant ---------- */

/** Tricycle : tous les quarts de seconde, où il était (le long de la route, en travers) et ses clients servis. */
export const TRACE_TRICYCLE = { pas: 0.25, max: 1600 } as const;
export const TraceTricycleSchema = z
  .array(
    z.tuple([
      z.number().int().min(0).max(1_000_000),
      z.number().int().min(-100_000).max(100_000),
      z.number().int().min(0).max(999),
    ]),
  )
  .min(1)
  .max(TRACE_TRICYCLE.max);
export type TraceTricycle = z.infer<typeof TraceTricycleSchema>;

/** Pop : les échanges joués, que le serveur rejoue pour compter les points. */
const Case = z.number().int().min(0).max(99);
export const CoupsPopSchema = z
  .array(z.tuple([Case, Case]))
  .min(1)
  .max(400);
export type CoupsPop = z.infer<typeof CoupsPopSchema>;
/** Son score après chaque échange. */
export const TracePopSchema = z.array(Entier).min(1);
export type TracePop = z.infer<typeof TracePopSchema>;

/**
 * Machine : un casse-tête inventé, une ligne par rangée du plateau, solution en place. `.` vide,
 * `#` caisse, `> < ^ v` torche, `j r b` grains, `/ \\` miroir, `p` prisme, `R B` verres.
 */
export const PLATEAU_MACHINE = { largeur: 6, hauteur: 8 } as const;
export const CasseTeteSchema = z
  .array(z.string().regex(/^[.#><^vjrb/\\pRB]{6}$/))
  .length(PLATEAU_MACHINE.hauteur);
export type CasseTete = z.infer<typeof CasseTeteSchema>;

/** Steam : le popcorn qui reste dans l'usine à chaque seconde, puis à la fin. Le score : les secondes. */
export const ReleveSteamSchema = z.array(z.number().int().min(0).max(20)).min(1).max(721);
export type ReleveSteam = z.infer<typeof ReleveSteamSchema>;

/**
 * Farm : qui a couru (sa race et sa graine de robe), et ses gestes `[pas, geste]`, que le serveur
 * rejoue (`packages/game-core/src/piste.ts`). Le nom du cochon d'Inde ne part pas : il est libre.
 */
export const COURSE_GESTES_MAX = 3000;
export const CourseFermeSchema = z.object({
  coureur: z.object({
    type: z.string().regex(/^[a-z]{2,20}$/),
    graine: z.string().regex(/^[\w:-]{1,64}$/),
  }),
  gestes: z
    .array(
      z.tuple([
        z.number().int().min(0).max(7200),
        z
          .number()
          .int()
          .min(0)
          .max(14)
          .refine((g) => (g & 3) !== 3),
      ]),
    )
    .max(COURSE_GESTES_MAX),
});
export type CourseFerme = z.infer<typeof CourseFermeSchema>;

/**
 * Guard : qui attaque, et la case où on l'a posé (cinq rangs de neuf). Puis la défense, geste par
 * geste, que le serveur rejoue : le numéro du pas, le geste et ses deux nombres
 * (`apps/guard/src/regles/defi.ts`).
 */
const EntierCourt = z.number().int().min(0).max(1_000_000);
export const AttaqueGuardSchema = z
  .array(
    z.tuple([
      z.enum(['carotte', 'robot', 'renard', 'pot', 'traineau', 'geante']),
      z.number().int().min(0).max(44),
    ]),
  )
  .min(1)
  .max(20);
export type AttaqueGuard = z.infer<typeof AttaqueGuardSchema>;
export const GestesGuardSchema = z
  .array(
    z.tuple([
      EntierCourt,
      z.union([z.literal(0), z.literal(1), z.literal(2)]),
      EntierCourt,
      EntierCourt,
    ]),
  )
  .max(2000);
export type GestesGuard = z.infer<typeof GestesGuardSchema>;

/**
 * Metal : son héros, ce qu'il lui restait de vie, la durée en pas de jeu, et un relevé tous les dix
 * pas : de combien il a bougé (en largeur, en hauteur), sa pose, les points gagnés
 * (`apps/metal/src/regles/defi.ts`).
 */
export const PASSAGE_METAL_MAX = 3600;
export const PassageMetalSchema = z.object({
  heros: HerosMetalSchema,
  gagne: z.boolean(),
  vie: z.number().int().min(0).max(50),
  t: z.number().int().min(1).max(1_000_000),
  releve: z
    .array(
      z.tuple([
        // Le dernier d'un relevé plein peut porter un niveau entier.
        z.number().int().min(-20_000).max(20_000),
        z.number().int().min(-9999).max(9999),
        z.number().int().min(0).max(1023),
        z.number().int().min(0).max(999_999),
      ]),
    )
    .min(1)
    .max(PASSAGE_METAL_MAX),
});
export type PassageMetal = z.infer<typeof PassageMetalSchema>;

/**
 * `envoi` : ce que le jeu envoie. `trace` : ce que l'ami reçoit. `reponse` : ce que l'ami renvoie,
 * si c'est autre chose qu'un `envoi`. Un jeu de plus = une ligne.
 */
export const DEFIS = {
  tricycle: { envoi: TraceTricycleSchema, trace: TraceTricycleSchema },
  pop: { envoi: CoupsPopSchema, trace: TracePopSchema },
  /** La réponse : le même plateau, résolu ; null, il a demandé la solution. */
  machine: { envoi: CasseTeteSchema, trace: CasseTeteSchema, reponse: CasseTeteSchema.nullable() },
  steam: { envoi: ReleveSteamSchema, trace: ReleveSteamSchema },
  farm: { envoi: CourseFermeSchema, trace: CourseFermeSchema },
  metal: { envoi: PassageMetalSchema, trace: PassageMetalSchema },
  /**
   * En trois fois : j'attaque ; l'ami défend et m'attaque ; je défends (`retour`), et c'est fini.
   */
  guard: {
    envoi: z.object({ attaque: AttaqueGuardSchema }),
    trace: z.object({ attaque: AttaqueGuardSchema, retour: z.boolean() }),
    reponse: z.object({ gestes: GestesGuardSchema, attaque: AttaqueGuardSchema.optional() }),
  },
} as const;
export type JeuDefi = keyof typeof DEFIS;
export const JEUX_DEFIS = Object.keys(DEFIS) as readonly JeuDefi[];
/** Les jeux où le plus petit score gagne : un temps de course. */
const LE_PLUS_PETIT: ReadonlySet<JeuDefi> = new Set(['farm']);
/** Ce score bat-il l'autre ? */
export const batDefi = (jeu: JeuDefi, score: number, autre: number): boolean =>
  LE_PLUS_PETIT.has(jeu) ? score < autre : score > autre;
export type EnvoiDefi<J extends JeuDefi> = z.infer<(typeof DEFIS)[J]['envoi']>;
export type ReponseDefi<J extends JeuDefi> = (typeof DEFIS)[J] extends { reponse: infer R }
  ? z.infer<R>
  : EnvoiDefi<J>;
export type TraceDefi<J extends JeuDefi> = z.infer<(typeof DEFIS)[J]['trace']>;

/* ---------- Les messages ---------- */

/** L'id d'un ami, tel que la base l'écrit. */
export const AmiDefiSchema = z.uuid().toLowerCase();

/** Un ami, et où on en est avec lui. */
export const LigneDefiSchema = z.object({
  id: AmiDefiSchema,
  pseudo: PseudoSchema,
  avatar: AvatarLuSchema,
  /** Il est dans ce jeu en ce moment. */
  la: z.boolean(),
  /** Défis gagnés l'un contre l'autre, dans ce jeu. */
  moi: Entier,
  lui: Entier,
  /** `fini` : il a répondu, et je n'ai pas encore vu le résultat. */
  etat: z.enum(['libre', 'moi', 'lui', 'fini']),
  /** Jours qu'il reste au défi en cours ; 0 : aucun. */
  jours: Entier,
  /** Le défi en cours : son niveau, et le score à battre. */
  niveau: NiveauSchema.nullable(),
  score: Entier.nullable(),
});
export type LigneDefi = z.infer<typeof LigneDefiSchema>;

const MoiDefiSchema = z.object({ pseudo: PseudoSchema, avatar: AvatarLuSchema });
export type MoiDefi = z.infer<typeof MoiDefiSchema>;

/** `GET /api/defis/:jeu` : tous mes amis. Dit aussi que je suis dans ce jeu. */
export const ListeDefisSchema = z.object({
  joueur: MoiDefiSchema,
  amis: z.array(LigneDefiSchema),
});
export type ListeDefis = z.infer<typeof ListeDefisSchema>;

/** `GET /api/defis/:jeu/:ami`, et la réponse de tout ce qui change un défi. */
export const DefiSchema = LigneDefiSchema.extend({
  /** Le combientième défi entre eux. */
  numero: Entier,
  /** Quand c'est à moi : comment il a joué. */
  trace: z.unknown(),
  /** Le dernier défi fini. */
  fin: z.object({ numero: Entier, niveau: NiveauSchema, moi: Entier, lui: Entier }).nullable(),
});
export type Defi = z.infer<typeof DefiSchema>;

/** Comment la base range un défi (colonne `donnees`) : celui en cours, et le dernier fini. */
export const DefiRangeSchema = z.object({
  enCours: z.object({ niveau: NiveauSchema, score: Entier }).nullable(),
  /** Le score de chacun, dans l'ordre de la paire. */
  fin: z.object({ numero: Entier, niveau: NiveauSchema, a: Entier, b: Entier }).nullable(),
});
export type DefiRange = z.infer<typeof DefiRangeSchema>;

/** `POST /api/defis/:jeu/:ami` : je le défie avec ce résultat. */
export const EnvoyerDefiSchema = z.object({ niveau: NiveauSchema, resultat: z.unknown() });
/** `POST /api/defis/:jeu/:ami/reponse` : j'ai joué son défi. */
export const RepondreDefiSchema = z.object({ numero: Entier, resultat: z.unknown() });

/** `GET /api/defis` : ce qui m'attend, dans tous les jeux (duels de Popcorn Cannon compris). */
export const AttenteDefisSchema = z.object({
  defis: z.array(
    z.object({
      /** L'id du jeu. Une page plus vieille ignore ceux qu'elle ne connaît pas. */
      jeu: z.string(),
      id: AmiDefiSchema,
      pseudo: PseudoSchema,
      avatar: AvatarLuSchema,
      etat: z.enum(['moi', 'fini']),
      score: Entier.nullable(),
      /** Quand c'est arrivé, à l'heure du serveur : la bannière fermée revient pour ce qui suit. */
      depuis: Entier.default(0),
    }),
  ),
});
export type AttenteDefi = z.infer<typeof AttenteDefisSchema>['defis'][number];
