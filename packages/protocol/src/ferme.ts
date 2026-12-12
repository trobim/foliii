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
  /** J3 : gardé à la ferme (cœur cadenas), jamais confié à un villageois. */
  garde: z.boolean().optional(),
  /** Vit au pré des copains (2e enclos, une zone de terrain ; 2 au plus). */
  enclos: z.boolean().optional(),
  /** J5 : pseudo du copain qui l'a offert (fiche « Cadeau de Lulu »). */
  offertPar: z.string().min(1).max(16).optional(),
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

/** J3 : un id de villageois récurrent (VILLAGEOIS de packages/content). */
const VillageoisIdSchema = z.enum(['mamie-rose', 'ines', 'tao', 'marius']);

/** J3 : la commande d'un villageois (bulle dessinée). Race et rareté vérifiées par game-core. */
export const CommandeSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('type'), race: Id }),
  z.object({ type: z.literal('bebe') }),
  z.object({ type: z.literal('tresContent') }),
  z.object({ type: z.literal('rarete'), rarete: Id }),
]);

/** J3 : un villageois qui attend à la barrière. */
export const VillageoisAttenteSchema = z.object({
  id: VillageoisIdSchema,
  arriveLe: Instant,
  commande: CommandeSchema,
});

/** J3 : l'envie en cours d'un cochon d'Inde (sa nourriture préférée, jusqu'à `fin`). */
export const EnvieSchema = z.object({
  cochonId: Id,
  nourriture: Id,
  debut: Instant,
  fin: Instant,
});

/** J3 : le hasard et l'horloge du marché. */
export const EtatMarcheSchema = z.object({
  graine: z.number().int(),
  arrivees: z.number().int().min(0),
  envies: z.number().int().min(0),
  prochaineArriveeLe: Instant,
  prochaineEnvieLe: Instant,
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
 * v6 : une case de la ferme, coin d'un objet. Repère des poses (packages/content, placement.ts) :
 * la grille 8 × 8 de départ va de 0 à 7 ; chaque évolution de la cabane ajoute un anneau, et la
 * ferme de côté T va de −d à 7 + d (d = (T − 8) / 2). Ici, les bornes de la plus grande ferme
 * (14 × 14 : BORNES_GRILLE_MAX, −3 à 10) ; game-core vérifie la taille de chaque ferme.
 */
export const CaseFermeSchema = z.object({
  i: z.number().int().min(-3).max(10),
  j: z.number().int().min(-3).max(10),
});

/** v6 : un objet déplaçable (OBJETS_DEPLACABLES de packages/content). */
export const ObjetIdSchema = z.enum([
  'cabane',
  'foin',
  'gamelle',
  'biberon',
  'mangeoire',
  'abreuvoir',
  'cachetteMaison',
  'cachetteFoin',
  'jouets',
  'tunnel',
  'solDoux',
  'aireJeu',
  'nid',
  'piquou',
  'boite',
]);

/** v6 : orientation d'un objet, en quarts de tour horaires vus de dessus (`Rotation` de content). */
export const RotationSchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

/**
 * v6 : la pose d'un objet (case du coin et rotation). La rotation est facultative à la lecture
 * (v6 d'avant la rotation, encore envoyée par un ancien jeu) : `migrerFerme` de game-core la
 * complète toujours (`rotationDepart`), donc une ferme migrée l'a.
 */
export const PoseSchema = CaseFermeSchema.extend({ rotation: RotationSchema.optional() });

/**
 * v6 : la pose de chaque objet déplaçable, présent ou non. Cases interdites, chevauchements et
 * accès (« physique ») vérifiés par game-core (`migrerFerme`, `verifierPose`).
 * Le nid, Piquou et la boîte (« tout se déplace », 12 décembre 2026) sont facultatifs à la
 * lecture : des fermes v6 sont sauvegardées sans eux. `migrerFerme` les ajoute toujours (pose de
 * départ), donc une ferme migrée les a. La cabane (étape B, 12 décembre 2026) aussi : sans la clé,
 * `migrerFerme` la pose à son départ selon la taille de la ferme (coin du fond à gauche).
 */
export const DispositionSchema = z.object({
  cabane: PoseSchema.optional(),
  foin: PoseSchema,
  gamelle: PoseSchema,
  biberon: PoseSchema,
  mangeoire: PoseSchema,
  abreuvoir: PoseSchema,
  nid: PoseSchema.optional(),
  piquou: PoseSchema.optional(),
  boite: PoseSchema.optional(),
  // J6 : les constructions, facultatives à la lecture comme le nid (ajoutées par migrerFerme).
  cachetteMaison: PoseSchema.optional(),
  cachetteFoin: PoseSchema.optional(),
  jouets: PoseSchema.optional(),
  tunnel: PoseSchema.optional(),
  solDoux: PoseSchema.optional(),
  aireJeu: PoseSchema.optional(),
});

/**
 * Monde plus grand : une case de la grille des zones (ZONES de packages/content, ferme en (0, 0),
 * portée 2). game-core vérifie qu'une zone touche la ferme sans en recouvrir une autre.
 */
export const CaseZoneSchema = z.object({
  colonne: z.number().int().min(-2).max(2),
  rangee: z.number().int().min(-2).max(2),
});

/**
 * Monde plus grand : la case de chaque zone achetable (ZONES_ACHETABLES). Facultatif à la lecture
 * (fermes d'avant les zones) : `migrerFerme` l'ajoute toujours.
 */
export const ZonesSchema = z.object({ enclos: CaseZoneSchema.optional() });

/**
 * La ferme sauvegardée, v6 (même forme que `Ferme` dans game-core), pour relire une sauvegarde.
 * Pour une sauvegarde qui peut être plus ancienne (v1 à v5), passer d'abord par `migrerFerme`
 * de game-core.
 */
export const FermeSchema = z
  .object({
    version: z.literal(6),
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
    /** J2+ : vacances au Pérou (depuis la v4). */
    voyages: z.array(VoyageSchema),
    /** J3 : pièces (jamais négatives). */
    pieces: z.number().int().min(0),
    /** J3 : XP cumulée. */
    xp: z.number().int().min(0),
    /** J3 : achats faits (ids de ACHATS), sans doublon. */
    achats: z.array(Id).refine((a) => new Set(a).size === a.length, {
      message: 'Un achat est en double.',
    }),
    /** J3 : villageois à la barrière, tous différents. */
    villageois: z.array(VillageoisAttenteSchema).refine(idsUniques, {
      message: 'Un villageois est deux fois à la barrière.',
    }),
    envie: EnvieSchema.nullable(),
    /** J3 : quête « premiers pas » en cours (indice dans QUETES) et son avancement. */
    quete: z.object({ index: z.number().int().min(0), progres: z.number().int().min(0) }),
    marche: EtatMarcheSchema,
    /** v6 : où sont posés les objets déplaçables. */
    disposition: DispositionSchema,
    /** Monde plus grand : où sont collées les zones de terrain (facultatif à la lecture). */
    zones: ZonesSchema.optional(),
  })
  .refine(
    (f) =>
      f.nid.etat !== 'occupe' || f.nid.parents.every((id) => f.cochons.some((c) => c.id === id)),
    {
      message: 'Un parent du nid n’est pas dans la ferme.',
    },
  )
  .refine((f) => f.envie === null || f.cochons.some((c) => c.id === f.envie?.cochonId), {
    message: 'L’envie est celle d’un cochon d’Inde absent.',
  });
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
  /** J3 : confier ce cochon d'Inde à ce villageois de la barrière. */
  z.object({ type: z.literal('servirVillageois'), villageoisId: VillageoisIdSchema, cochonId: Id }),
  /** J3 : acheter une amélioration (id de ACHATS, vérifié par game-core). */
  z.object({
    type: z.literal('acheter'),
    achat: z.enum([
      'mangeoire',
      'abreuvoir',
      'cabane',
      'cachetteMaison',
      'cachetteFoin',
      'jouets',
      'tunnel',
      'solDoux',
      'aireJeu',
      'enclos',
      'cabaneEtage',
      'cabaneManoir',
    ]),
    /** Monde plus grand : la case de zone choisie dans la brume (achat d'une zone). */
    zone: CaseZoneSchema.optional(),
  }),
  /** J3 : garder (cœur cadenas) ou ne plus garder. */
  z.object({ type: z.literal('garder'), cochonId: Id, garde: z.boolean() }),
  /** Mettre au pré des copains (2e enclos, une zone) ou l'en faire revenir. */
  z.object({ type: z.literal('enclos'), cochonId: Id, dedans: z.boolean() }),
  /** J3 : récupérer la récompense de la quête finie. */
  z.object({ type: z.literal('recompenseQuete') }),
  /**
   * v6 : poser un objet présent sur une case, tourné de `rotation` (refus gentil si la pose ne va
   * pas : prise, hors grille, ou accès des cochons coupé).
   */
  z.object({
    type: z.literal('deplacerObjet'),
    objet: ObjetIdSchema,
    vers: CaseFermeSchema,
    rotation: RotationSchema,
  }),
  /** Monde plus grand : coller une zone achetée ailleurs autour de la ferme. */
  z.object({ type: z.literal('deplacerZone'), zone: z.enum(['enclos']), vers: CaseZoneSchema }),
]);
export type ActionJoueur = z.infer<typeof ActionSchema>;
