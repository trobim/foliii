import type { GenreNotification } from '@foliii/content';
import type { Langue } from '@foliii/langues';
import type {
  Avis,
  DifficulteMetal,
  EmojiAmi,
  EnvoyerCadeau,
  AccesJeu,
  Avatar,
  Humeur,
  InscrireAppareil,
  JeuGarde,
  Lettre,
  Limites,
  NoterTemps,
  PageParents,
  PartieFinie,
  ReglesTemps,
  Plantage,
  PlantageVu,
  Statistiques,
} from '@foliii/protocol';
import type { ClesVapid } from './pousse.ts';

/** Où est un joueur de Popcorn Cannon en ce moment, et ce que voit l'ami avec qui il joue. */
export interface PresentCannonLigne {
  joueurId: string;
  vuLe: number;
  ou: string;
  avec: string | null;
  refus: string | null;
  visee: unknown;
}

/** Le duel de deux amis dans Popcorn Cannon (a < b), et leur score. */
export interface DuelCannonLigne {
  a: string;
  b: string;
  victoiresA: number;
  victoiresB: number;
  numero: number;
  version: number;
  donnees: unknown;
  /** Qui doit tirer ; null : aucun duel en cours. */
  tour: string | null;
  /** Qui n'a pas encore vu la fin. */
  aVoir: string | null;
  dernier: string;
  changeLe: number;
  presentA: number;
  presentB: number;
  revision: number;
}

/** Les défis de deux amis (a < b) dans un jeu, leurs victoires et le défi en cours. */
export interface DefiLigne {
  jeu: string;
  a: string;
  b: string;
  victoiresA: number;
  victoiresB: number;
  numero: number;
  version: number;
  donnees: unknown;
  /** Comment celui qui défie a joué ; absente des listes. */
  trace: unknown;
  /** Qui doit répondre ; null : aucun défi en cours. */
  tour: string | null;
  /** Qui n'a pas encore vu le dernier résultat. */
  aVoir: string | null;
  changeLe: number;
  revision: number;
}

/**
 * Tout ce que l'API lit et écrit dans la base. L'implémentation réelle (depotSupabase.ts) passe
 * par supabase-js avec la clé secrète ; les tests utilisent un faux dépôt en mémoire.
 * Les opérations qui doivent être atomiques sont faites d'un seul coup par la base
 * (fonctions SQL de la migration 20261212150000_comptes.sql).
 */
export interface Depot {
  /** Joueur et instant (ms) avant lequel ses jetons d'accès sont refusés. */
  joueurParId(id: string): Promise<JoueurSession | null>;
  /** Joueur dont la clé de pseudo (`clePseudo`) est celle-ci. */
  joueurParCle(pseudoCle: string): Promise<JoueurLigne | null>;

  /** Réserve une invitation libre et non expirée (atomique) ; null si le code ne marche pas. */
  utiliserInvitation(codeHash: string): Promise<{ id: number; admin: boolean } | null>;
  /** Rend une invitation réservée quand la création du compte a échoué. */
  libererInvitation(id: number): Promise<void>;
  /**
   * Crée le joueur et sa ferme (révision 1), rattache l'invitation, en une transaction.
   * Rend le drapeau admin (celui de l'invitation), ou `pseudoPris` si la clé est déjà prise.
   */
  creerJoueur(nouveau: NouveauJoueur): Promise<{ admin: boolean } | 'pseudoPris'>;
  choisirAvatar(joueurId: string, avatar: Avatar): Promise<void>;
  /**
   * Change le pseudo (atomique) et garde l'ancien à ce joueur. `jour` : pour la limite de `max`
   * essais par jour, ratés compris.
   */
  changerPseudo(
    joueurId: string,
    pseudo: string,
    pseudoCle: string,
    jour: string,
    max: number,
  ): Promise<'ok' | 'pseudoPris' | 'tropDePseudos' | 'joueurInconnu'>;

  lireFerme(joueurId: string): Promise<FermeLigne | null>;
  /** Nouvelle révision, ou null si la révision du serveur n'est pas `revisionAttendue`. */
  enregistrerFerme(
    joueurId: string,
    donnees: unknown,
    version: number,
    revisionAttendue: number,
  ): Promise<number | null>;

  /**
   * Note une tentative de connexion AVANT l'appel à Auth (atomique : verrou par pseudo et par
   * IP) et rend les tentatives non effacées depuis `depuis`, celle-ci comprise. Fait aussi le
   * ménage des lignes de plus d'un jour. `ip` null : seul le pseudo est compté.
   */
  noterTentative(pseudoCle: string, ip: string | null, depuis: Date): Promise<Tentative>;
  /** Retire une tentative (Auth en panne : ce n'était pas un échec). */
  annulerTentative(id: number): Promise<void>;
  /** Oublie les tentatives de ce pseudo (connexion réussie ou code redonné par l'admin). */
  effacerEchecs(pseudoCle: string): Promise<void>;
  /** Refuse désormais les jetons d'accès de ce joueur émis avant maintenant (heure de la base). */
  refuserJetonsAnciens(joueurId: string): Promise<void>;

  /** Ajoute l'avis si le joueur en a envoyé moins de `maxParJour` en 24 h (atomique). */
  ajouterAvis(joueurId: string, avis: Avis, maxParJour: number): Promise<boolean>;

  /** Les comptes les plus récents, pour l'administration (200 au plus). */
  listerJoueurs(): Promise<JoueurVuLigne[]>;
  creerInvitation(invitation: NouvelleInvitation): Promise<void>;
  listerInvitations(): Promise<InvitationLigne[]>;
  /** false : utilisée, inconnue, ou un compte est en train de se créer avec elle. */
  effacerInvitation(id: number): Promise<boolean>;
  /** Qui a créé cette invitation (null : code fondateur), et ce qu'elle offre. */
  lireInvitation(id: number): Promise<InvitationServie | null>;
  listerAvis(): Promise<AvisLigne[]>;
  /** L'avis est lu et fait ; false s'il n'existe pas. */
  marquerAvisFait(id: number): Promise<boolean>;

  /* ---------- La page des jeux (migration 20261226150000_accueil.sql) ---------- */

  /** La nouvelle affichée à cet instant, ou null. */
  lireAnnonce(maintenant: Date): Promise<AnnonceLigne | null>;
  /** Remplace la nouvelle d'avant ; rend son numéro. */
  publierAnnonce(texte: string, finitLe: string): Promise<number>;
  retirerAnnonce(): Promise<void>;
  /** Les jeux qui ne sont pas ouverts à tous. */
  lireAccesJeux(): Promise<Record<string, Exclude<AccesJeu, 'tous'>>>;
  reglerAccesJeu(jeu: string, acces: AccesJeu): Promise<void>;
  estTesteur(joueurId: string): Promise<boolean>;
  /** false si le joueur n'existe pas. */
  reglerTesteur(joueurId: string, testeur: boolean): Promise<boolean>;
  /** Relie deux joueurs sans demande (l'admin seulement). Déjà amis : `amis`. */
  lierAmis(a: string, b: string, maxAmis: number): Promise<'amis' | 'joueurInconnu' | 'tropDAmis'>;

  /* ---------- Groupes, numéro d'ami (migration 20261227220000_groupes_amis.sql) ---------- */

  listerGroupes(): Promise<GroupeLigne[]>;
  /** Les groupes de ce joueur, avec l'id de tous leurs membres. */
  groupesDe(joueurId: string): Promise<{ id: number; nom: string; membres: string[] }[]>;
  /** Crée le groupe (`id` null) ou le change ; tous ses membres deviennent amis. false : plus là. */
  reglerGroupe(groupe: ReglageGroupe, maxMembres: number, maxAmis: number): Promise<boolean>;
  /** Efface le groupe et ses liens ouverts ; les amis restent amis. */
  effacerGroupe(id: number): Promise<boolean>;
  rejoindreGroupe(
    groupe: number,
    joueurId: string,
    maxMembres: number,
    maxAmis: number,
  ): Promise<'ok' | 'inconnu' | 'plein'>;
  /** Le numéro que ce joueur dit à un ami ; le même tant qu'il marche encore. */
  creerNumeroAmi(joueurId: string, minutes: number): Promise<{ numero: string; expireLe: string }>;
  /** `moi` tape le numéro de quelqu'un : amis tout de suite. Compte dans les recherches du jour. */
  ajouterParNumero(
    moi: string,
    numero: string,
    jour: string,
    maxAmis: number,
    maxRecherchesJour: number,
  ): Promise<{ statut: ResultatNumero; ami: string | null }>;
  /** Des amis de ses amis (jamais à travers un admin), avec le pseudo d'amis communs. */
  suggererAmis(joueurId: string, max: number): Promise<SuggestionLigne[]>;

  /* ---------- Revenir en arrière, pause (migration 20261226170000_sauvegardes.sql) ---------- */

  /** false si le joueur n'existe pas. */
  reglerPause(joueurId: string, pause: boolean): Promise<boolean>;
  /** Les copies gardées de ses parties, les plus récentes d'abord. */
  listerSauvegardes(joueurId: string): Promise<SauvegardeLigne[]>;
  /** Remplace la ferme, après avoir gardé celle d'aujourd'hui ; les appareils l'adoptent. */
  revenirFerme(joueurId: string, donnees: unknown, version: number): Promise<void>;
  /** Rend une partie effacée à la première place libre. */
  rendrePartieMetal(joueurId: string, id: number): Promise<'ok' | 'inconnue' | 'plein'>;

  /* ---------- Lettres de l'admin (migration 20261226120000_lettres.sql) ---------- */

  /** Répond à un avis et le marque lu ; false s'il n'existe pas ou a déjà une autre réponse. */
  repondreAvis(adminId: string, id: number, texte: string): Promise<boolean>;
  /** Qui a écrit cet avis. */
  auteurAvis(id: number): Promise<string | null>;
  /** Rend le nombre de joueurs servis par cet envoi, le même si l'envoi est répété. */
  envoyerCadeau(adminId: string, cadeau: EnvoyerCadeau): Promise<number>;
  /** Les lettres de ce joueur, les plus récentes d'abord. */
  lettresDe(joueurId: string): Promise<Lettre[]>;
  /** false si cette lettre n'est pas à lui. */
  marquerLettreLue(joueurId: string, id: number): Promise<boolean>;
  /** Donne à cet appareil les indices pas encore pris ; rend tous les siens, [lettre, nombre]. */
  prendreIndices(joueurId: string, appareil: string): Promise<[number, number][]>;

  /* ---------- Notifications (migration 20261226190000_notifications.sql) ---------- */

  /** Nos clés d'envoi ; `tirer` donne celles à garder la toute première fois. */
  clesNotifications(tirer: () => ClesVapid): Promise<ClesVapid>;
  /** Inscrit l'appareil pour ce joueur, ou change ses choix ; `max` appareils par joueur. */
  inscrireAppareil(joueurId: string, appareil: InscrireAppareil, max: number): Promise<void>;
  /** Avec `joueurId`, seulement si l'appareil est à lui. */
  oublierAppareil(endpoint: string, joueurId?: string): Promise<void>;
  /** Compte mis en pause, ou code redonné : ses appareils se réinscrivent quand il revient. */
  oublierAppareilsDe(joueurId: string): Promise<void>;
  /**
   * Met un message en attente pour les appareils de ces joueurs (null : tous) qui veulent ce genre.
   * La même étiquette remplace le message d'avant. Rien pour un compte en pause.
   */
  deposerNotification(
    joueurs: string[] | null,
    genre: GenreNotification,
    etiquette: string,
    message: MessageLigne,
  ): Promise<void>;
  /** Les plus anciennes d'abord. */
  notificationsEnAttente(joueurs: string[] | null): Promise<AttenteLigne[]>;
  /** false : déjà partie. */
  retirerNotification(id: number): Promise<boolean>;
  /** Compte un envoi de plus ce jour-là ; false si l'appareil a déjà eu ses `max`. */
  compterNotification(appareilId: number, jour: string, max: number): Promise<boolean>;
  /** Les appareils qui veulent ce genre. */
  appareilsPour(
    genre: GenreNotification,
  ): Promise<{ id: number; joueurId: string; fuseau: string; rappelLe: string | null }[]>;
  /** false : le rappel de ce jour est déjà noté. */
  noterRappel(appareilId: number, jour: string): Promise<boolean>;
  /** false si une tournée a commencé après `depuis`. */
  commencerTournee(maintenant: Date, depuis: Date): Promise<boolean>;
  /** Retient la nouveauté de ce jeu ; false si elle était déjà annoncée. */
  annoncerJeu(jeu: string, mot: string): Promise<boolean>;
  /** Les niveaux de leurs amis au dernier passage (absent : jamais regardé). */
  lireRecordsVus(joueurs: string[]): Promise<Map<string, RecordsVus>>;
  ecrireRecordsVus(joueurId: string, niveaux: RecordsVus): Promise<void>;
  /** Qui a éteint « Records » repart de zéro : pas de vieux dépassement s'il le rallume. */
  oublierRecordsVus(saufJoueurs: string[]): Promise<void>;

  /* ---------- J5 : les copains (migration 20261212180000_amis.sql) ---------- */

  /** Amitiés et demandes en attente de ce joueur (dans les deux sens), avec le pseudo de l'autre. */
  listerAmities(joueurId: string): Promise<AmitieLigne[]>;
  /** Vrai seulement si les deux joueurs sont amis (une demande ne suffit pas). */
  sontAmis(a: string, b: string): Promise<boolean>;
  /**
   * Demande d'ami au joueur de cette clé de pseudo (atomique, verrous des deux joueurs) : voir
   * `ResultatDemande`. Chaque recherche, pseudo connu ou non, compte d'abord dans
   * `maxRecherchesJour` (au-delà : `tropDeDemandes`). Une demande croisée rend les deux joueurs
   * amis. Seule une nouvelle demande compte dans `maxDemandesJour`.
   */
  demanderAmi(
    de: string,
    pseudoCle: string,
    jour: string,
    maxAmis: number,
    maxDemandesJour: number,
    maxRecherchesJour: number,
  ): Promise<ResultatDemande>;
  /** `moi` accepte la demande de `de` (atomique, limite d'amis des deux côtés). */
  accepterAmi(
    moi: string,
    de: string,
    maxAmis: number,
  ): Promise<'amis' | 'pasDeDemande' | 'tropDAmis'>;
  /** Efface la demande en attente entre les deux joueurs (reçue ou envoyée). false : aucune. */
  refuserDemande(moi: string, autre: string): Promise<boolean>;
  /** Efface l'amitié (ou la demande) entre les deux joueurs. false : aucune. */
  retirerAmi(moi: string, autre: string): Promise<boolean>;

  /** Émoji à un ami (atomique : amitié, puis limite du jour). */
  envoyerEmoji(
    de: string,
    pour: string,
    emoji: EmojiAmi,
    jour: string,
    maxParJour: number,
  ): Promise<'ok' | 'pasAmis' | 'tropDEmojis'>;
  /** Marque lus ceux de ces émojis qui sont adressés à ce joueur ; ménage des vieux émojis. */
  marquerEmojisLus(joueurId: string, ids: number[]): Promise<void>;
  /** Efface les dessins déjà vus reçus par ce joueur. */
  viderEmojisLus(joueurId: string): Promise<void>;

  /** Boîte aux lettres : cadeaux à ouvrir, émojis non lus, demandes reçues, cadeaux du jour. */
  /** `dessinsDepuis` (ms) : les dessins déjà lus reçus depuis restent dans la boîte. */
  nouvelles(joueurId: string, jour: string, dessinsDepuis: number): Promise<NouvellesLigne>;
  /** Cadeau pas encore ouvert adressé à ce joueur, ou null. */
  lireCadeau(id: number, pour: string): Promise<CadeauLigne | null>;
  /**
   * Enregistre la ferme du donneur ET crée le cadeau, ou rien (transaction, ferme verrouillée).
   * Vérifie l'amitié, les cadeaux du jour (< maxParJour) puis la révision.
   */
  offrirCadeau(
    o: OffrirLigne,
  ): Promise<{ revision: number } | 'pasAmis' | 'cadeauDejaFait' | 'conflit'>;
  /** Enregistre la ferme ET marque le cadeau ouvert, ou rien (transaction). */
  ouvrirCadeau(o: OuvrirLigne): Promise<{ revision: number } | 'introuvable' | 'conflit'>;

  /** Lignes du classement de ces joueurs (absentes : pas encore de sauvegarde depuis J5). */
  classementDe(ids: string[]): Promise<Map<string, ClassementLigne>>;
  /** Remplace la ligne du classement de ce joueur. */
  ecrireClassement(joueurId: string, ligne: ClassementLigne): Promise<void>;

  /* ---------- Popcorn Metal (migration 20261225120000_metal_parties.sql) ---------- */

  lirePartiesMetal(joueurId: string): Promise<PartieMetalLigne[]>;
  /**
   * Nouvelle révision, ou null si l'emplacement n'est plus à `revisionAttendue` (0 : vide).
   * Atomique ; une révision ne sert jamais deux fois.
   */
  enregistrerPartieMetal(
    joueurId: string,
    emplacement: number,
    donnees: unknown,
    revisionAttendue: number,
  ): Promise<number | null>;
  /** false si l'emplacement n'est plus à cette révision. */
  effacerPartieMetal(joueurId: string, emplacement: number, revision: number): Promise<boolean>;
  /**
   * Les records de ces joueurs, un par niveau fini. `enregistrerPartieMetal` les tient à jour ;
   * effacer une partie n'efface pas ses records.
   */
  recordsMetalDe(ids: readonly string[]): Promise<RecordMetalLigne[]>;

  /* ---------- Cadeau du jour (migration 20261225193000_cadeau_jour.sql) ---------- */
  /** Cadeaux ouverts et jour (AAAA-MM-JJ) du dernier ; null : jamais ouvert. */
  lireCadeauJour(joueurId: string): Promise<{ numero: number; jour: string } | null>;
  /** Ouvre celui de ce jour s'il ne l'est pas ; rend le nombre de cadeaux ouverts. */
  ouvrirCadeauJour(joueurId: string, jour: string): Promise<number>;

  /* ---------- Popcorn Pop (migration 20261225190000_pop.sql) ; `jour` : AAAA-MM-JJ ---------- */

  /** L'état du joueur et sa journée (`jour`) ; des zéros s'il n'a jamais joué. */
  lirePop(joueurId: string, jour: string): Promise<PopLigne>;
  /** false si la progression n'est plus à `revisionAttendue`. Les points gagnés vont au `jour`. */
  enregistrerProgressionPop(
    joueurId: string,
    progression: unknown,
    points: number,
    revisionAttendue: number,
    jour: string,
  ): Promise<boolean>;
  /** Ouvre le loto du jour (atomique) ; false s'il l'était déjà. */
  ouvrirLotoPop(
    joueurId: string,
    jour: string,
    lot: { id: string; points: number; gouters: number },
    bouquet: { palier: number; points: number; gouters: number },
  ): Promise<boolean>;
  /** Garde le meilleur score au puzzle de ce jour. */
  noterPuzzlePop(joueurId: string, jour: string, score: number): Promise<void>;
  /** false s'il n'y a plus de goûter. */
  mangerGouterPop(joueurId: string): Promise<boolean>;
  /** Qui n'a jamais joué est absent. */
  classementPop(ids: readonly string[], lundi: string, jour: string): Promise<RangPopLigne[]>;

  /** Popcorn Pop : le prochain niveau à gagner de ces joueurs (absents : jamais joué). */
  niveauxPopDe(ids: readonly string[]): Promise<Map<string, number>>;

  /* ---------- Les jeux à niveaux (SAUVEGARDES de @foliii/protocol) ---------- */

  /** Révision 0 : jamais joué. */
  lireJeu(jeu: JeuGarde, joueurId: string): Promise<{ progression: unknown; revision: number }>;
  /** false si la progression n'est plus à `revisionAttendue`. `lundi` : AAAA-MM-JJ. */
  enregistrerJeu(
    jeu: JeuGarde,
    joueurId: string,
    ligne: { progression: unknown; gagnes: number; points: number },
    revisionAttendue: number,
    lundi: string,
  ): Promise<boolean>;
  /** Qui n'a jamais joué est absent. */
  rangsJeuDe(jeu: JeuGarde, ids: readonly string[]): Promise<Map<string, RangJeuLigne>>;

  /* ---------- Duels de Popcorn Cannon (migration 20261226220000_cannon_duels.sql) ---------- */

  /** Tous les duels du joueur (sans leurs tirs : `donnees` y est nul). */
  listerDuelsCannon(joueurId: string): Promise<DuelCannonLigne[]>;
  /** Le duel de ces deux joueurs, dans n'importe quel ordre. */
  lireDuelCannon(x: string, y: string): Promise<DuelCannonLigne | null>;
  /** Range la ligne si sa révision n'a pas bougé (0 : pas encore de ligne). false : à relire. */
  ecrireDuelCannon(l: DuelCannonLigne): Promise<boolean>;
  /** Le joueur a ce duel sous les yeux : inutile de lui envoyer une notification. */
  noterPresenceDuelCannon(joueurId: string, autreId: string, le: Date): Promise<void>;
  /** Une seule ligne par joueur : la dernière remplace celle d'avant. */
  noterPresentCannon(l: PresentCannonLigne): Promise<void>;
  /** Qui n'a jamais ouvert le jeu est absent. */
  presentsCannon(ids: readonly string[]): Promise<Map<string, PresentCannonLigne>>;

  /* ---------- Défis entre amis (migration 20261227233000_defis.sql) ---------- */

  /** Les défis du joueur dans ce jeu, ou dans tous (sans leur trace, qui y est nulle). */
  listerDefis(joueurId: string, jeu?: string): Promise<DefiLigne[]>;
  /** Le défi de ces deux joueurs, dans n'importe quel ordre. */
  lireDefi(jeu: string, x: string, y: string): Promise<DefiLigne | null>;
  /** Range la ligne si sa révision n'a pas bougé (0 : pas encore de ligne). false : à relire. */
  ecrireDefi(l: DefiLigne): Promise<boolean>;
  noterPresentDefis(joueurId: string, jeu: string, le: Date): Promise<void>;
  /** Ceux de ces joueurs qui sont dans ce jeu depuis cet instant. */
  presentsDefis(jeu: string, ids: readonly string[], depuis: Date): Promise<Set<string>>;

  /* ---------- Popcorn Machine (migration 20261226100000_machine.sql) ---------- */

  /** Garde le plus loin et le rend. `lundi` : AAAA-MM-JJ. */
  enregistrerMachine(joueurId: string, finis: number, lundi: string): Promise<number>;
  /** Qui n'a jamais joué est absent. */
  rangsMachineDe(ids: readonly string[]): Promise<Map<string, RangMachineLigne>>;

  /* ---------- Plantages (migration 20261227230000_plantages.sql) ---------- */

  /** Compte un plantage et oublie les vieux ; vrai s'il est nouveau, ou revenu après réparation. */
  noterPlantage(plantage: Plantage & { version: string }, oublierAvant: string): Promise<boolean>;
  /** Le plus récent d'abord. */
  listerPlantages(): Promise<PlantageVu[]>;
  /** false : il n'existe pas. */
  reparerPlantage(id: number, le: string): Promise<boolean>;
  listerAdmins(): Promise<string[]>;

  /* ---------- Statistiques (migration 20261226140000_statistiques.sql) ---------- */

  /** Une partie déjà connue ne compte qu'une fois ; celles d'avant ce jour sont oubliées. */
  noterParties(joueurId: string, parties: PartieFinie[], oublierAvant: string): Promise<void>;
  /** Depuis ce jour compris (AAAA-MM-JJ) ; oublie aussi les parties d'avant `oublierAvant`. */
  statistiques(depuis: string, oublierAvant: string): Promise<Statistiques>;

  /* ---------- Temps de jeu et parents (migrations …_parents.sql, …_parents_code.sql) ---------- */

  /** Garde le plus grand total de chaque ligne ; rend les secondes de `jour` sur ses autres appareils. */
  noterTemps(joueurId: string, temps: NoterTemps, oublierAvant: string): Promise<number>;
  /** Tous appareils confondus, depuis ce jour compris. */
  lireTemps(joueurId: string, depuis: string): Promise<PageParents['temps']>;
  /** null : ses parents n'ont pas de lien. */
  parentsDe(joueurId: string): Promise<ParentsLigne | null>;
  parentsParJeton(jeton: string): Promise<ParentsLigne | null>;
  /** Le lien qu'il a déjà, sinon celui-ci. */
  creerParents(joueurId: string, jeton: string): Promise<string>;
  /** Pour un compte créé après cet instant et sans parents ; sinon false. `code` : son empreinte. */
  creerParentsCode(
    joueurId: string,
    jeton: string,
    code: string,
    creeApres: Date,
  ): Promise<boolean>;
  /** Compte l'essai. `bloque` : trop d'erreurs, même le bon code attend. */
  essayerCodeParents(joueurId: string, code: string): Promise<{ bon: boolean; bloque: boolean }>;
  changerCodeParents(jeton: string, code: string): Promise<boolean>;
  /** Coupe le lien et enlève les limites et le code. */
  couperParents(joueurId: string): Promise<void>;
  reglerLimites(jeton: string, limites: Limites): Promise<boolean>;
  donnerPlus(jeton: string, jour: string, minutes: number): Promise<boolean>;
  /** L'enfant demande plus de temps. false : pas de parents reliés. */
  demanderPlus(joueurId: string, quand: Date): Promise<boolean>;
}

/** Un même jeu le même jour sur deux appareils : une seule ligne. */
export function sommerTemps(lignes: PageParents['temps']): PageParents['temps'] {
  const sommes = new Map<string, PageParents['temps'][number]>();
  for (const { jour, jeu, secondes } of lignes) {
    const cle = `${jour} ${jeu}`;
    sommes.set(cle, { jour, jeu, secondes: secondes + (sommes.get(cle)?.secondes ?? 0) });
  }
  return [...sommes.values()];
}

export type ParentsLigne = {
  joueurId: string;
  jeton: string;
  limites: Limites;
  plus: ReglesTemps['plus'];
  /** Instant (ms) de la demande en attente. */
  demandeLe: number | null;
  /** Les parents ont choisi un code. */
  aCode: boolean;
};

/** Ami → jeu → niveaux gagnés. */
export type RecordsVus = Record<string, Record<string, number>>;

/** Des phrases françaises, traduites à l'envoi dans la langue de l'appareil. */
export type MessageLigne = {
  titre: string;
  texte: string;
  valeurs: Record<string, string | number>;
  /** Où mène la notification (« /farm/ »). */
  adresse: string;
  jeu?: string;
};

export type AttenteLigne = {
  id: number;
  etiquette: string;
  message: MessageLigne;
  appareil: {
    id: number;
    endpoint: string;
    p256dh: string;
    auth: string;
    langue: Langue;
    fuseau: string;
  };
};

export type RangMachineLigne = {
  /** Niveaux gagnés, et ceux gagnés depuis `lundi`. */
  finis: number;
  semaine: number;
  lundi: string | null;
};

export type RangJeuLigne = {
  /** Niveaux gagnés. */
  gagnes: number;
  points: number;
  /** Points gagnés depuis `lundi` (AAAA-MM-JJ), qui peut être celui d'une vieille semaine. */
  semaine: number;
  lundi: string | null;
};

export type PopLigne = {
  progression: unknown;
  revision: number;
  bonus: number;
  gouters: number;
  fleurs: number;
  /** Le lot tiré ce jour-là (id de LOTS_POP) ; null : pas encore ouvert. */
  lot: string | null;
  bouquet: boolean;
  puzzle: number;
};

export type RangPopLigne = {
  joueurId: string;
  semaine: number;
  toujours: number;
  puzzle: number;
};

export type RecordMetalLigne = {
  joueurId: string;
  niveau: string;
  score: number;
  heros: string;
  /** La plus dure où le niveau a été fini. */
  difficulte: DifficulteMetal;
};

/** `majLe` en ISO 8601. */
export type PartieMetalLigne = {
  emplacement: number;
  revision: number;
  majLe: string;
  donnees: unknown;
};

/** Une amitié ou une demande, vue du joueur : `autre` est l'autre joueur. */
export type AmitieLigne = {
  autreId: string;
  autrePseudo: string;
  autreAvatar: Avatar;
  etat: 'demande' | 'amis';
  /** La demande vient de moi (sans objet une fois amis). */
  demandeParMoi: boolean;
};

export type ResultatDemande =
  | 'joueurInconnu'
  | 'demande'
  | 'amis'
  | 'dejaDemande'
  | 'dejaAmis'
  | 'soiMeme'
  | 'tropDAmis'
  | 'tropDeDemandes';

export type ResultatNumero = Exclude<ResultatDemande, 'demande' | 'dejaDemande'>;

export type SuggestionLigne = { id: string; pseudo: string; avatar: Avatar; par: string[] };

export type GroupeLigne = {
  id: number;
  nom: string;
  membres: { id: string; pseudo: string; avatar: Avatar }[];
};

export type ReglageGroupe = {
  id: number | null;
  nom: string;
  auteur: string;
  ajouter: string[];
  retirer: string[];
};

/** Valeurs retenues (décimales) ; `majLe` en ms. */
export type ClassementLigne = { xp: number; carnet: number; niveau: number; majLe: number };

/** Un cadeau en attente. `contenu` est revérifié par l'API ; `dePseudo` null : donneur supprimé. */
export type CadeauLigne = { id: number; dePseudo: string | null; contenu: unknown; creeLe: string };

export type EmojiLigne = {
  id: number;
  dePseudo: string;
  emoji: string;
  creeLe: string;
  lu: boolean;
};

export type NouvellesLigne = {
  cadeaux: CadeauLigne[];
  emojis: EmojiLigne[];
  /** Demandes d'ami reçues en attente. */
  demandes: number;
  /** Cadeaux offerts par ce joueur ce jour-là. */
  cadeauxDuJour: number;
};

export type OffrirLigne = {
  donneur: string;
  pour: string;
  donnees: unknown;
  version: number;
  revisionAttendue: number;
  contenu: unknown;
  /** Jour de Zurich (AAAA-MM-JJ). */
  jour: string;
  maxParJour: number;
};

export type OuvrirLigne = {
  joueurId: string;
  cadeauId: number;
  donnees: unknown;
  version: number;
  revisionAttendue: number;
};

export type JoueurLigne = { id: string; pseudo: string; avatar: Avatar; admin: boolean };

/** `vuLe` : dernière sauvegarde dans un jeu, rien d'autre n'est noté ; null : aucune. ISO 8601. */
export type JoueurVuLigne = JoueurLigne & {
  creeLe: string;
  vuLe: string | null;
  testeur: boolean;
  pause: boolean;
};

export type AnnonceLigne = { id: number; texte: string; finitLe: string };

/** `sessionsDepuis` (ms) : jetons d'accès émis avant refusés ; null : aucun refus. */
export type JoueurSession = JoueurLigne & { sessionsDepuis: number | null; pause: boolean };

export type SauvegardeLigne = {
  id: number;
  jeu: 'farm' | 'metal';
  faiteLe: string;
  donnees: unknown;
};

export type Tentative = { id: number; echecsPseudo: number; echecsIp: number };

export type NouveauJoueur = {
  id: string;
  pseudo: string;
  pseudoCle: string;
  invitationId: number;
  ferme: unknown;
  version: number;
};

export type FermeLigne = { donnees: unknown; revision: number };

export type NouvelleInvitation = {
  codeHash: string;
  /** En clair, pour la renvoyer ; effacé dès qu'elle est utilisée. */
  code: string;
  nom: string;
  apercu: string;
  creePar: string;
  /** ISO 8601. */
  expireLe: string | null;
  places: number;
  pieces: number | null;
  amis: string[];
  groupe: number | null;
};

export type InvitationServie = {
  creePar: string | null;
  nom: string;
  pieces: number | null;
  amis: string[];
  groupe: number | null;
};

/** Dates en ISO 8601 avec fuseau. */
export type InvitationLigne = {
  id: number;
  apercu: string;
  nom: string;
  code: string | null;
  places: number;
  /** Comptes créés avec une invitation à plusieurs. Chacun a aussi sa propre ligne. */
  arrives: number;
  groupe: number | null;
  /** Pseudo du joueur qui l'a utilisée. */
  utiliseePar: string | null;
  reserveLe: string | null;
  utiliseLe: string | null;
  expireLe: string | null;
  creeLe: string;
};

export type AvisLigne = {
  id: number;
  pseudo: string;
  humeur: Humeur;
  texte: string;
  ecran: string | null;
  version: string | null;
  lu: boolean;
  fait: boolean;
  reponse: string | null;
  creeLe: string;
};
