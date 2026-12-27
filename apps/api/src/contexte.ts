import type { Context, MiddlewareHandler } from 'hono';
import type { CodeErreur } from '@foliii/protocol';
import type { Authentification } from './auth.ts';
import type { Depot, JoueurLigne } from './depot.ts';
import type { Pousser } from './pousse.ts';

/** Ce dont l'API a besoin, injecté (réel dans app.ts, faux dans les tests). */
export type Deps = {
  depot: Depot;
  auth: Authentification;
  /** Heure actuelle (ms). */
  maintenant: () => number;
  /** Envoie une notification à un appareil. */
  pousser: Pousser;
  /** L'adresse du site (« https://… ») où mènent les notifications. */
  site: string;
  /** Un aperçu, pour essayer : tout part tout de suite, sans nuit ni limite par jour. */
  apercu: boolean;
};

export type Env = { Variables: { deps: Deps; joueur: JoueurLigne } };

/** Limites techniques de l'API (pas des chiffres de jeu). */
export const LIMITES = {
  /** Taille maximale d'un corps de requête. */
  corpsMaxOctets: 300 * 1024,
  /** Tentatives de connexion ratées permises par pseudo… */
  echecsConnexion: 10,
  /** …et par adresse IP (plusieurs enfants peuvent partager une box)… */
  echecsConnexionIp: 30,
  /** …sur cette fenêtre glissante. */
  fenetreEchecsMs: 15 * 60 * 1000,
} as const;

/** Le commit publié. */
export const versionDuSite = (): string =>
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'local';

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

/** Le numéro d'une ligne lu dans l'adresse ; null s'il est mal formé. */
export const idLigne = (brut: string): number | null =>
  /^[1-9][0-9]{0,15}$/.test(brut) ? Number(brut) : null;

/**
 * Exige un jeton Supabase valide (`Authorization: Bearer …`) et un joueur existant ;
 * sinon 401 `nonConnecte`. Le joueur est ensuite dans `c.get('joueur')`.
 */
export const exigerJoueur: MiddlewareHandler<Env> = async (c, suite) => {
  const entete = c.req.header('Authorization') ?? '';
  const jeton = /^Bearer (\S+)$/.exec(entete)?.[1];
  if (!jeton) return erreur(c, 'nonConnecte', 401);
  const { auth, depot } = c.get('deps');
  const verifie = await auth.verifier(jeton);
  if (!verifie) return erreur(c, 'nonConnecte', 401);
  const joueur = await depot.joueurParId(verifie.id);
  if (!joueur) return erreur(c, 'nonConnecte', 401);
  // Sessions fermées par l'admin (code redonné) : les anciens jetons d'accès ne valent plus.
  if (joueur.sessionsDepuis !== null && verifie.emisLe < joueur.sessionsDepuis) {
    return erreur(c, 'nonConnecte', 401);
  }
  // En pause : rien ne se lit ni ne s'écrit ; les jeux gardent tout sur l'appareil.
  if (joueur.pause) return erreur(c, 'enPause', 403);
  const { id, pseudo, avatar, admin } = joueur;
  c.set('joueur', { id, pseudo, avatar, admin });
  await suite();
};

/**
 * Adresse IP du client : premier élément de `x-forwarded-for` (posé par Vercel, qui écrase
 * celui du client), sinon `x-real-ip`. null si absente ou illisible.
 */
export function adresseIp(c: Context): string | null {
  const premiere = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const ip = premiere || c.req.header('x-real-ip')?.trim();
  return ip && ip.length <= 64 && /^[0-9a-fA-F.:]+$/.test(ip) ? ip : null;
}

/** Exige un joueur admin ; sinon 403 `pasAdmin`. À placer après `exigerJoueur`. */
export const exigerAdmin: MiddlewareHandler<Env> = async (c, suite) => {
  if (!c.get('joueur').admin) return erreur(c, 'pasAdmin', 403);
  await suite();
};
