import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  MACHINE_MAX_OCTETS,
  ProgressionMachineSchema,
  PseudoSchema,
  type LigneClassementMachine,
  type ProgressionMachine,
} from '@foliii/protocol';
import { jourDe, lundiDe } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Popcorn Machine : la progression et le classement du joueur connecté. */
export const machine = new Hono<Env>();

machine.use('*', exigerJoueur);
machine.use(
  '*',
  bodyLimit({ maxSize: MACHINE_MAX_OCTETS, onError: (c) => erreur(c, 'partieInvalide', 413) }),
);

machine.get('/moi', async (c) => {
  const { id } = c.get('joueur');
  const rang = (await c.get('deps').depot.rangsMachineDe([id])).get(id);
  return c.json({ finis: rang?.finis ?? 0 } satisfies ProgressionMachine, 200);
});

/** Garde le plus loin des deux côtés : jamais de conflit, rien ne se perd. */
machine.put('/progression', async (c) => {
  const lu = ProgressionMachineSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'partieInvalide', 400);
  const { depot, maintenant } = c.get('deps');
  const lundi = lundiDe(jourDe(maintenant()));
  const finis = await depot.enregistrerMachine(c.get('joueur').id, lu.data.finis, lundi);
  return c.json({ finis } satisfies ProgressionMachine, 200);
});

/** Les niveaux du joueur et de ses amis acceptés, personne d'autre. */
machine.get('/classement', async (c) => {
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
  const rangs = await depot.rangsMachineDe(joueurs.map((j) => j.id));
  const lundi = lundiDe(jourDe(maintenant()));
  const lignes: LigneClassementMachine[] = joueurs.map(({ id, ...joueur }) => {
    const r = rangs.get(id);
    return {
      ...joueur,
      semaine: r?.lundi === lundi ? r.semaine : 0,
      toujours: r?.finis ?? 0,
    };
  });
  return c.json({ lignes }, 200);
});
