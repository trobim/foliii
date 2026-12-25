import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  EnregistrerGuardSchema,
  GUARD_MAX_OCTETS,
  ProgressionGuardSchema,
  PseudoSchema,
  fusionnerGuard,
  pointsGuard,
  type EtatGuard,
  type LigneClassementGuard,
} from '@foliii/protocol';
import { jourDe, lundiDe } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Popcorn Guard : la progression et le classement du joueur connecté. */
export const guard = new Hono<Env>();

guard.use('*', exigerJoueur);
guard.use(
  '*',
  bodyLimit({ maxSize: GUARD_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

/** Une progression abîmée est montrée absente : la prochaine sauvegarde prend sa place. */
const relire = (donnees: unknown) => ProgressionGuardSchema.safeParse(donnees).data ?? null;

guard.get('/moi', async (c) => {
  const { progression } = await c.get('deps').depot.lireGuard(c.get('joueur').id);
  return c.json({ progression: relire(progression) } satisfies EtatGuard, 200);
});

/** Garde le meilleur des deux côtés : jamais de conflit, rien ne se perd. */
guard.put('/progression', async (c) => {
  const lu = EnregistrerGuardSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot, maintenant } = c.get('deps');
  const { id } = c.get('joueur');
  const lundi = lundiDe(jourDe(maintenant()));
  // Un autre appareil peut écrire entre la lecture et l'écriture : on relit et on recommence.
  for (let essai = 0; essai < 5; essai++) {
    const l = await depot.lireGuard(id);
    const avant = relire(l.progression);
    const progression = avant ? fusionnerGuard(avant, lu.data.progression) : lu.data.progression;
    const points = pointsGuard(progression);
    if (await depot.enregistrerGuard(id, progression, points, l.revision, lundi))
      return c.json({ progression } satisfies EtatGuard, 200);
  }
  return erreur(c, 'interne', 503);
});

/** Les popcorns dorés du joueur et de ses amis acceptés, personne d'autre. */
guard.get('/classement', async (c) => {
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
  const rangs = await depot.rangsGuardDe(joueurs.map((j) => j.id));
  const lundi = lundiDe(jourDe(maintenant()));
  const lignes: LigneClassementGuard[] = joueurs.map(({ id, ...joueur }) => {
    const r = rangs.get(id);
    return {
      ...joueur,
      semaine: r?.lundi === lundi ? r.semaine : 0,
      toujours: r?.points ?? 0,
    };
  });
  return c.json({ lignes }, 200);
});
