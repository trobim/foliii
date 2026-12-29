import type { CleCadeauJour } from './cadeauJour';
import type { CadeauFerme, CleLettres } from './lettres';
import type {
  AchatId,
  ArbreId,
  CartePostaleId,
  CoteFerme,
  EtageMaison,
  EtapeTutoId,
  ExtensionId,
  LegumeId,
  GesteId,
  HumeurGivreId,
  MondeAventureId,
  IdNouveau,
  MondeId,
  NidId,
  NourritureId,
  ObjetId,
  PotId,
  QueteId,
  QueteDuJourId,
  RareteId,
  RecolteId,
  Rotation,
  SorteEnvie,
  SorteStock,
  SexeId,
  SorteModule,
  TEXTES,
  TEXTES_CULTURES,
  ResultatGeste,
  TEXTES_CACHE_CACHE,
  TEXTES_MAISON,
  TEXTES_RESERVE,
  TEXTES_MARCHE,
  TEXTES_NEIGE,
  TextesMonde,
  TEXTES_PLACEMENT,
  TEXTES_TUTO,
  TypeId,
  VillageoisId,
  PieceAventure,
} from '@foliii/content';

export interface Cochon {
  /** Unique et stable ; sert aussi de graine de robe à la scène. */
  id: string;
  nom: string;
  /** 0 à 100. */
  satiete: number;
  hydratation: number;
  bonheur: number;
  /** Heure du dernier câlin en ms, 0 = jamais. */
  dernierCalinLe: number;
  /** Page du carnet (race ou héros). */
  type: TypeId;
  sexe: SexeId;
  /** Naissance (ms). Les cochons d'Inde reçus (sans `parents`) sont toujours adultes. */
  neLe: number;
  /** Bébé né avec une mangeoire améliorée : grand à cette heure (ms) au lieu de l'âge habituel. */
  adulteLe?: number | undefined;
  /** Ids des deux parents, pour un bébé né à la ferme. */
  parents?: [string, string] | undefined;
  /** Repos après une naissance, jusqu'à cet instant (ms). */
  pauseJusquA?: number | undefined;
  /** Le joueur a choisi ce nom (sinon, nom tiré au dé à la naissance). */
  nomDonne?: boolean | undefined;
  /** J3 : gardé à la ferme (cœur cadenas), jamais confié à un villageois. */
  garde?: boolean | undefined;
  /**
   * J5 : pseudo du copain qui l'a offert (fiche « Cadeau de Lulu »), 16 caractères au plus.
   * Un bébé reçu porte des parents factices (`ami:<cadeauId>:a` et `:b`) : il grandit comme un
   * bébé né ici et n'est de la famille de personne à la ferme (voir `recevoirCadeau`).
   */
  offertPar?: string | undefined;
  /**
   * J7 : adopté dans ce monde (fiche « Adopté au Mont Givre »). Un Givre adopté n'a pas de
   * parents mais n'est pas un héros : il peut être confié, renommé ou partir au Pérou.
   */
  adopteAu?: MondeId | undefined;
}

/** Le nid douillet occupé : le duo fait la sieste, les bébés arrivent à `finPrevue`. */
export interface NidOccupe {
  etat: 'occupe';
  parents: [string, string];
  debut: number;
  finPrevue: number;
  bonusMiniDefi: boolean;
  /** Les deux parents étaient « très contents » au départ (bonus de surprise). */
  tresContents: boolean;
  /** Graine du tirage des bébés. */
  graine: number;
}

/** Nid préparé par le joueur : il attend, sans limite, qu'un duo puisse venir. */
export interface NidPrepare {
  etat: 'prepare';
  /** Mini-défi réussi : nid doré (bonus de surprise, chance d'un bébé de plus). */
  bonusMiniDefi: boolean;
  /** Graine du tirage des bébés. */
  graine: number;
}

/** Le nid douillet, en 3 états : plat (`vide`), préparé (`prepare`), sieste (`occupe`). */
export type Nid = { etat: 'vide' } | NidPrepare | NidOccupe;

export interface Carnet {
  /** Nombre de cochons d'Inde obtenus par type, depuis le début (un départ au Pérou ne l'efface pas). */
  types: Partial<Record<TypeId, number>>;
  /** Clés des recettes découvertes (`cleRecette`, ex. « americain+abyssin »). */
  recettes: string[];
}

/** J3 : ce que demande un villageois (bulle dessinée). Voir MARCHE.poidsCommandes. */
export type Commande =
  /** Une race du carnet, née à la ferme. */
  | { type: 'type'; race: TypeId }
  /** Un cochon d'Inde pas encore adulte. */
  | { type: 'bebe' }
  /** Un cochon d'Inde très content (≥ REPRODUCTION.tresContent.seuil). */
  | { type: 'tresContent' }
  /** Un cochon d'Inde de cette rareté ou plus rare (MARCHE.rareteMinCommande). */
  | { type: 'rarete'; rarete: RareteId };

/** J3 : un villageois qui attend à la barrière depuis `arriveLe` (ms). */
export interface VillageoisAttente {
  id: VillageoisId;
  arriveLe: number;
  commande: Commande;
}

/**
 * J3 : l'envie en cours (icône au-dessus du cochon d'Inde). Garde-manger (19 décembre 2026) :
 * le foin ou une sorte du garde-manger (ENVIES.sortes, ENVIES.sortesVerger), plus seulement la
 * nourriture préférée.
 */
export interface Envie {
  cochonId: string;
  nourriture: SorteEnvie;
  /** ms */
  debut: number;
  /** ms : l'envie disparaît à cet instant, sans rien enlever. */
  fin: number;
}

/** J3 : le hasard et l'horloge du marché (arrivées des villageois et envies). */
export interface EtatMarche {
  /** Graine du marché (dérivée de `creeLe`). */
  graine: number;
  /** Nombre d'arrivées déjà tirées (numéro du prochain tirage d'arrivée). */
  arrivees: number;
  /** Nombre d'envies déjà tirées. */
  envies: number;
  /** ms : prochaine arrivée prévue d'un villageois. */
  prochaineArriveeLe: number;
  /** ms : prochaine envie prévue. */
  prochaineEnvieLe: number;
}

/** Une quête du jour tirée pour aujourd'hui (QUETES_DU_JOUR). */
export interface QueteDuJourTiree {
  id: QueteDuJourId;
  /** Fois déjà faites aujourd'hui (au plus `nombre`). */
  progres: number;
  /** Récompense déjà prise. */
  recue: boolean;
}

/** Les quêtes du jour : le jour (`AAAA-MM-JJ`, fuseau de REGLES_QUETES_DU_JOUR) et ses 3 quêtes. */
export interface EtatQuetesDuJour {
  jour: string;
  quetes: QueteDuJourTiree[];
}

/** J3 : avancement des quêtes « premiers pas » de Piquou (QUETES). */
export interface AvancementQuetes {
  /** Indice dans QUETES de la quête en cours ; QUETES.length = toutes finies. */
  index: number;
  /** Fois déjà faites pour la quête en cours (au plus `nombre`). */
  progres: number;
}

/**
 * J2+ : un cochon d'Inde parti en vacances au Pérou. Sa carte postale (et un champignon) arrive
 * `PEROU.carteApresMinutes` après le départ ; la carte reçue reste dans la collection.
 */
export interface Voyage {
  cochonId: string;
  nom: string;
  type: TypeId;
  /** Départ (ms). */
  parti: number;
  /** La carte qu'il enverra (dans l'ordre de CARTES_POSTALES). */
  carte: CartePostaleId;
  /** Arrivée de la carte (ms) ; absent tant qu'elle est en route. */
  recueLe?: number | undefined;
}

/** Une case de la grille de la ferme (GRILLE de packages/content) : colonne i, rangée j. */
export interface CaseFerme {
  i: number;
  j: number;
}

/**
 * v6 : la pose d'un objet déplaçable : la case de son coin aux plus petits i et j, et sa rotation
 * (quarts de tour horaires vus de dessus, voir `Rotation` dans packages/content).
 */
export interface Pose extends CaseFerme {
  rotation: Rotation;
}

/**
 * v6 : la pose de chaque objet déplaçable (coin aux plus petits i et j qu'il occupe, rotation). Tous les
 * objets ont une case, même ceux pas encore là (mangeoire avant l'achat) ou partis (foin après la
 * mangeoire) ; seuls les objets présents (`objetsPresents`) comptent pour la place prise.
 */
export type Disposition = Record<ObjetId, Pose>;

/**
 * Extensions (13 décembre 2026) : le côté de chaque extension achetée (EXTENSIONS_ACHETABLES),
 * et seulement des achetées. Voir extensions.ts.
 */
export type ExtensionsFerme = Partial<Record<ExtensionId, { cote: CoteFerme }>>;

/**
 * Maison en modules (19 décembre 2026, voir maison.ts) : un module posé. `i`, `j` = son coin aux
 * plus petits i et j (repère des poses) ; `etage` 1 = au sol. `id` stable (`m` + le plus grand
 * numéro de la maison + 1 ; jamais deux fois le même dans la maison). `offert` : posé avec un module offert (anciens joueurs) ; le
 * ranger rend le crédit au lieu des pièces.
 */
export interface ModuleMaison {
  id: string;
  sorte: SorteModule;
  i: number;
  j: number;
  etage: EtageMaison;
  offert?: true | undefined;
}

/**
 * La maison : les modules collés à la cabane de base, et les modules offerts qui restent à
 * poser (absent = 0). Voir `modulesOfferts`.
 */
export interface MaisonFerme {
  modules: ModuleMaison[];
  offerts?: number | undefined;
}

/** Les nids en plus (pas le nid de départ, `ferme.nid`) : un par extension qui en donne un. */
export type NidEnPlusId = Exclude<NidId, 'nid'>;
export type NidsEnPlus = Partial<Record<NidEnPlusId, Nid>>;

/** Potager ou petit pot : une plante en terre (une parcelle ou un pot vide vaut `null`). */
export interface Semis {
  legume: LegumeId;
  /** Heure de plantation (ms) : la pousse se calcule à partir d'elle (`etatParcelle`). */
  planteLe: number;
  /** Planté avec un abreuvoir amélioré : prêt à cette heure (ms) au lieu de la durée habituelle. */
  pretLe?: number | undefined;
}

/** Verger : un arbre planté (un emplacement vide vaut `null`). */
export interface ArbrePlante {
  arbre: ArbreId;
  /** Heure de plantation (ms) : adulte à planteLe + VERGER.croissanceHeures. */
  planteLe: number;
  /**
   * Base du compte des fruits (ms) : un fruit par VERGER.fruitToutesLesHeures écoulées depuis cet
   * instant, VERGER.fruitsMaxParArbre au plus. L'heure où l'arbre devient adulte à la plantation,
   * puis avancée à chaque cueillette (`cueillir`).
   */
  fruitsDepuis: number;
}

/**
 * Le garde-manger (19 décembre 2026) : le stock de chaque sorte (granulés, légumes, fruits).
 * Entiers ≥ 1 (absent = 0). Le total ne dépasse jamais la capacité par une récolte ou un achat
 * (`capaciteGardeManger`) ; seule une vieille sauvegarde peut être au-dessus (rien n'est retiré).
 */
export type Stock = Partial<Record<SorteStock, number>>;

/**
 * Les petits pots (19 décembre 2026) : une clé par pot présent (offert ou acheté), et seulement
 * eux ; `null` = pot vide.
 */
export type PotsFerme = Partial<Record<PotId, Semis | null>>;
/**
 * J7 : un Givre sauvage du Mont Givre. Son `id` (`givre-N`, jamais réutilisé) est aussi la graine
 * de sa robe dans la scène, et devient l'id du cochon d'Inde adopté (même robe à la ferme).
 */
export interface GivreSauvage {
  id: string;
  /** Tiré dans NOMS_GIVRE (révélé à l'adoption). */
  nom: string;
  humeur: HumeurGivreId;
  sexe: SexeId;
  /** Flocons de confiance, 0 à NEIGE.flocons. Ne fond jamais avec le temps. */
  confiance: number;
  /** Le geste précédent sur ce Givre (le même deux fois de suite ne donne rien). */
  dernierGeste: GesteId | null;
}

/** J7 : Poupi dans la grotte de glace (grotte ouverte : `givreAdoptes` ≥ NEIGE.poupi.givreAvant). */
export interface PoupiNeige {
  /** Il a rejoint la ferme (une seule fois par partie). */
  retrouve: boolean;
  /** 0 à NEIGE.poupi.flocons. */
  confiance: number;
  dernierGeste: GesteId | null;
}

/** Un cochon d'Inde sauvage d'un monde (mondes.ts). Son `id` (`braise-3`) est la graine de sa robe. */
export interface SauvageMonde {
  id: string;
  /** Tiré dans MONDES[].noms (révélé à l'adoption). */
  nom: string;
  sexe: SexeId;
  /** 0 à MONDES[].confiance. Ne baisse jamais. */
  confiance: number;
}

/** L'état d'un monde (Volcan, puis Jungle et Espace). Voir mondes.ts. */
export interface EtatMonde {
  graine: number;
  /** Numéro du prochain sauvage tiré. */
  prochain: number;
  sauvages: SauvageMonde[];
  /** Stock d'adoptions, et le début de sa recharge en cours. */
  adoptions: number;
  adoptionsMajLe: number;
  /** Adoptés depuis le début (ouvre le repaire du héros). */
  adoptes: number;
  /** `gagne` : défi réussi ; `retrouve` : il a rejoint la ferme (sinon il attend une place). */
  heros: { gagne: boolean; retrouve: boolean };
}

/** J7 : le Mont Givre (monde Neige), visité depuis la ferme. Voir neige.ts. */
export interface EtatNeige {
  /** Graine des tirages de l'île (dérivée de `creeLe`). */
  graine: number;
  /** Numéro du prochain Givre tiré (id `givre-N`). */
  prochainGivre: number;
  /** Les Givre sauvages de l'île (NEIGE.givreSurIle), dans l'ordre de leurs places. */
  givre: GivreSauvage[];
  /** Stock d'adoptions de Givre (0 à NEIGE.adoptions.stockMax). */
  adoptions: number;
  /** ms, base de la recharge des adoptions (comme `champignonsMajLe`). */
  adoptionsMajLe: number;
  /** Givre adoptés depuis le début (ouvre la grotte de Poupi). */
  givreAdoptes: number;
  poupi: PoupiNeige;
}

export interface Ferme {
  version: 6;
  /** ms */
  creeLe: number;
  majLe: number;
  /** 0 à 100, commune à la cabane. */
  proprete: number;
  /** Stock actuel de champignons exotiques. */
  champignons: number;
  /** ms, base de la recharge des champignons. */
  champignonsMajLe: number;
  /** 1 à la création. */
  visites: number;
  cochons: Cochon[];
  carnet: Carnet;
  /** Le nid de départ (le 1er de NIDS). Les autres sont dans `nidsEnPlus` (voir `nidsDe`). */
  nid: Nid;
  /**
   * Extensions : l'état des nids en plus dont l'extension est achetée (et d'eux seuls).
   * Facultatif dans la sauvegarde v6 (`migrerFerme` le complète). Un cochon d'Inde n'est jamais
   * dans deux nids.
   */
  nidsEnPlus: NidsEnPlus;
  /** Numéro du prochain bébé : ids `bebe-1`, `bebe-2`… jamais réutilisés. */
  prochainId: number;
  /** J2+ : les vacances au Pérou, dans l'ordre des départs (cartes en route ou reçues). */
  voyages: Voyage[];
  /* J3 : marché du village (voir marche.ts, achats.ts, envies.ts, quetes.ts, niveaux.ts). */
  /** Pièces (entier, jamais négatif). */
  pieces: number;
  /** XP cumulée (le niveau se calcule avec `niveauDe`). */
  xp: number;
  /** Achats faits, sans doublon. */
  achats: AchatId[];
  /** Villageois qui attendent à la barrière (3 au plus, tous différents). */
  villageois: VillageoisAttente[];
  /** L'envie en cours (une à la fois), ou `null`. */
  envie: Envie | null;
  quete: AvancementQuetes;
  marche: EtatMarche;
  /** v6 : où sont posés les objets déplaçables (voir placement.ts). */
  disposition: Disposition;
  /**
   * Extensions : le côté de chaque bande achetée (voir extensions.ts). Facultatif dans la
   * sauvegarde v6 (`migrerFerme` le complète, en relisant les `zones` de la PR 93) ; l'extension
   * existe seulement si son achat est fait.
   */
  extensions: ExtensionsFerme;
  /**
   * Potager : une case par parcelle (PARCELLES_POTAGER) si le potager est acheté, sinon vide.
   * Facultatif dans la sauvegarde v6 (`migrerFerme` le complète, voir `reparerCultures`).
   */
  potager: (Semis | null)[];
  /** Verger : une case par emplacement (EMPLACEMENTS_VERGER) si le verger est acheté. Facultatif. */
  verger: (ArbrePlante | null)[];
  /**
   * Le garde-manger : granulés et récoltes (19 décembre 2026, remplace le panier `recoltes`).
   * Facultatif dans la sauvegarde v6 : absent, `migrerFerme` reprend l'ancien panier et ajoute
   * GARDE_MANGER.cadeauMigration (une seule fois, puisque `stock` est ensuite toujours là).
   */
  stock: Stock;
  /** Les petits pots présents et leur plante. Facultatif dans la sauvegarde v6. */
  pots: PotsFerme;
  /**
   * Serre à champignons : depuis quand poussent ceux qui attendent (ms). Présent seulement tant que
   * la serre est posée dans la ferme (`tenirSerre`). Facultatif, sans changement de version.
   */
  serre?: { depuis: number } | undefined;
  /**
   * J7 : le Mont Givre. Facultatif dans la sauvegarde v6 (`migrerFerme` le complète : île neuve,
   * stock plein, Poupi caché).
   */
  neige: EtatNeige;
  /**
   * Les mondes d'après (Volcan…), facultatif : un monde n'y entre qu'à la première action
   * (`mondeDe` rend son état de départ avant).
   */
  mondes?: Partial<Record<MondeAventureId, EtatMonde>> | undefined;
  /**
   * Quêtes du jour, `null` (ou absent) tant que les « premiers pas » ne sont pas finis. Facultatif
   * dans la sauvegarde v6 : `renouvelerQuetesDuJour` le remplit.
   */
  quetesDuJour?: EtatQuetesDuJour | null | undefined;
  /**
   * Plus haut niveau dont le cadeau de Piquou est déjà donné (NIVEAUX[].cadeau). Absent : le
   * niveau actuel, plafonné à 7 (les cadeaux commencent au niveau 8). Voir `donnerCadeauxNiveau`.
   */
  cadeauxNiveau?: number | undefined;
  /**
   * Numéro du dernier cadeau du jour reçu (page des jeux). Facultatif, sans changement de version ;
   * absent : aucun. Voir `recevoirCadeauxJour`.
   */
  cadeauJour?: number | undefined;
  /** Jour (AAAA-MM-JJ, GARDE_MANGER.fuseau) du dernier sac de granulés offert. Absent : aucun. */
  granulesOffertsLe?: string | undefined;
  /** Numéro de la dernière lettre de l'admin dont le cadeau est reçu. Voir `recevoirLettres`. */
  derniereLettre?: number | undefined;
  /**
   * Mini-jeu « La course » : prix du jour et meilleure place. Facultatif (une ferme qui n'a
   * jamais couru n'en a pas ; voir `etatCourse`).
   */
  course?: EtatCourse | undefined;
  /**
   * Cache-cache avec Chocolat : parties gagnées et payées le jour `jour` (CACHE_CACHE.fuseau).
   * Facultatif (pas de changement de version) : absent tant qu'aucune partie n'a été payée ; un
   * autre jour que celui de `maintenant` compte pour 0. Voir cacheCache.ts.
   */
  cacheCache?: CompteurCacheCache | undefined;
  /**
   * Maison en modules (19 décembre 2026). Facultatif, sans changement de version. Absent : aucun
   * module, et autant de modules offerts que d'évolutions de cabane (terrain) déjà achetées
   * (`modulesOfferts`). Voir maison.ts.
   */
  maison?: MaisonFerme | undefined;
  /**
   * Tutoriel : étape des premiers pas et cartes « Nouveau ! » déjà vues (voir tuto.ts). Facultatif
   * dans la sauvegarde v6 : `migrerFerme` le complète toujours (`propose` pour une ferme d'avant
   * le tuto) et `creerFerme` le met à `bienvenue`. Absent en mémoire : compte comme `fini`.
   */
  tuto?: EtatTuto | undefined;
  /**
   * Coin des aventures : colonne de la place des cristaux et de la course dans la bande derrière
   * l'enclos (voir aventures.ts). Facultatif : absent = AVENTURES.depart.
   */
  aventures?: Readonly<Record<PieceAventure, number>> | undefined;
  /**
   * Réserve (19 décembre 2026) : les objets rangés par un appui long (« Ranger »), sans doublon,
   * dans l'ordre où ils ont été rangés. Un objet rangé n'est pas dans la ferme et n'a aucun effet ;
   * un objet acheté rangé reste acheté (pas de rachat). Seuls les objets que GESTES_OBJETS dit
   * revendables ou rangeables y vont. Facultatif, sans changement de version : absent = vide.
   * Voir reserve.ts.
   */
  reserve?: ObjetId[] | undefined;
}

/** Où en est le tuto : une étape des premiers pas, la proposition (ancienne ferme) ou fini. */
export type EtapeTutoEtat = EtapeTutoId | 'propose' | 'fini';

/** Tutoriel : l'étape en cours et les cartes « Nouveau ! » vues, sans doublon. */
export interface EtatTuto {
  etape: EtapeTutoEtat;
  vus: IdNouveau[];
}

/** Mini-jeu « La course » : courses payées le jour `jour` (Zurich) et meilleure place (1 à 4). */
export interface EtatCourse {
  jour: number;
  payees: number;
  meilleure: number | null;
}

/** Cache-cache : parties gagnées et payées ce jour-là (AAAA-MM-JJ, jour de Zurich). */
export interface CompteurCacheCache {
  jour: string;
  parties: number;
}

export type Action =
  | { type: 'nourrir'; cochonId: string; nourriture: NourritureId }
  | { type: 'eau'; cochonId: string }
  | { type: 'calin'; cochonId: string }
  | { type: 'nettoyer' }
  /**
   * Prépare le nid plat après le mini-défi ; le duo s'y installe dès qu'il le peut. `nid` : lequel
   * (absent : le 1er, pour les anciens jeux).
   */
  | { type: 'preparerNid'; miniDefiReussi: boolean; graine: number; nid?: NidId | undefined }
  /** Le nid préparé (pas encore occupé) redevient plat, gratuitement. */
  | { type: 'defaireNid'; nid?: NidId | undefined }
  | { type: 'nommer'; cochonId: string; nom: string }
  | { type: 'perou'; cochonId: string }
  /** J3 : confier ce cochon d'Inde à ce villageois de la barrière. */
  | { type: 'servirVillageois'; villageoisId: VillageoisId; cochonId: string }
  /** J3 : acheter une amélioration (une seule fois). */
  | {
      type: 'acheter';
      achat: AchatId;
      /**
       * Pour une extension (ACHATS dont `ou` vaut 'extension') : le côté choisi sur un panneau.
       * Absent (ancien jeu) : le premier côté libre, `coteDepart` d'abord.
       */
      cote?: CoteFerme | undefined;
    }
  /** J3 : garder (cœur cadenas) ou ne plus garder un cochon d'Inde. */
  | { type: 'garder'; cochonId: string; garde: boolean }
  /** J3 : récupérer la récompense de la quête finie. */
  | { type: 'recompenseQuete' }
  /** Récupérer la récompense d'une quête du jour finie. */
  | { type: 'recompenseQueteDuJour'; quete: QueteDuJourId }
  /** v6 : poser un objet présent sur une case (coin aux plus petits i et j), tourné de `rotation`. */
  | { type: 'deplacerObjet'; objet: ObjetId; vers: CaseFerme; rotation: Rotation }
  /** Maison : poser un module (coin aux plus petits i et j) à cet étage. Voir `verifierModule`. */
  | { type: 'poserModule'; sorte: SorteModule; i: number; j: number; etage: EtageMaison }
  /** Maison : ranger un module (son prix est rendu, ou son crédit offert). */
  | { type: 'retirerModule'; id: string }
  /** Appui long : vendre un objet revendable, posé ou rangé (voir reserve.ts). */
  | { type: 'vendreObjet'; objet: ObjetId }
  /** Appui long : ranger un objet posé dans la réserve. */
  | { type: 'rangerObjet'; objet: ObjetId }
  /** Réserve : reposer gratuitement un objet rangé, coin sur `vers`, tourné de `rotation`. */
  | { type: 'sortirDeReserve'; objet: ObjetId; vers: CaseFerme; rotation: Rotation }
  /** Mini-jeu : la course est finie à cette place (1 à 4) ; game-core calcule le prix. */
  | { type: 'finirCourse'; place: number }
  /** Coin des aventures : poser la place des cristaux et la course à ces colonnes. */
  | { type: 'deplacerAventure'; place: number; course: number }
  /** Potager : planter une graine (payée, LEGUMES[].prixGraine) sur la parcelle vide n° `parcelle` (0 à 5). */
  | { type: 'planter'; parcelle: number; legume: LegumeId }
  /** Potager : récolter la parcelle prête (CULTURES.recolteParParcelle au garde-manger). */
  | { type: 'recolter'; parcelle: number }
  /** Petit pot : planter une graine (payée) dans ce pot vide. */
  | { type: 'planterPot'; pot: PotId; legume: LegumeId }
  /** Petit pot : récolter le pot prêt (CULTURES.recolteParPot au garde-manger). */
  | { type: 'recolterPot'; pot: PotId }
  /** Serre : cueillir tous les champignons exotiques prêts (SERRE). */
  | { type: 'cueillirSerre' }
  /** Verger : planter un arbre (payé, ARBRES[].prix) sur l'emplacement vide n° `emplacement` (0 à 2). */
  | { type: 'planterArbre'; emplacement: number; arbre: ArbreId }
  /** Verger : cueillir les fruits qui attendent sur l'arbre (autant que le garde-manger en prend). */
  | { type: 'cueillir'; emplacement: number }
  /** Donner une récolte du garde-manger à un cochon d'Inde (comme un repas, en retire une). */
  | { type: 'donnerRecolte'; cochonId: string; recolte: RecolteId }
  /** Garde-manger : acheter un sac de granulés (GARDE_MANGER.sacGranules). */
  | { type: 'acheterGranules' }
  /**
   * J7 : un geste sur un Givre sauvage (`cible` = son id) ou sur Poupi (`cible` = 'poupi').
   * `nourriture` : obligatoire pour Offrir (NEIGE.nourrituresOffertes), ignorée sinon.
   */
  | { type: 'gesteNeige'; cible: string; geste: GesteId; nourriture?: NourritureId | undefined }
  /** L'aventure : un bon moment réussi sur ce Givre sauvage, un flocon de confiance de plus. */
  | { type: 'momentNeige'; cible: string }
  /** L'aventure : Poupi battu à la glissade, il vient à la ferme (perdue : aucune action). */
  | { type: 'glissadePoupi' }
  /** J7 : toucher un Givre (ou Poupi) dont la jauge est pleine, pour qu'il vienne à la ferme. */
  | { type: 'adopterNeige'; cible: string }
  /** Mondes (mondes.ts) : une réussite du jeu de confiance sur ce sauvage. */
  | { type: 'momentMonde'; monde: MondeAventureId; cible: string }
  /** Mondes : un champignon exotique offert à ce sauvage. */
  | { type: 'champignonMonde'; monde: MondeAventureId; cible: string }
  /** Mondes : un sauvage à la jauge pleine vient à la ferme. */
  | { type: 'adopterMonde'; monde: MondeAventureId; cible: string }
  /** Mondes : le défi du héros est gagné (perdu : aucune action). */
  | { type: 'herosMonde'; monde: MondeAventureId }
  /**
   * Fin d'une partie de cache-cache avec Chocolat : `trouvee` = le joueur l'a trouvée à temps.
   * Ratée : rien ne change.
   */
  | { type: 'cacheCache'; trouvee: boolean }
  /** Reçoit les cadeaux du jour ouverts sur la page des jeux ; `numero` vient du serveur. */
  | { type: 'cadeauJour'; numero: number }
  /** Reçoit les cadeaux de l'admin (lettres de la page des jeux), lus sur le serveur. */
  | { type: 'cadeauxLettres'; cadeaux: CadeauFerme[] }
  /** Tutoriel (voir tuto.ts) : ni pièces ni XP. */
  | { type: 'tutoSuivant' }
  | { type: 'tutoPasser' }
  | { type: 'tutoRevoir' }
  | { type: 'tutoAccepter' }
  | { type: 'tutoRefuser' }
  | { type: 'tutoVu'; id: IdNouveau };

export type Reaction = keyof typeof TEXTES.reactions;

/** Valeurs des modèles de TEXTES : {nom}, {nom2}, {n}, {type}, {a}, {b}, {noms}, {duree}. */
export interface Valeurs {
  nom?: string;
  nom2?: string;
  n?: number | string;
  type?: string;
  a?: string;
  b?: string;
  /** Liste de noms déjà jointe (« Pistache, Nougat et Biscotte »). */
  noms?: string;
  /** Durée déjà écrite (« 3 h », « 12 min », « 2 jours »). */
  duree?: string;
  /** Maison : numéro d'étage (1 à 3). */
  etage?: number;
}

/**
 * Un texte de TEXTES à afficher, avec ses valeurs déjà connues. Voir `texteDe`.
 * `suite` : un second texte affiché après le premier (ex. le nid qui attend, puis la raison).
 */
export type Message = (
  | { groupe: 'reactions'; cle: keyof typeof TEXTES.reactions; valeurs: Valeurs }
  | { groupe: 'reproduction'; cle: keyof typeof TEXTES.reproduction; valeurs: Valeurs }
  | { groupe: 'carnet'; cle: keyof typeof TEXTES.carnet; valeurs: Valeurs }
  /** J3 : TEXTES_MARCHE, clé en chemin pointé (ex. `refus.heros`, `aDemain`). */
  | { groupe: 'marche'; cle: CleMarche; valeurs: Valeurs }
  /** J3 : phrase d'un villageois (VILLAGEOIS[].accueil ou .depart), ex. `ines.depart`. */
  | { groupe: 'villageois'; cle: `${VillageoisId}.${'accueil' | 'depart'}`; valeurs: Valeurs }
  /** J3 : message après un achat (ACHATS[].achete). */
  | { groupe: 'achat'; cle: AchatId; valeurs: Valeurs }
  /** J3 : consigne d'une quête de Piquou (QUETES[].consigne). */
  | { groupe: 'quete'; cle: QueteId; valeurs: Valeurs }
  | { groupe: 'absence'; cle: keyof typeof TEXTES.absence; valeurs: Valeurs }
  /** v6 : TEXTES_PLACEMENT (objet posé ou refusé). */
  | { groupe: 'placement'; cle: Exclude<keyof typeof TEXTES_PLACEMENT, 'objets'>; valeurs: Valeurs }
  /** Mini-jeu « La course » : message après une course (TEXTES_COURSE). */
  | { groupe: 'course'; cle: 'piquouGain' | 'sansGain'; valeurs: Valeurs }
  /** Potager et verger : TEXTES_CULTURES, clé en chemin pointé (ex. `potager.plante`). */
  | { groupe: 'cultures'; cle: CleCultures; valeurs: Valeurs }
  /** J7 : TEXTES_NEIGE, clé en chemin pointé (ex. `reactions.parler.adore`, `poupi.retrouve`). */
  | { groupe: 'neige'; cle: CleNeige; valeurs: Valeurs }
  /** Mondes : TEXTES_MONDES[monde], clé en chemin pointé (ex. `heros.gagne`). */
  | { groupe: 'monde'; monde: MondeAventureId; cle: CleMonde; valeurs: Valeurs }
  /** Cache-cache : TEXTES_CACHE_CACHE, clé en chemin pointé (ex. `fin.gagne`, `pasEncore`). */
  | { groupe: 'cacheCache'; cle: CleCacheCache; valeurs: Valeurs }
  /** Cadeau du jour de la page des jeux (TEXTES_CADEAU_JOUR). */
  | { groupe: 'cadeauJour'; cle: CleCadeauJour; valeurs: Valeurs }
  /** Cadeaux de l'admin (TEXTES_LETTRES). */
  | { groupe: 'lettres'; cle: CleLettres; valeurs: Valeurs }
  /** Maison : TEXTES_MAISON, clé en chemin pointé (ex. `refus.solPlein`, `messages.range`). */
  | { groupe: 'maison'; cle: CleMaison; valeurs: Valeurs }
  /** Appui long et réserve : TEXTES_RESERVE, clé en chemin pointé (ex. `messages.vendu`). */
  | { groupe: 'reserve'; cle: CleReserve; valeurs: Valeurs }
  /** Maison : message après la pose d'un module (MODULES_MAISON[].pose). */
  | { groupe: 'module'; cle: SorteModule; valeurs: Valeurs }
  /** Tutoriel : TEXTES_TUTO, clé en chemin pointé (ex. `passe`, `proposition.plusTard`). */
  | { groupe: 'tuto'; cle: CleTuto; valeurs: Valeurs }
  /** Tutoriel : la consigne d'une étape (ETAPES_TUTO[].consigne). */
  | { groupe: 'etapeTuto'; cle: EtapeTutoId; valeurs: Valeurs }
  /** Tutoriel : le titre d'une carte « Nouveau ! » (NOUVEAUTES[].titre). */
  | { groupe: 'nouveau'; cle: IdNouveau; valeurs: Valeurs }
) & { suite?: Message };

/** Chemins pointés vers les textes d'un objet de textes imbriqués (ex. `refus.heros`). */
type Chemins<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Chemins<T[K], `${P}${K}.`>;
}[keyof T & string];

/** Clés de TEXTES_MARCHE, en chemin pointé. */
export type CleMarche = Chemins<typeof TEXTES_MARCHE>;

/** Clés de TEXTES_CULTURES, en chemin pointé. */
export type CleCultures = Chemins<typeof TEXTES_CULTURES>;
/** Clés de TEXTES_NEIGE, en chemin pointé. */
export type CleNeige = Chemins<typeof TEXTES_NEIGE>;
/** Clés des textes d'un monde (les mêmes pour tous), en chemin pointé. */
export type CleMonde = Chemins<TextesMonde>;
/** Clés de TEXTES_CACHE_CACHE, en chemin pointé. */
export type CleCacheCache = Chemins<typeof TEXTES_CACHE_CACHE>;
/** Clés de TEXTES_MAISON, en chemin pointé. */
export type CleMaison = Chemins<typeof TEXTES_MAISON>;
/** Clés de TEXTES_RESERVE, en chemin pointé (`messages.*`, `refus.*`). */
export type CleReserve = Chemins<Pick<typeof TEXTES_RESERVE, 'messages' | 'refus'>>;
/** Clés de TEXTES_TUTO, en chemin pointé. */
export type CleTuto = Chemins<typeof TEXTES_TUTO>;

/** Ce que Piquou doit annoncer après un passage du temps (voir `evenementsEntre`). */
export type Evenement =
  /** Le duo arrive au nid préparé `nid` et fait la sieste. */
  | { type: 'installation'; nid: NidId; parents: [string, string]; message: Message }
  | { type: 'naissance'; parents: [string, string]; bebes: string[]; message: Message }
  /** Après une naissance, le nid `nid` redevient plat (à repréparer). */
  | { type: 'nidDefait'; nid: NidId; message: Message }
  | { type: 'rareteSurprise'; cochonId: string; typeId: TypeId; message: Message }
  | { type: 'nouvelleRecette'; recette: string; typeId: TypeId; message: Message }
  | { type: 'nouvellePage'; typeId: TypeId; message: Message }
  | { type: 'carnetComplet'; message: Message }
  | { type: 'devenuAdulte'; cochonId: string; message: Message }
  /** J3 : un villageois arrive à la barrière (TEXTES_MARCHE.arrivee). */
  | { type: 'villageoisArrive'; villageoisId: VillageoisId; message: Message }
  /** J3 : pas servi à temps, il repart sans pénalité (TEXTES_MARCHE.aDemain). */
  | { type: 'villageoisParti'; villageoisId: VillageoisId; message: Message }
  /** J3 : un cochon d'Inde a envie d'une nourriture (TEXTES_MARCHE.envies.propose). */
  | { type: 'enviePropose'; cochonId: string; nourriture: SorteEnvie; message: Message }
  /** J3 : un niveau franchi (un événement par niveau), avec l'achat qu'il débloque. */
  | {
      type: 'niveauGagne';
      niveau: number;
      /** L'achat vedette débloqué (NIVEAUX[].debloque), s'il y en a un. */
      debloque?: AchatId | undefined;
      /** Le monde dont le chemin s'ouvre (NIVEAUX[].monde). */
      monde?: MondeId | undefined;
      /** Cadeau de Piquou en pièces (NIVEAUX[].cadeau), déjà ajouté aux pièces. */
      cadeau?: number | undefined;
      message: Message;
    }
  /** De nouvelles quêtes du jour (premiers pas finis, ou nouveau jour). */
  | { type: 'quetesDuJourNouvelles'; message: Message }
  /** Une quête du jour est finie : sa récompense attend sur la carte de Piquou. */
  | { type: 'queteDuJourFinie'; quete: QueteDuJourId; message: Message }
  /** J3 : la quête est finie, la récompense attend sur Piquou (badge). */
  | { type: 'queteFinie'; quete: QueteId; message: Message }
  /** J2+ : la carte postale d'un vacancier arrive du Pérou, avec un champignon. */
  | { type: 'cartePostale'; cochonId: string; carte: CartePostaleId; message: Message }
  /**
   * Maison : un ancien joueur découvre la maison en modules, avec `n` modules offerts (un par
   * terrain déjà agrandi). TEXTES_MAISON.messages.offerts ou offertUn.
   */
  | { type: 'maisonOfferte'; n: number; message: Message };

/**
 * J2+ : la carte « Pendant ton absence », à l'ouverture du jeu. `duree` = temps passé loin de la
 * ferme ; `lignes` = ce qui s'est passé, dans l'ordre des événements. Voir `bilanAbsence`.
 */
export interface BilanAbsence {
  duree: Message;
  lignes: Message[];
}

export interface Resultat {
  ferme: Ferme;
  ok: boolean;
  /**
   * Texte J1 (TEXTES.reactions). Pour les actions J2, une réaction proche : préférer `message`.
   */
  reaction: Reaction;
  /** Le texte exact à afficher, toutes actions comprises : `texteDe(resultat.message)`. */
  message: Message;
  /** Ce qui s'est passé pendant le temps écoulé avant l'action (naissance…). */
  evenements: Evenement[];
  cochonId?: string;
  /** J7 : ce qu'a donné une action de la Neige (animation, jauge). Voir `agirNeige`. */
  neige?: ResultatNeige;
  /** Ce qu'a donné une action d'un monde. Voir `agirMonde`. */
  monde?: ResultatMonde;
}

/** J7 : le détail d'une action de la Neige réussie ou en attente. */
export interface ResultatNeige {
  /** Le geste (choisit l'animation et la réaction) ; absent pour `adopterNeige`. */
  resultat?: ResultatGeste;
  /** Flocons de la règle (négatif : perdus), avant les bornes de la jauge (0 à pleine). */
  gain?: number;
  /** Id du cochon d'Inde arrivé à la ferme (Givre adopté ou Poupi). */
  adopte?: string;
  /** Jauge pleine mais il attend : ferme pleine ou plus d'adoption pour l'instant. */
  attente?: AttenteNeige;
}

/** Le détail d'une action d'un monde. */
export interface ResultatMonde {
  monde: MondeAventureId;
  /** Id du cochon d'Inde arrivé à la ferme (sauvage adopté ou héros). */
  adopte?: string;
  /** Défi gagné par un héros qui vit déjà à la ferme : il a son pouvoir (Chocolat, Popcorn). */
  pouvoir?: TypeId;
  /** Jauge pleine (ou défi gagné), mais il attend sur place. */
  attente?: AttenteNeige;
}

/** Pourquoi un Givre (ou Poupi) à la jauge pleine attend sur l'île. */
export type AttenteNeige = 'fermePleine' | 'plusAujourdhui';

/** Pourquoi le nid préparé attend (= clés de TEXTES.reproduction), dans l'ordre de priorité. */
export type RaisonAttente =
  | 'attenteCabanePleine'
  | 'attentePasAdultes'
  | 'attentePasContents'
  | 'attenteEnPause'
  | 'attentePasDeCopains';

/** Le duo qui peut s'installer au nid, ou la raison de l'attente. Voir `coupleDuNid`. */
export type DuoDuNid =
  { ok: true; maleId: string; femelleId: string } | { ok: false; raison: RaisonAttente };

/**
 * Apparence du nid dans la scène (= clés de TEXTES.interface.etatsNid). `prepare` n'est plus
 * renvoyé depuis le 12/12 (tout nid préparé est doré) ; gardé pour ne pas casser l'interface.
 */
export type ApparenceNid = 'plat' | 'prepare' | 'dore' | 'occupe';

/** Actions du menu en cercle du nid (= clés de TEXTES.interface). */
export type ActionNid = 'preparerNid' | 'defaireNid';
