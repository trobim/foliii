import type { Context, MiddlewareHandler } from 'hono';
import type { CodeErreur } from '@foliii/protocol';
import type { Authentification } from './auth.ts';
import type { Depot, JoueurLigne } from './depot.ts';

/** Ce dont l'API a besoin, injecté (réel dans app.ts, faux dans les tests). */
export type Deps = {
  depot: Depot;
  auth: Authentification;
  /** Heure actuelle (ms). */
  maintenant: () => number;
};

export type Env = { Variables: { deps: Deps; joueur: JoueurLigne } };

/** Limites techniques de l'API (pas des chiffres de jeu). */
export const LIMITES = {
  /** Taille maximale d'un corps de requête. */
  corpsMaxOctets: 300 * 1024,
  /** Connexions ratées permises par pseudo… */
  echecsConnexion: 10,
  /** …sur cette fenêtre glissante. */
  fenetreEchecsMs: 15 * 60 * 1000,
} as const;

type Statut = 400 | 401 | 403 | 404 | 409 | 413 | 429 | 500 | 503;

/** Réponse d'erreur `{ erreur }` (ErreurSchema). */
export const erreur = (c: Context, code: CodeErreur, statut: Statut) =>
  c.json({ erreur: code }, statut);

/** Corps JSON de la requête, ou undefined s'il n'est pas du JSON. */
export async function lireJson(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    return undefined;
  }
}

/**
 * Exige un jeton Supabase valide (`Authorization: Bearer …`) et un joueur existant ;
 * sinon 401 `nonConnecte`. Le joueur est ensuite dans `c.get('joueur')`.
 */
export const exigerJoueur: MiddlewareHandler<Env> = async (c, suite) => {
  const entete = c.req.header('Authorization') ?? '';
  const jeton = /^Bearer (\S+)$/.exec(entete)?.[1];
  if (!jeton) return erreur(c, 'nonConnecte', 401);
  const { auth, depot } = c.get('deps');
  const id = await auth.verifier(jeton);
  if (!id) return erreur(c, 'nonConnecte', 401);
  const joueur = await depot.joueurParId(id);
  if (!joueur) return erreur(c, 'nonConnecte', 401);
  c.set('joueur', joueur);
  await suite();
};

/** Exige un joueur admin ; sinon 403 `pasAdmin`. À placer après `exigerJoueur`. */
export const exigerAdmin: MiddlewareHandler<Env> = async (c, suite) => {
  if (!c.get('joueur').admin) return erreur(c, 'pasAdmin', 403);
  await suite();
};
