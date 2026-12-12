import type { Avis, Humeur } from '@foliii/protocol';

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

  creerInvitation(invitation: NouvelleInvitation): Promise<void>;
  listerInvitations(): Promise<InvitationLigne[]>;
  listerAvis(): Promise<AvisLigne[]>;
  /** false si l'avis n'existe pas. */
  marquerAvisLu(id: number): Promise<boolean>;
}

export type JoueurLigne = { id: string; pseudo: string; admin: boolean };

/** `sessionsDepuis` (ms) : jetons d'accès émis avant refusés ; null : aucun refus. */
export type JoueurSession = JoueurLigne & { sessionsDepuis: number | null };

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
  apercu: string;
  creePar: string;
  /** ISO 8601. */
  expireLe: string | null;
};

/** Dates en ISO 8601 avec fuseau. */
export type InvitationLigne = {
  id: number;
  apercu: string;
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
  creeLe: string;
};
