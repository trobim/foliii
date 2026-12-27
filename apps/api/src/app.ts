import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { JEUX_GARDES, type Sante } from '@foliii/protocol';
import { AuthIndisponible, creerAuthSupabase } from './auth.ts';
import { LIMITES, erreur, versionDuSite, type Deps, type Env } from './contexte.ts';
import { creerDepotSupabase } from './depotSupabase.ts';
import { creerPousser } from './pousse.ts';
import { accueil } from './routes/accueil.ts';
import { admin } from './routes/admin.ts';
import { amis, cadeaux } from './routes/amis.ts';
import { autocollants } from './routes/autocollants.ts';
import { avis } from './routes/avis.ts';
import { routesJeu } from './routes/jeu.ts';
import { lettres } from './routes/lettres.ts';
import { champions } from './routes/champions.ts';
import { cadeauJour } from './routes/cadeauJour.ts';
import { compte } from './routes/compte.ts';
import { ferme } from './routes/ferme.ts';
import { notifications } from './routes/notifications.ts';
import { metal } from './routes/metal.ts';
import { pop } from './routes/pop.ts';
import { defis } from './routes/defis.ts';
import { cannon } from './routes/cannon.ts';
import { machine } from './routes/machine.ts';
import { parties } from './routes/parties.ts';
import { parents } from './routes/parents.ts';
import { temps } from './routes/temps.ts';
import { plantages } from './routes/plantages.ts';

export type { Deps } from './contexte.ts';

function environnement(): Sante['env'] {
  const v = process.env.VERCEL_ENV;
  return v === 'production' || v === 'preview' ? v : 'development';
}

/** Le site de ce déploiement : le vrai en production, celui de la branche sur un aperçu. */
function site(): string {
  const hote =
    environnement() === 'production'
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : (process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL);
  return hote ? `https://${hote}` : 'http://localhost:5173';
}

/**
 * L'API du jeu. Tout ce que le jeu lit ou écrit passe par ici : le serveur fait foi.
 * `deps` (base, authentification, heure) est injecté ; une fonction qui rend null signifie
 * « serveur pas configuré » : /api/health répond quand même, le reste répond 503.
 */
export function creerApp(deps: Deps | (() => Deps | null)) {
  const lireDeps = typeof deps === 'function' ? deps : () => deps;
  const app = new Hono<Env>().basePath('/api');

  app.get('/health', (c) => {
    const corps: Sante = {
      ok: true,
      jeu: 'Guinea Pig Foliii',
      version: versionDuSite(),
      env: environnement(),
    };
    return c.json(corps);
  });

  // Jetons, codes et fermes ne doivent jamais rester dans un cache.
  app.use('*', async (c, suite) => {
    await suite();
    c.header('Cache-Control', 'no-store');
  });
  app.use(
    '*',
    bodyLimit({
      maxSize: LIMITES.corpsMaxOctets,
      onError: (c) => erreur(c, 'fermeInvalide', 413),
    }),
  );
  app.use('*', async (c, suite) => {
    let d: Deps | null;
    try {
      d = lireDeps();
    } catch {
      d = null;
    }
    if (!d) return erreur(c, 'interne', 503);
    c.set('deps', d);
    await suite();
  });

  app.route('/compte', compte);
  app.route('/ferme', ferme);
  app.route('/avis', avis);
  app.route('/lettres', lettres);
  app.route('/notifications', notifications);
  app.route('/admin', admin);
  app.route('/accueil', accueil);
  app.route('/amis', amis);
  app.route('/cadeaux', cadeaux);
  app.route('/metal', metal);
  app.route('/champions', champions);
  app.route('/autocollants', autocollants);
  app.route('/cadeau-jour', cadeauJour);
  app.route('/pop', pop);
  app.route('/defis', defis);
  for (const jeu of JEUX_GARDES) app.route(`/${jeu}`, jeu === 'cannon' ? cannon : routesJeu(jeu));
  app.route('/machine', machine);
  app.route('/parties', parties);
  app.route('/temps', temps);
  app.route('/parents', parents);
  app.route('/plantages', plantages);

  app.notFound((c) => erreur(c, 'interne', 404));
  // Jamais le corps de la requête dans les journaux (codes, jetons).
  app.onError((err, c) => {
    console.error('[api] erreur :', err.message);
    // Auth en panne (réseau, 5xx, 429, JWKS) : réessayer plus tard, rien n'est compté.
    if (err instanceof AuthIndisponible) return erreur(c, 'interne', 503);
    return erreur(c, 'interne', 500);
  });
  return app;
}

/**
 * Dépendances réelles, construites au premier appel (pas au chargement du module) :
 * SUPABASE_URL et SUPABASE_SECRET_KEY, lues seulement côté serveur.
 */
let reelles: Deps | null | undefined;
function depsReelles(): Deps | null {
  if (reelles !== undefined) return reelles;
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SECRET_KEY;
  reelles =
    url && cle
      ? {
          depot: creerDepotSupabase(url, cle),
          auth: creerAuthSupabase(url, cle),
          maintenant: () => Date.now(),
          pousser: creerPousser(site()),
          site: site(),
          apercu: process.env.VERCEL_ENV === 'preview',
        }
      : null;
  return reelles;
}

export const app = creerApp(depsReelles);

export default app;
