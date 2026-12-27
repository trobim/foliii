import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  EnregistrerCannonSchema,
  CANNON_MAX_OCTETS,
  ProgressionCannonSchema,
  PseudoSchema,
  fusionnerCannon,
  pointsCannon,
  type EtatCannon,
  type LigneClassementCannon,
} from '@foliii/protocol';
import { jourDe, lundiDe } from '../classement.ts';
import { duelsCannon, poulsCannon } from './duelsCannon.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Popcorn Cannon : la progression et le classement du joueur connecté. */
export const cannon = new Hono<Env>();

cannon.use('*', exigerJoueur);
cannon.use(
  '*',
  bodyLimit({ maxSize: CANNON_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

cannon.route('/duels', duelsCannon);
cannon.post('/pouls', poulsCannon);

/** Une progression abîmée est montrée absente : la prochaine sauvegarde prend sa place. */
const relire = (donnees: unknown) => ProgressionCannonSchema.safeParse(donnees).data ?? null;

cannon.get('/moi', async (c) => {
  const { progression } = await c.get('deps').depot.lireCannon(c.get('joueur').id);
  return c.json({ progression: relire(progression) } satisfies EtatCannon, 200);
});

/** Garde le meilleur des deux côtés : jamais de conflit, rien ne se perd. */
cannon.put('/progression', async (c) => {
  const lu = EnregistrerCannonSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot, maintenant } = c.get('deps');
  const { id } = c.get('joueur');
  const lundi = lundiDe(jourDe(maintenant()));
  // Un autre appareil peut écrire entre la lecture et l'écriture : on relit et on recommence.
  for (let essai = 0; essai < 5; essai++) {
    const l = await depot.lireCannon(id);
    const avant = relire(l.progression);
    const progression = avant ? fusionnerCannon(avant, lu.data.progression) : lu.data.progression;
    const gagnes = progression.etoiles.length;
    const points = pointsCannon(progression);
    if (await depot.enregistrerCannon(id, progression, gagnes, points, l.revision, lundi))
      return c.json({ progression } satisfies EtatCannon, 200);
  }
  return erreur(c, 'interne', 503);
});

/** Les étoiles du joueur et de ses amis acceptés, personne d'autre. */
cannon.get('/classement', async (c) => {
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
  const rangs = await depot.rangsCannonDe(joueurs.map((j) => j.id));
  const lundi = lundiDe(jourDe(maintenant()));
  const lignes: LigneClassementCannon[] = joueurs.map(({ id, ...joueur }) => {
    const r = rangs.get(id);
    return {
      ...joueur,
      semaine: r?.lundi === lundi ? r.semaine : 0,
      toujours: r?.points ?? 0,
    };
  });
  return c.json({ lignes }, 200);
});
