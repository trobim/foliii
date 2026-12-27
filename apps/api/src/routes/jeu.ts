import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  SAUVEGARDE_MAX_OCTETS,
  SAUVEGARDES,
  lireEtatJeu,
  type EtatJeu,
  type JeuGarde,
  type LigneClassementJeu,
  type Sauvegarde,
} from '@foliii/protocol';
import { jourDe, lundiDe } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { moiEtMesAmis } from '../entreAmis.ts';

/** Un jeu à niveaux : la progression et le classement du joueur connecté. */
export function routesJeu(jeu: JeuGarde): Hono<Env> {
  const s: Sauvegarde<unknown> = SAUVEGARDES[jeu];
  const routes = new Hono<Env>();

  routes.use('*', exigerJoueur);
  routes.use(
    '*',
    bodyLimit({
      maxSize: SAUVEGARDE_MAX_OCTETS,
      onError: (c) => erreur(c, 'partieInvalide', 413),
    }),
  );

  /** Une progression abîmée est montrée absente : la prochaine sauvegarde prend sa place. */
  const relire = (donnees: unknown) => s.schema.safeParse(donnees).data ?? null;

  routes.get('/moi', async (c) => {
    const { progression } = await c.get('deps').depot.lireJeu(jeu, c.get('joueur').id);
    return c.json({ progression: relire(progression) } satisfies EtatJeu<unknown>, 200);
  });

  /** Garde le meilleur des deux côtés : jamais de conflit, rien ne se perd. */
  routes.put('/progression', async (c) => {
    const envoyee = lireEtatJeu(s, await lireJson(c))?.progression;
    if (!envoyee) return erreur(c, 'partieInvalide', 400);
    const { depot, maintenant } = c.get('deps');
    const { id } = c.get('joueur');
    const lundi = lundiDe(jourDe(maintenant()));
    // Un autre appareil peut écrire entre la lecture et l'écriture : on relit et on recommence.
    for (let essai = 0; essai < 5; essai++) {
      const l = await depot.lireJeu(jeu, id);
      const avant = relire(l.progression);
      const progression = avant ? s.fusionner(avant, envoyee) : envoyee;
      const ligne = { progression, gagnes: s.gagnes(progression), points: s.points(progression) };
      if (await depot.enregistrerJeu(jeu, id, ligne, l.revision, lundi))
        return c.json({ progression } satisfies EtatJeu<unknown>, 200);
    }
    return erreur(c, 'interne', 503);
  });

  /** Les points du joueur et de ses amis acceptés, personne d'autre. */
  routes.get('/classement', async (c) => {
    const { depot, maintenant } = c.get('deps');
    const joueurs = await moiEtMesAmis(depot, c.get('joueur'));
    const rangs = await depot.rangsJeuDe(
      jeu,
      joueurs.map((j) => j.id),
    );
    const lundi = lundiDe(jourDe(maintenant()));
    const lignes: LigneClassementJeu[] = joueurs.map(({ id, ...joueur }) => {
      const r = rangs.get(id);
      return {
        ...joueur,
        semaine: r?.lundi === lundi ? r.semaine : 0,
        toujours: r?.points ?? 0,
      };
    });
    return c.json({ lignes }, 200);
  });

  return routes;
}
