import { z } from 'zod';

/** REGLES_QUETES_DU_JOUR.parJour au plus (marge pour un réglage futur). */
const QUETES_DU_JOUR_MAX = 5;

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
  /** Bébé grand plus tôt, grâce à la mangeoire améliorée (facultatif). */
  adulteLe: Instant.optional(),
  /** Ids des deux parents ; absent pour un cochon d'Inde reçu (héros du départ). */
  parents: z.tuple([Id, Id]).optional(),
  /** Repos après une naissance, jusqu'à cet instant (ms). */
  pauseJusquA: Instant.optional(),
  /** Le joueur a choisi ce nom (bouton crayon). */
  nomDonne: z.boolean().optional(),
  /** J3 : gardé à la ferme (cœur cadenas), jamais confié à un villageois. */
  garde: z.boolean().optional(),
  // `enclos` (« 2 copains au pré », PR 93) est abandonné : une vieille sauvegarde qui l'a passe
  // toujours (zod retire le champ), et `migrerFerme` l'ignore.
  /** J5 : pseudo du copain qui l'a offert (fiche « Cadeau de Lulu »). */
  offertPar: z.string().min(1).max(16).optional(),
  /** J7 : adopté dans ce monde (fiche « Adopté au Mont Givre ») ; pas un héros. */
  adopteAu: z.enum(['neige', 'volcan', 'espace', 'jungle']).optional(),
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

/**
 * J3 : l'envie en cours d'un cochon d'Inde (le foin ou une sorte du garde-manger, jusqu'à `fin`).
 * La sorte est vérifiée par game-core (`migrerFerme` oublie une envie inconnue).
 */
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
 * ferme de côté T va de −d à 7 + d (d = (T − 8) / 2) ; chaque extension ajoute une bande de 4 sur
 * un côté. Ici, les bornes de la plus grande ferme avec toutes ses bandes (BORNES_POSES_MAX de
 * packages/content, −7 à 14) ; game-core vérifie la forme de chaque ferme.
 */
export const CaseFermeSchema = z.object({
  i: z.number().int().min(-7).max(14),
  j: z.number().int().min(-7).max(14),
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
  'fontaine',
  'grandeRoue',
  'serre',
  'nid',
  'nid2',
  'nid3',
  'nid4',
  'parcelle1',
  'parcelle2',
  'parcelle3',
  'parcelle4',
  'parcelle5',
  'parcelle6',
  'arbre1',
  'arbre2',
  'arbre3',
  'piquou',
  'boite',
  'course',
  // Petites plantes du décor (PlanteId), déplaçables (19 décembre 2026).
  'fleur1',
  'fleur2',
  'fleur3',
  'fleur4',
  'fleur5',
  'fleur6',
  'buisson1',
  'buisson2',
  'buisson3',
  'buisson4',
  'champignons1',
  'champignons2',
  'champignons3',
  'champignons4',
  // Plantations payantes (19 décembre 2026) : le garde-manger et les petits pots.
  'gardeManger',
  'pot1',
  'pot2',
  'pot3',
  'pot4',
  'pot5',
  'pot6',
]);

/**
 * Mini-jeu « La course » : `jour` (numéro du jour de Zurich) et les courses déjà récompensées ce
 * jour-là ; `meilleure` : la meilleure place (1 à 4), `null` tant qu'on n'a pas couru.
 */
export const EtatCourseSchema = z.object({
  jour: z.number().int().min(0),
  payees: z.number().int().min(0),
  meilleure: z.number().int().min(1).max(4).nullable(),
});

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
  /** Extensions : le nid de chaque extension (jardin, potager, verger), facultatif à la lecture. */
  nid2: PoseSchema.optional(),
  nid3: PoseSchema.optional(),
  nid4: PoseSchema.optional(),
  parcelle1: PoseSchema.optional(),
  parcelle2: PoseSchema.optional(),
  parcelle3: PoseSchema.optional(),
  parcelle4: PoseSchema.optional(),
  parcelle5: PoseSchema.optional(),
  parcelle6: PoseSchema.optional(),
  arbre1: PoseSchema.optional(),
  arbre2: PoseSchema.optional(),
  arbre3: PoseSchema.optional(),
  piquou: PoseSchema.optional(),
  boite: PoseSchema.optional(),
  /** Mini-jeu : l'arche de départ de la course, facultative à la lecture. */
  course: PoseSchema.optional(),
  // J6 : les constructions, facultatives à la lecture comme le nid (ajoutées par migrerFerme).
  cachetteMaison: PoseSchema.optional(),
  cachetteFoin: PoseSchema.optional(),
  jouets: PoseSchema.optional(),
  tunnel: PoseSchema.optional(),
  solDoux: PoseSchema.optional(),
  aireJeu: PoseSchema.optional(),
  fontaine: PoseSchema.optional(),
  grandeRoue: PoseSchema.optional(),
  serre: PoseSchema.optional(),
  // Petites plantes du décor (19 décembre 2026), facultatives à la lecture (ajoutées par migrerFerme).
  fleur1: PoseSchema.optional(),
  fleur2: PoseSchema.optional(),
  fleur3: PoseSchema.optional(),
  fleur4: PoseSchema.optional(),
  fleur5: PoseSchema.optional(),
  fleur6: PoseSchema.optional(),
  buisson1: PoseSchema.optional(),
  buisson2: PoseSchema.optional(),
  buisson3: PoseSchema.optional(),
  buisson4: PoseSchema.optional(),
  champignons1: PoseSchema.optional(),
  champignons2: PoseSchema.optional(),
  champignons3: PoseSchema.optional(),
  champignons4: PoseSchema.optional(),
  // Garde-manger et petits pots (19 décembre 2026), facultatifs à la lecture (posés par migrerFerme).
  gardeManger: PoseSchema.optional(),
  pot1: PoseSchema.optional(),
  pot2: PoseSchema.optional(),
  pot3: PoseSchema.optional(),
  pot4: PoseSchema.optional(),
  pot5: PoseSchema.optional(),
  pot6: PoseSchema.optional(),
});

/** Maison en modules : une sorte de module (SORTES_MODULES de packages/content). */
export const SorteModuleSchema = z.enum(['dormir', 'manger', 'jouer', 'tunnel']);

/** Maison : un étage (1 = au sol, 3 au plus : ETAGES_MAISON.max de packages/content). */
export const EtageMaisonSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);

/**
 * Maison : un module posé (coin aux plus petits i et j, étage). `offert` : posé avec un module
 * offert. Forme de la maison (support, liaison, place au sol) vérifiée par game-core.
 */
export const ModuleMaisonSchema = CaseFermeSchema.extend({
  id: Id,
  sorte: SorteModuleSchema,
  etage: EtageMaisonSchema,
  offert: z.literal(true).optional(),
});

/** Maison en modules (19 décembre 2026) : 1 cabane + au plus 17 pièces et 4 tunnels (marge). */
const MODULES_MAISON_MAX = 32;

/**
 * Maison en modules : les modules posés (ids uniques) et les modules offerts qui restent.
 * Facultative, sans changement de version : absente = ancien joueur (`modulesOfferts`).
 */
export const MaisonSchema = z.object({
  modules: z
    .array(ModuleMaisonSchema)
    .max(MODULES_MAISON_MAX)
    .refine(idsUniques, { message: 'Deux modules ont le même id.' }),
  offerts: z.number().int().min(0).optional(),
});

/**
 * Obsolète (PR 93, « monde plus grand ») : une case de la grille des zones. Lu seulement, pour
 * qu'une ancienne sauvegarde garde le côté de son pré : `migrerFerme` le change en extension.
 */
export const CaseZoneSchema = z.object({
  colonne: z.number().int().min(-2).max(2),
  rangee: z.number().int().min(-2).max(2),
});

/** Obsolète (PR 93) : les zones d'une ancienne sauvegarde, lues seulement (voir `extensions`). */
export const ZonesSchema = z.object({ enclos: CaseZoneSchema.optional() });

/** Un côté de la ferme (CoteFerme de packages/content). */
export const CoteFermeSchema = z.enum(['gauche', 'arriere', 'droite', 'avant']);

/**
 * Extensions (13 décembre 2026) : le côté de chaque extension achetée (EXTENSIONS_ACHETABLES de
 * packages/content). Facultatif à la lecture : `migrerFerme` le complète toujours.
 */
export const ExtensionsSchema = z.object({
  enclos: z.object({ cote: CoteFermeSchema }).optional(),
  potager: z.object({ cote: CoteFermeSchema }).optional(),
  verger: z.object({ cote: CoteFermeSchema }).optional(),
});

/** Réserve : au plus autant d'objets qu'il y a d'objets déplaçables (marge). */
const RESERVE_MAX = 64;

/** Un nid (NIDS de packages/content). */
export const NidIdSchema = z.enum(['nid', 'nid2', 'nid3', 'nid4']);

/** Ids de QUETES_DU_JOUR (packages/content/src/quetesDuJour.ts), recopiés ; un test de game-core les compare. */
export const QueteDuJourIdSchema = z.enum([
  'repas',
  'calins',
  'menage',
  'nid',
  'bebe',
  'villageois',
  'envies',
]);

/** Les quêtes du jour : le jour `AAAA-MM-JJ` et ses quêtes (3 au plus, toutes différentes). */
export const QuetesDuJourSchema = z.object({
  jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  quetes: z
    .array(
      z.object({
        id: QueteDuJourIdSchema,
        progres: z.number().int().min(0),
        recue: z.boolean(),
      }),
    )
    .max(QUETES_DU_JOUR_MAX)
    .refine((q) => new Set(q.map((x) => x.id)).size === q.length, {
      message: 'Une quête du jour est en double.',
    }),
});

/**
 * Extensions : l'état des nids en plus (le 1er nid reste `nid`). Facultatif à la lecture :
 * `migrerFerme` le complète toujours.
 */
export const NidsEnPlusSchema = z.object({
  nid2: NidSchema.optional(),
  nid3: NidSchema.optional(),
  nid4: NidSchema.optional(),
});

/*
 * Potager, verger, petits pots et garde-manger (15 et 19 décembre 2026). Bornes recopiées de
 * packages/content (cultures.ts, placement.ts) ; un test de game-core les compare : 6 parcelles
 * (PARCELLES_POTAGER), 3 arbres (EMPLACEMENTS_VERGER), 6 petits pots (POTS). Le stock d'une sorte
 * a une borne large (`stockMax`, bien au-dessus de la plus grande capacité du garde-manger) :
 * game-core vérifie la vraie capacité.
 */

/** Un légume du potager (LEGUMES de packages/content). */
export const LegumeIdSchema = z.enum(['carotte', 'salade', 'pissenlit']);
/** Un arbre du verger (ARBRES). */
export const ArbreIdSchema = z.enum(['pommier', 'poirier', 'cerisier']);
/** Une récolte : un légume du potager ou un fruit du verger (RecolteId). */
export const RecolteIdSchema = z.enum([
  'carotte',
  'salade',
  'pissenlit',
  'pomme',
  'poire',
  'cerise',
]);
/** Une sorte du garde-manger (SORTES_STOCK) : les granulés et les récoltes. */
export const SorteStockSchema = z.enum([
  'granules',
  'carotte',
  'salade',
  'pissenlit',
  'pomme',
  'poire',
  'cerise',
]);
/** Un petit pot (POTS de packages/content). */
export const PotIdSchema = z.enum(['pot1', 'pot2', 'pot3', 'pot4', 'pot5', 'pot6']);

/**
 * Coin des aventures : colonne de la place des cristaux et de la course dans la bande derrière
 * l'enclos (AVENTURES.colonneMax de packages/content, vérifié par un test).
 */
export const COLONNE_AVENTURE_MAX = 40;
const ColonneAventureSchema = z.number().int().min(0).max(COLONNE_AVENTURE_MAX);
export const AventuresSchema = z.object({
  place: ColonneAventureSchema,
  course: ColonneAventureSchema,
});

/**
 * Nombre de parcelles du potager, d'emplacements du verger, de petits pots ; borne large du stock
 * d'une sorte ; `panierMax` : stock maximal d'une récolte dans l'ancien panier (`recoltes`,
 * relu seulement).
 */
export const BORNES_CULTURES = {
  parcelles: 6,
  arbres: 3,
  pots: 6,
  stockMax: 1000,
  panierMax: 20,
} as const;

/** Une parcelle ou un petit pot planté (vide : `null`). */
export const SemisSchema = z.object({
  legume: LegumeIdSchema,
  planteLe: Instant,
  /** Récolte prête plus tôt, grâce à l'abreuvoir amélioré (facultatif). */
  pretLe: Instant.optional(),
});

/** Un arbre planté (vide : `null`). */
export const ArbrePlanteSchema = z.object({
  arbre: ArbreIdSchema,
  planteLe: Instant,
  /** Base du compte des fruits (ms). */
  fruitsDepuis: Instant,
});

/** Obsolète (19 décembre 2026) : l'ancien panier, de 0 à `panierMax` par récolte, relu seulement. */
const Panier = z.number().int().min(0).max(BORNES_CULTURES.panierMax).optional();
export const RecoltesSchema = z.object({
  carotte: Panier,
  salade: Panier,
  pissenlit: Panier,
  pomme: Panier,
  poire: Panier,
  cerise: Panier,
});

/** Le garde-manger : un stock entier par sorte, de 0 à `BORNES_CULTURES.stockMax`. */
const Stock = z.number().int().min(0).max(BORNES_CULTURES.stockMax).optional();
export const StockSchema = z.object({
  granules: Stock,
  carotte: Stock,
  salade: Stock,
  pissenlit: Stock,
  pomme: Stock,
  poire: Stock,
  cerise: Stock,
});

/** Les petits pots présents et leur plante (`null` : pot vide). */
const Pot = SemisSchema.nullable().optional();
export const PotsSchema = z.object({
  pot1: Pot,
  pot2: Pot,
  pot3: Pot,
  pot4: Pot,
  pot5: Pot,
  pot6: Pot,
});

/* ---------- J7 : le Mont Givre (monde Neige) ---------- */

/** Bornes larges (marge pour un réglage futur) : game-core vérifie les vraies (NEIGE). */
const NEIGE_MAX = { givre: 8, flocons: 20, adoptions: 10 };

/** Les gestes de gentillesse (GESTES de packages/content), recopiés ; un test les compare. */
export const GesteSchema = z.enum(['parler', 'offrir', 'attendre']);

/** Le caractère d'un Givre sauvage (HUMEURS_GIVRE de packages/content), recopié. */
export const HumeurGivreSchema = z.enum(['timide', 'curieux', 'gourmand']);

/** J7 : un Givre sauvage de l'île (même forme que `GivreSauvage` dans game-core). */
export const GivreSauvageSchema = z.object({
  /** `givre-N` : aussi la graine de sa robe, puis l'id du cochon d'Inde adopté. */
  id: Id,
  nom: Id,
  humeur: HumeurGivreSchema,
  sexe: z.enum(['male', 'femelle']),
  confiance: z.number().int().min(0).max(NEIGE_MAX.flocons),
  dernierGeste: GesteSchema.nullable(),
});

/**
 * J7 : le Mont Givre (même forme que `EtatNeige` dans game-core). Facultatif à la lecture :
 * `migrerFerme` le complète toujours (île neuve, stock plein, Poupi caché).
 */
export const NeigeSchema = z.object({
  graine: z.number().int(),
  prochainGivre: z.number().int().min(1),
  givre: z.array(GivreSauvageSchema).max(NEIGE_MAX.givre).refine(idsUniques, {
    message: 'Un Givre sauvage est en double.',
  }),
  adoptions: z.number().int().min(0).max(NEIGE_MAX.adoptions),
  adoptionsMajLe: Instant,
  givreAdoptes: z.number().int().min(0),
  poupi: z.object({
    retrouve: z.boolean(),
    confiance: z.number().int().min(0).max(NEIGE_MAX.flocons),
    dernierGeste: GesteSchema.nullable(),
  }),
});

/* ---------- Les mondes d'après la Neige (Volcan…) ---------- */

/** Les mondes ouverts (MONDES_AVENTURE_IDS de packages/content), recopiés ; un test les compare. */
export const MondeAventureSchema = z.enum(['volcan', 'jungle', 'espace']);

/** Un monde (même forme que `EtatMonde` dans game-core, qui vérifie les vraies bornes). */
export const EtatMondeSchema = z.object({
  graine: z.number().int(),
  prochain: z.number().int().min(1),
  sauvages: z
    .array(
      z.object({
        id: Id,
        nom: Id,
        sexe: z.enum(['male', 'femelle']),
        confiance: z.number().int().min(0).max(20),
      }),
    )
    .max(8)
    .refine(idsUniques, { message: 'Un cochon d’Inde sauvage est en double.' }),
  adoptions: z.number().int().min(0).max(10),
  adoptionsMajLe: Instant,
  adoptes: z.number().int().min(0),
  heros: z.object({ gagne: z.boolean(), retrouve: z.boolean() }),
});

/** Les mondes déjà visités (facultatif : un monde n'y entre qu'à la première action). */
export const MondesSchema = z.object({
  volcan: EtatMondeSchema.optional(),
  jungle: EtatMondeSchema.optional(),
  espace: EtatMondeSchema.optional(),
});

/**
 * Cache-cache avec Chocolat : parties gagnées et payées ce jour-là (AAAA-MM-JJ, jour de Zurich).
 * Facultatif (pas de changement de version) : absent tant qu'aucune partie n'a été payée.
 */
export const CompteurCacheCacheSchema = z.object({
  jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  parties: z.number().int().min(0),
});

/**
 * Tutoriel : étapes des premiers pas (ETAPES_TUTO_IDS de packages/content), recopiées, puis
 * `propose` (ancienne ferme : Piquou propose un petit tour une fois) et `fini`. Un test de
 * game-core les compare au contenu.
 */
export const EtapeTutoSchema = z.enum([
  'bienvenue',
  'camera',
  'nourrir',
  'boire',
  'nettoyer',
  'nid',
  'carnet',
  'villageois',
  'achat',
  'propose',
  'fini',
]);

/** Ids des cartes « Nouveau ! » (NOUVEAUTES_IDS de packages/content), recopiés. */
export const IdNouveauSchema = z.enum([
  'envie',
  'cacheCache',
  'course',
  'cabane',
  'construire',
  'jardin',
  'potager',
  'verger',
  'copains',
  'perou',
  'neige',
  'volcan',
  'jungle',
  'espace',
]);

/**
 * Tutoriel : l'étape en cours et les cartes « Nouveau ! » déjà vues (sans doublon). Facultatif à
 * la lecture : une ferme sans ce champ (ancienne) le reçoit de `migrerFerme` (`propose`).
 */
export const TutoSchema = z.object({
  etape: EtapeTutoSchema,
  vus: z.array(IdNouveauSchema).refine((v) => new Set(v).size === v.length, {
    message: 'Une carte « Nouveau ! » est en double.',
  }),
});

/** Tous les nids d'une ferme sauvegardée (le 1er, puis ceux en plus). */
const nidsDe = (f: {
  nid: z.infer<typeof NidSchema>;
  nidsEnPlus?: z.infer<typeof NidsEnPlusSchema> | undefined;
}) => [f.nid, ...Object.values(f.nidsEnPlus ?? {})];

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
    /** Obsolète (PR 93) : lu seulement, `migrerFerme` le change en `extensions`. */
    zones: ZonesSchema.optional(),
    /** Extensions : le côté de chaque bande achetée (facultatif à la lecture). */
    extensions: ExtensionsSchema.optional(),
    /** Extensions : les nids en plus (facultatif à la lecture). */
    nidsEnPlus: NidsEnPlusSchema.optional(),
    /** Potager : une case par parcelle si acheté (facultatif à la lecture). */
    potager: z.array(SemisSchema.nullable()).max(BORNES_CULTURES.parcelles).optional(),
    /** Verger : une case par emplacement d'arbre si acheté (facultatif à la lecture). */
    verger: z.array(ArbrePlanteSchema.nullable()).max(BORNES_CULTURES.arbres).optional(),
    /** Obsolète : l'ancien panier, lu seulement (`migrerFerme` le verse dans `stock`). */
    recoltes: RecoltesSchema.optional(),
    /** Le garde-manger (facultatif à la lecture ; absent : ancienne ferme, cadeau de migration). */
    stock: StockSchema.optional(),
    /** Les petits pots présents (facultatif à la lecture). */
    pots: PotsSchema.optional(),
    /** Serre à champignons : depuis quand ils poussent (facultatif). */
    serre: z.object({ depuis: Instant }).optional(),
    /** Jour (AAAA-MM-JJ) du dernier sac de granulés offert (facultatif). */
    granulesOffertsLe: z.string().max(10).optional(),
    /** J7 : le Mont Givre (facultatif à la lecture). */
    neige: NeigeSchema.optional(),
    /** Mondes d'après la Neige (facultatif, sans changement de version). */
    mondes: MondesSchema.optional(),
    /** Cache-cache : le compteur du jour (facultatif). */
    cacheCache: CompteurCacheCacheSchema.optional(),
    /** Quêtes du jour (facultatif ; `null` avant la fin des premiers pas). */
    quetesDuJour: QuetesDuJourSchema.nullable().optional(),
    /** Plus haut niveau dont le cadeau de Piquou est donné (facultatif). */
    cadeauxNiveau: z.number().int().min(1).optional(),
    /** Numéro du dernier cadeau du jour reçu (facultatif). */
    cadeauJour: z.number().int().min(1).optional(),
    /** Numéro de la dernière lettre de l'admin dont le cadeau est reçu (facultatif). */
    derniereLettre: z.number().int().min(1).optional(),
    /** Mini-jeu « La course » : prix du jour et meilleure place (facultatif à la lecture). */
    course: EtatCourseSchema.optional(),
    /** Maison en modules (facultative, sans changement de version). */
    maison: MaisonSchema.optional(),
    /** Tutoriel : étape des premiers pas et cartes « Nouveau ! » vues (facultatif à la lecture). */
    tuto: TutoSchema.optional(),
    /** Coin des aventures : où glissent la place des cristaux et la course (facultatif). */
    aventures: AventuresSchema.optional(),
    /**
     * Réserve (19 décembre 2026) : les objets rangés par un appui long, sans doublon (facultatif,
     * sans changement de version : absent = vide). Lesquels ont le droit d'y être (GESTES_OBJETS)
     * et l'achat d'un objet acheté : vérifiés par game-core (`migrerFerme`).
     */
    reserve: z
      .array(ObjetIdSchema)
      .max(RESERVE_MAX)
      .refine((r) => new Set(r).size === r.length, {
        message: 'Un objet est deux fois dans la réserve.',
      })
      .optional(),
  })
  .refine(
    (f) =>
      nidsDe(f).every(
        (n) => n?.etat !== 'occupe' || n.parents.every((id) => f.cochons.some((c) => c.id === id)),
      ),
    {
      message: 'Un parent du nid n’est pas dans la ferme.',
    },
  )
  .refine(
    (f) => {
      const parents = nidsDe(f).flatMap((n) => (n?.etat === 'occupe' ? n.parents : []));
      return new Set(parents).size === parents.length;
    },
    { message: 'Un cochon d’Inde est dans deux nids.' },
  )
  .refine((f) => f.envie === null || f.cochons.some((c) => c.id === f.envie?.cochonId), {
    message: 'L’envie est celle d’un cochon d’Inde absent.',
  })
  .refine((f) => (f.neige?.givre ?? []).every((g) => !f.cochons.some((c) => c.id === g.id)), {
    message: 'Un Givre est à la fois sur l’île et à la ferme.',
  })
  .refine(
    (f) =>
      Object.values(f.mondes ?? {}).every((m) =>
        (m?.sauvages ?? []).every((s) => !f.cochons.some((c) => c.id === s.id)),
      ),
    { message: 'Un cochon d’Inde est à la fois dans un monde et à la ferme.' },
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
    /** Extensions : quel nid (absent : le 1er, pour les anciens jeux). */
    nid: NidIdSchema.optional(),
  }),
  /** Le nid préparé redevient plat (gratuit). `nid` : quel nid (absent : le 1er). */
  z.object({ type: z.literal('defaireNid'), nid: NidIdSchema.optional() }),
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
      'fontaine',
      'grandeRoue',
      'serre',
      'enclos',
      'cabaneEtage',
      'potager',
      'cabaneManoir',
      'verger',
      'pot3',
      'pot4',
      'pot5',
      'pot6',
      'gardeManger2',
      'gardeManger3',
      'gardeManger4',
      'gardeManger5',
      'abreuvoir3',
      'abreuvoir4',
      'abreuvoir5',
      'mangeoire3',
      'mangeoire4',
      'mangeoire5',
    ]),
    /**
     * Extensions : le côté choisi sur un panneau (absent : le premier côté libre). Un ancien jeu
     * envoie `zone` à la place : zod le retire.
     */
    cote: CoteFermeSchema.optional(),
  }),
  /** J3 : garder (cœur cadenas) ou ne plus garder. */
  z.object({ type: z.literal('garder'), cochonId: Id, garde: z.boolean() }),
  /** J3 : récupérer la récompense de la quête finie. */
  z.object({ type: z.literal('recompenseQuete') }),
  /** Récupérer la récompense d'une quête du jour finie. */
  z.object({ type: z.literal('recompenseQueteDuJour'), quete: QueteDuJourIdSchema }),
  /** Mini-jeu : la course est finie à cette place (1 à 4) ; game-core calcule le prix. */
  z.object({ type: z.literal('finirCourse'), place: z.number().int().min(1).max(4) }),
  /** Coin des aventures : poser la place des cristaux et la course (game-core vérifie). */
  z.object({
    type: z.literal('deplacerAventure'),
    place: ColonneAventureSchema,
    course: ColonneAventureSchema,
  }),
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
  /**
   * Maison : poser un module (coin aux plus petits i et j) à cet étage. game-core vérifie toutes
   * les règles (niveau, pièces, place au sol, support, liaison) et refuse gentiment.
   */
  z.object({
    type: z.literal('poserModule'),
    sorte: SorteModuleSchema,
    i: CaseFermeSchema.shape.i,
    j: CaseFermeSchema.shape.j,
    etage: EtageMaisonSchema,
  }),
  /** Maison : ranger un module (prix rendu). Refus doux s'il porte un étage ou relie la maison. */
  z.object({ type: z.literal('retirerModule'), id: Id }),
  /** Appui long : vendre un objet (posé ou rangé) ; game-core vérifie qu'il se vend. */
  z.object({ type: z.literal('vendreObjet'), objet: ObjetIdSchema }),
  /** Appui long : ranger un objet posé dans la réserve (game-core vérifie qu'il se range). */
  z.object({ type: z.literal('rangerObjet'), objet: ObjetIdSchema }),
  /** Réserve : reposer gratuitement un objet rangé (mêmes règles de pose que `deplacerObjet`). */
  z.object({
    type: z.literal('sortirDeReserve'),
    objet: ObjetIdSchema,
    vers: CaseFermeSchema,
    rotation: RotationSchema,
  }),
  /** Potager : planter une graine (payée) sur la parcelle vide n° `parcelle`. */
  z.object({
    type: z.literal('planter'),
    parcelle: z
      .number()
      .int()
      .min(0)
      .max(BORNES_CULTURES.parcelles - 1),
    legume: LegumeIdSchema,
  }),
  /** Potager : récolter la parcelle prête. */
  z.object({
    type: z.literal('recolter'),
    parcelle: z
      .number()
      .int()
      .min(0)
      .max(BORNES_CULTURES.parcelles - 1),
  }),
  /** Petit pot : planter une graine (payée) dans le pot vide `pot`. */
  z.object({ type: z.literal('planterPot'), pot: PotIdSchema, legume: LegumeIdSchema }),
  /** Petit pot : récolter le pot prêt. */
  z.object({ type: z.literal('recolterPot'), pot: PotIdSchema }),
  /** Serre : cueillir les champignons exotiques prêts. */
  z.object({ type: z.literal('cueillirSerre') }),
  /** Verger : planter un arbre (payé) sur l'emplacement vide n° `emplacement`. */
  z.object({
    type: z.literal('planterArbre'),
    emplacement: z
      .number()
      .int()
      .min(0)
      .max(BORNES_CULTURES.arbres - 1),
    arbre: ArbreIdSchema,
  }),
  /** Verger : cueillir les fruits de l'arbre. */
  z.object({
    type: z.literal('cueillir'),
    emplacement: z
      .number()
      .int()
      .min(0)
      .max(BORNES_CULTURES.arbres - 1),
  }),
  /** Donner une récolte du garde-manger à un cochon d'Inde (en retire une). */
  z.object({ type: z.literal('donnerRecolte'), cochonId: Id, recolte: RecolteIdSchema }),
  /** Garde-manger : acheter un sac de granulés (prix et taille dans packages/content). */
  z.object({ type: z.literal('acheterGranules') }),
  /**
   * J7 : un geste sur un Givre sauvage (`cible` = son id) ou sur Poupi (`cible` = 'poupi').
   * `nourriture` : obligatoire pour Offrir (NEIGE.nourrituresOffertes, vérifiée par game-core).
   */
  z.object({
    type: z.literal('gesteNeige'),
    cible: Id,
    geste: GesteSchema,
    nourriture: Id.optional(),
  }),
  /** J7 : faire venir à la ferme un Givre (ou Poupi) dont la jauge est pleine. */
  z.object({ type: z.literal('adopterNeige'), cible: Id }),
  /** L'aventure du Mont Givre : un bon moment réussi (un flocon de confiance de plus). */
  z.object({ type: z.literal('momentNeige'), cible: Id }),
  /** Poupi battu à la glissade : il vient à la ferme (perdue : aucune action). */
  z.object({ type: z.literal('glissadePoupi') }),
  /** Mondes : confiance gagnée, champignon offert, adoption, défi du héros gagné. */
  z.object({ type: z.literal('momentMonde'), monde: MondeAventureSchema, cible: Id }),
  z.object({ type: z.literal('champignonMonde'), monde: MondeAventureSchema, cible: Id }),
  z.object({ type: z.literal('adopterMonde'), monde: MondeAventureSchema, cible: Id }),
  z.object({ type: z.literal('herosMonde'), monde: MondeAventureSchema }),
  /** Fin d'une partie de cache-cache : `trouvee` = Chocolat trouvée à temps (ratée : rien). */
  z.object({ type: z.literal('cacheCache'), trouvee: z.boolean() }),
  z.object({ type: z.literal('cadeauJour'), numero: z.number().int().min(1) }),
  z.object({
    type: z.literal('cadeauxLettres'),
    cadeaux: z.array(
      z.discriminatedUnion('quoi', [
        z.object({
          id: z.number().int().min(1),
          quoi: z.literal('pieces'),
          nombre: z.number().int().min(1).max(1000),
        }),
        z.object({
          id: z.number().int().min(1),
          quoi: z.literal('objet'),
          objet: z.string().min(1).max(40),
        }),
      ]),
    ),
  }),
  /*
   * Tutoriel (ni pièces ni XP). `tutoSuivant` : étape finie par un bouton, la caméra ou le carnet
   * ouvert ; `tutoPasser` : premiers pas finis ; `tutoRevoir` : retour à « bienvenue » ;
   * `tutoAccepter` / `tutoRefuser` : réponse à la proposition ; `tutoVu` : carte « Nouveau ! » vue.
   */
  z.object({ type: z.literal('tutoSuivant') }),
  z.object({ type: z.literal('tutoPasser') }),
  z.object({ type: z.literal('tutoRevoir') }),
  z.object({ type: z.literal('tutoAccepter') }),
  z.object({ type: z.literal('tutoRefuser') }),
  z.object({ type: z.literal('tutoVu'), id: IdNouveauSchema }),
]);
export type ActionJoueur = z.infer<typeof ActionSchema>;
