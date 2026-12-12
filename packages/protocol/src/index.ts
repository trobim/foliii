import { z } from 'zod';

/** Réponse de GET /api/health. */
export const SanteSchema = z.object({
  ok: z.literal(true),
  jeu: z.literal('Guinea Pig Foliii'),
  version: z.string(),
  env: z.enum(['production', 'preview', 'development']),
});
export type Sante = z.infer<typeof SanteSchema>;

/** Une valeur de besoin, sur 100 (peut être décimale : le temps s'écoule en continu). */
const Sur100 = z.number().min(0).max(100);
/** Un instant, en millisecondes. */
const Instant = z.number().min(0);

/** Un identifiant (cochon d'Inde, type, recette). */
const Id = z.string().min(1);

/** Besoins d'un cochon d'Inde, communs à la v1 et à la v2. */
const Besoins = {
  satiete: Sur100,
  hydratation: Sur100,
  bonheur: Sur100,
  /** 0 = jamais de câlin. */
  dernierCalinLe: Instant,
};

/** Un cochon d'Inde n'est jamais à deux endroits : les ids sont uniques. */
const idsUniques = <T extends { id: string }>(cs: T[]) =>
  new Set(cs.map((c) => c.id)).size === cs.length;
const MESSAGE_IDS = { message: 'Deux cochons d’Inde ont le même id.' };

/** Ferme v1 (J1, Mimou et Poupi) : seulement pour relire une ancienne sauvegarde. */
export const CochonV1Schema = z.object({ id: Id, nom: Id, ...Besoins });
export const FermeV1Schema = z.object({
  version: z.literal(1),
  creeLe: Instant,
  majLe: Instant,
  proprete: Sur100,
  champignons: z.number().int().min(0),
  champignonsMajLe: Instant,
  visites: z.number().int().min(1),
  cochons: z.array(CochonV1Schema).refine(idsUniques, MESSAGE_IDS),
});
export type FermeV1Sauvegardee = z.infer<typeof FermeV1Schema>;

/**
 * Un cochon d'Inde de la ferme (même forme que `Cochon` dans game-core).
 * `type` est un TypeId de packages/content : game-core (`migrerFerme`) vérifie qu'il existe.
 */
export const CochonSchema = z.object({
  id: Id,
  nom: Id,
  ...Besoins,
  type: Id,
  sexe: z.enum(['male', 'femelle']),
  /** Naissance (ms). */
  neLe: Instant,
  /** Ids des deux parents ; absent pour un cochon d'Inde reçu (héros du départ). */
  parents: z.tuple([Id, Id]).optional(),
  /** Repos après une naissance, jusqu'à cet instant (ms). */
  pauseJusquA: Instant.optional(),
  /** Le joueur a choisi ce nom (bouton crayon). */
  nomDonne: z.boolean().optional(),
});

/** Le nid douillet occupé : le duo fait la sieste, les bébés arrivent à `finPrevue`. */
export const NidOccupeSchema = z.object({
  etat: z.literal('occupe'),
  parents: z.tuple([Id, Id]),
  debut: Instant,
  finPrevue: Instant,
  bonusMiniDefi: z.boolean(),
  tresContents: z.boolean(),
  /** Graine du tirage des bébés. */
  graine: z.number().int(),
});

/**
 * Le nid douillet, en 3 états (v3) : `vide` (plat), `prepare` (attend un duo ; doré si
 * `bonusMiniDefi`), `occupe` (sieste en cours).
 */
export const NidSchema = z.discriminatedUnion('etat', [
  z.object({ etat: z.literal('vide') }),
  z.object({
    etat: z.literal('prepare'),
    /** Mini-défi réussi : nid doré, bonus de surprise et chance d'un bébé de plus. */
    bonusMiniDefi: z.boolean(),
    /** Graine du tirage des bébés, gardée jusqu'à l'installation du duo. */
    graine: z.number().int(),
  }),
  NidOccupeSchema,
]);

/** Le carnet : nombre obtenu par type, et clés des recettes découvertes (« a+b »). */
export const CarnetSchema = z.object({
  types: z.record(Id, z.number().int().min(0)),
  recettes: z.array(Id),
});

/** J2+ : un cochon d'Inde en vacances au Pérou et sa carte postale (même forme que `Voyage`). */
export const VoyageSchema = z.object({
  cochonId: Id,
  nom: Id,
  type: Id,
  /** Départ (ms). */
  parti: Instant,
  /** Id d'une carte de CARTES_POSTALES (vérifié par game-core). */
  carte: Id,
  /** Arrivée de la carte (ms), absente tant qu'elle est en route. */
  recueLe: Instant.optional(),
});

/**
 * La ferme sauvegardée, v4 (même forme que `Ferme` dans game-core), pour relire une sauvegarde.
 * Pour une sauvegarde qui peut être une v1 ou une v2, passer d'abord par `migrerFerme` de
 * game-core.
 */
export const FermeSchema = z
  .object({
    version: z.literal(4),
    creeLe: Instant,
    majLe: Instant,
    proprete: Sur100,
    champignons: z.number().int().min(0),
    champignonsMajLe: Instant,
    visites: z.number().int().min(1),
    cochons: z.array(CochonSchema).refine(idsUniques, MESSAGE_IDS),
    carnet: CarnetSchema,
    nid: NidSchema,
    /** Numéro du prochain bébé (id `bebe-N`). */
    prochainId: z.number().int().min(1),
    /** J2+ : vacances au Pérou (v4). */
    voyages: z.array(VoyageSchema),
  })
  .refine(
    (f) =>
      f.nid.etat !== 'occupe' || f.nid.parents.every((id) => f.cochons.some((c) => c.id === id)),
    {
      message: 'Un parent du nid n’est pas dans la ferme.',
    },
  );
export type FermeSauvegardee = z.infer<typeof FermeSchema>;

/**
 * Une action du joueur (même forme que `Action` dans game-core). Les ids et la nourriture sont
 * vérifiés par game-core (`agir`), qui refuse gentiment ou lève une erreur.
 * J2+ : `preparerNid` et `defaireNid` remplacent l'ancienne action `reproduire`.
 */
export const ActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('nourrir'), cochonId: Id, nourriture: Id }),
  z.object({ type: z.literal('eau'), cochonId: Id }),
  z.object({ type: z.literal('calin'), cochonId: Id }),
  z.object({ type: z.literal('nettoyer') }),
  /**
   * Prépare le nid plat après le mini-défi ; `graine` = hasard des bébés. `miniDefiReussi` reste
   * un booléen (compatibilité) mais game-core refuse `false` : ferme inchangée, `nidPasReussi`.
   */
  z.object({
    type: z.literal('preparerNid'),
    miniDefiReussi: z.boolean(),
    graine: z.number().int(),
  }),
  /** Le nid préparé redevient plat (gratuit). */
  z.object({ type: z.literal('defaireNid') }),
  z.object({ type: z.literal('nommer'), cochonId: Id, nom: z.string() }),
  z.object({ type: z.literal('perou'), cochonId: Id }),
]);
export type ActionJoueur = z.infer<typeof ActionSchema>;
