import {
  AuthInvalidJwtError,
  createClient,
  isAuthApiError,
  isAuthWeakPasswordError,
} from '@supabase/supabase-js';
import type { Session } from '@foliii/protocol';

/**
 * Supabase Auth vu par l'API. Les comptes sont créés ici (jamais par le navigateur), avec un
 * e-mail technique sans lien avec l'enfant. L'implémentation réelle est plus bas ; les tests
 * utilisent une fausse authentification en mémoire.
 */
export interface Authentification {
  /** Crée un utilisateur confirmé d'office avec cet id. */
  creerUtilisateur(
    id: string,
    email: string,
    motDePasse: string,
  ): Promise<'ok' | 'motDePasseFaible' | 'echec'>;
  /** Annule une création (le joueur n'a pas pu être enregistré). */
  supprimerUtilisateur(id: string): Promise<void>;
  /** Efface le compte et, par cascade, tout ce que la base garde de ce joueur. false : refusé. */
  effacerUtilisateur(id: string): Promise<boolean>;
  /**
   * null : identifiants faux (vrai refus d'Auth). Une panne (réseau, 5xx, 429) lève
   * `AuthIndisponible` : ce n'est pas un échec de connexion.
   */
  seConnecter(email: string, motDePasse: string): Promise<Session | null>;
  /** null : jeton de rafraîchissement refusé. Panne : lève `AuthIndisponible`. */
  rafraichir(refreshToken: string): Promise<Session | null>;
  /**
   * Id de l'utilisateur si le jeton d'accès est valide, null s'il est faux ou expiré.
   * Panne (JWKS injoignable, réseau, 5xx) : lève `AuthIndisponible`.
   */
  verifier(accessToken: string): Promise<JetonVerifie | null>;
  changerMotDePasse(id: string, motDePasse: string): Promise<boolean>;
  /**
   * Ferme toutes les sessions du compte (jetons de rafraîchissement révoqués) : connexion avec
   * le code donné puis déconnexion « global ». Les jetons d'accès déjà émis restent valides
   * pour Supabase jusqu'à leur expiration : l'API les refuse elle-même (`sessionsDepuis`).
   * Lève une erreur si Auth refuse ou ne répond pas.
   */
  fermerSessions(email: string, motDePasse: string): Promise<void>;
}

/** Jeton d'accès vérifié : l'utilisateur et l'instant d'émission (ms). */
export type JetonVerifie = { id: string; emisLe: number };

/** Supabase Auth ne répond pas comme prévu (réseau, 5xx, 429, JWKS) : l'API répond 503. */
export class AuthIndisponible extends Error {
  constructor(quoi: string, detail?: string | number) {
    super(`auth indisponible : ${quoi} (${detail ?? 'inconnu'})`);
    this.name = 'AuthIndisponible';
  }
}

/** Statuts d'Auth qui veulent dire « refusé » (identifiants ou jeton faux), pas « en panne ». */
const STATUTS_REFUS = new Set([400, 401, 403]);

/**
 * Vrai refus d'Auth : AuthApiError 400/401/403, ou jeton d'accès mal formé, mal signé ou
 * expiré (AuthInvalidJwtError, levé avant tout appel réseau). Tout le reste est une panne.
 */
export function estRefus(error: unknown): boolean {
  if (error instanceof AuthInvalidJwtError) return true;
  return isAuthApiError(error) && STATUTS_REFUS.has(error.status);
}

/** Rend null pour un refus, lève `AuthIndisponible` pour toute autre erreur. */
function refusOuPanne(quoi: string, error: unknown): null {
  if (estRefus(error)) return null;
  const e = error as { code?: string; status?: number; name?: string } | null;
  throw new AuthIndisponible(quoi, e?.code ?? e?.status ?? e?.name);
}

/** E-mail technique d'un joueur : dérivé de son id, jamais de son pseudo ni d'une vraie adresse. */
export const emailTechnique = (id: string) => `j-${id}@joueurs.foliii.invalid`;

const OPTIONS = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

type SessionSupabase = { access_token: string; refresh_token: string; expires_at?: number };

function versSession(s: SessionSupabase | null | undefined, maintenant: number): Session | null {
  if (!s?.access_token || !s.refresh_token) return null;
  return {
    accessToken: s.access_token,
    refreshToken: s.refresh_token,
    expireLe: s.expires_at ? s.expires_at * 1000 : maintenant + 3600_000,
  };
}

/** Implémentation supabase-js (clé secrète). Ne journalise jamais un mot de passe ni un jeton. */
export function creerAuthSupabase(
  url: string,
  cleSecrete: string,
  /** Pour les tests seulement : remplace le fetch global. */
  fetchTest?: typeof fetch,
): Authentification {
  const options = fetchTest ? { ...OPTIONS, global: { fetch: fetchTest } } : OPTIONS;
  const admin = createClient(url, cleSecrete, options);
  // Un client neuf par connexion : aucune session gardée entre deux appels ni partagée.
  const neuf = () => createClient(url, cleSecrete, options);

  return {
    async creerUtilisateur(id, email, motDePasse) {
      const { error } = await admin.auth.admin.createUser({
        id,
        email,
        password: motDePasse,
        email_confirm: true,
      });
      if (!error) return 'ok';
      if (isAuthWeakPasswordError(error) || error.code === 'weak_password')
        return 'motDePasseFaible';
      console.error('[api] création Auth refusée :', error.code ?? error.status);
      return 'echec';
    },
    async supprimerUtilisateur(id) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) console.error('[api] suppression Auth refusée :', error.code ?? error.status);
    },
    async effacerUtilisateur(id) {
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) console.error('[api] effacement refusé :', error.code ?? error.status);
      return !error;
    },
    async seConnecter(email, motDePasse) {
      let resultat;
      try {
        resultat = await neuf().auth.signInWithPassword({ email, password: motDePasse });
      } catch (e) {
        return refusOuPanne('connexion', e);
      }
      if (resultat.error) return refusOuPanne('connexion', resultat.error);
      return versSession(resultat.data.session, Date.now());
    },
    async rafraichir(refreshToken) {
      let resultat;
      try {
        resultat = await neuf().auth.refreshSession({ refresh_token: refreshToken });
      } catch (e) {
        return refusOuPanne('rafraîchir', e);
      }
      if (resultat.error) return refusOuPanne('rafraîchir', resultat.error);
      return versSession(resultat.data.session, Date.now());
    },
    async verifier(accessToken) {
      let resultat;
      try {
        resultat = await admin.auth.getClaims(accessToken);
      } catch (e) {
        // Jeton illisible (JSON cassé dans l'en-tête ou la charge) : getClaims lève.
        if (e instanceof SyntaxError) return null;
        return refusOuPanne('vérifier', e);
      }
      if (resultat.error) return refusOuPanne('vérifier', resultat.error);
      if (!resultat.data) return null;
      const { sub, role, iat } = resultat.data.claims;
      if (typeof sub !== 'string' || role !== 'authenticated' || typeof iat !== 'number') {
        return null;
      }
      return { id: sub, emisLe: iat * 1000 };
    },
    async changerMotDePasse(id, motDePasse) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: motDePasse });
      if (error) console.error('[api] changement de code refusé :', error.code ?? error.status);
      return !error;
    },
    async fermerSessions(email, motDePasse) {
      const { data, error } = await neuf().auth.signInWithPassword({ email, password: motDePasse });
      if (error || !data.session) {
        throw new AuthIndisponible('fermer sessions', error?.code ?? error?.status);
      }
      const sortie = await admin.auth.admin.signOut(data.session.access_token, 'global');
      if (sortie.error) {
        throw new AuthIndisponible('fermer sessions', sortie.error.code ?? sortie.error.status);
      }
    },
  };
}
