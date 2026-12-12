import { createClient, isAuthWeakPasswordError } from '@supabase/supabase-js';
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
  /** null : identifiants faux. */
  seConnecter(email: string, motDePasse: string): Promise<Session | null>;
  /** null : jeton de rafraîchissement refusé. */
  rafraichir(refreshToken: string): Promise<Session | null>;
  /** Id de l'utilisateur si le jeton d'accès est valide, sinon null. */
  verifier(accessToken: string): Promise<string | null>;
  changerMotDePasse(id: string, motDePasse: string): Promise<boolean>;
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
export function creerAuthSupabase(url: string, cleSecrete: string): Authentification {
  const admin = createClient(url, cleSecrete, OPTIONS);
  // Un client neuf par connexion : aucune session gardée entre deux appels ni partagée.
  const neuf = () => createClient(url, cleSecrete, OPTIONS);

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
    async seConnecter(email, motDePasse) {
      const { data, error } = await neuf().auth.signInWithPassword({
        email,
        password: motDePasse,
      });
      if (error) return null;
      return versSession(data.session, Date.now());
    },
    async rafraichir(refreshToken) {
      const { data, error } = await neuf().auth.refreshSession({ refresh_token: refreshToken });
      if (error) return null;
      return versSession(data.session, Date.now());
    },
    async verifier(accessToken) {
      try {
        const { data, error } = await admin.auth.getClaims(accessToken);
        if (error || !data) return null;
        const { sub, role } = data.claims;
        return typeof sub === 'string' && role === 'authenticated' ? sub : null;
      } catch {
        // Jeton mal formé : getClaims lève au lieu de rendre une erreur.
        return null;
      }
    },
    async changerMotDePasse(id, motDePasse) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: motDePasse });
      if (error) console.error('[api] changement de code refusé :', error.code ?? error.status);
      return !error;
    },
  };
}
