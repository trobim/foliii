import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  EnregistrerSteamSchema,
  STEAM_MAX_OCTETS,
  ProgressionSteamSchema,
  PseudoSchema,
  fusionnerSteam,
  pointsSteam,
  type EtatSteam,
  type LigneClassementSteam,
} from '@foliii/protocol';
import { jourDe, lundiDe } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Popcorn Steam : la progression et le classement du joueur connecté. */
export const steam = new Hono<Env>();

steam.use('*', exigerJoueur);
steam.use(
  '*',
  bodyLimit({ maxSize: STEAM_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

/** Une progression abîmée est montrée absente : la prochaine sauvegarde prend sa place. */
const relire = (donnees: unknown) => ProgressionSteamSchema.safeParse(donnees).data ?? null;

steam.get('/moi', async (c) => {
  const { progression } = await c.get('deps').depot.lireSteam(c.get('joueur').id);
  return c.json({ progression: relire(progression) } satisfies EtatSteam, 200);
});

/** Garde le meilleur des deux côtés : jamais de conflit, rien ne se perd. */
steam.put('/progression', async (c) => {
  const lu = EnregistrerSteamSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot, maintenant } = c.get('deps');
  const { id } = c.get('joueur');
  const lundi = lundiDe(jourDe(maintenant()));
  // Un autre appareil peut écrire entre la lecture et l'écriture : on relit et on recommence.
  for (let essai = 0; essai < 5; essai++) {
    const l = await depot.lireSteam(id);
    const avant = relire(l.progression);
    const progression = avant ? fusionnerSteam(avant, lu.data.progression) : lu.data.progression;
    const gagnes = progression.etoiles.length;
    const points = pointsSteam(progression);
    if (await depot.enregistrerSteam(id, progression, gagnes, points, l.revision, lundi))
      return c.json({ progression } satisfies EtatSteam, 200);
  }
  return erreur(c, 'interne', 503);
});

/** Les rouages dorés du joueur et de ses amis acceptés, personne d'autre. */
steam.get('/classement', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const moi = c.get('joueur');
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  const joueurs = [
    { id: moi.id, pseudo: moi.pseudo, moi: true },
    ...amis.map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, moi: false })),
  ];
  const rangs = await depot.rangsSteamDe(joueurs.map((j) => j.id));
  const lundi = lundiDe(jourDe(maintenant()));
  const lignes: LigneClassementSteam[] = joueurs.map(({ id, ...joueur }) => {
    const r = rangs.get(id);
    return {
      ...joueur,
      semaine: r?.lundi === lundi ? r.semaine : 0,
      toujours: r?.points ?? 0,
    };
  });
  return c.json({ lignes }, 200);
});
