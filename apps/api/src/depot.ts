import type { Avis, Humeur } from '@foliii/protocol';

/**
 * Tout ce que l'API lit et écrit dans la base. L'implémentation réelle (depotSupabase.ts) passe
 * par supabase-js avec la clé secrète ; les tests utilisent un faux dépôt en mémoire.
 * Les opérations qui doivent être atomiques sont faites d'un seul coup par la base
 * (fonctions SQL de la migration 20261212150000_comptes.sql).
 */
export interface Depot {
  joueurParId(id: string): Promise<JoueurLigne | null>;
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

  /** Connexions ratées pour ce pseudo depuis `depuis`. */
  compterEchecs(pseudoCle: string, depuis: Date): Promise<number>;
  /** Note une connexion ratée. */
  noterEchec(pseudoCle: string, depuis: Date): Promise<void>;

  /** Ajoute l'avis si le joueur en a envoyé moins de `maxParJour` en 24 h (atomique). */
  ajouterAvis(joueurId: string, avis: Avis, maxParJour: number): Promise<boolean>;

  creerInvitation(invitation: NouvelleInvitation): Promise<void>;
  listerInvitations(): Promise<InvitationLigne[]>;
  listerAvis(): Promise<AvisLigne[]>;
  /** false si l'avis n'existe pas. */
  marquerAvisLu(id: number): Promise<boolean>;
}

export type JoueurLigne = { id: string; pseudo: string; admin: boolean };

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
