import { Hono } from 'hono';
import {
  PrendreIndicesSchema,
  type IndicesPris,
  type ListeLettres,
  type Ok,
} from '@foliii/protocol';
import { erreur, exigerJoueur, idLigne, lireJson, type Env } from '../contexte.ts';

/** Les lettres de l'admin au joueur connecté : réponses à ses avis et cadeaux. */
export const lettres = new Hono<Env>();

lettres.use('*', exigerJoueur);

lettres.get('/', async (c) => {
  const reponse: ListeLettres = {
    lettres: await c.get('deps').depot.lettresDe(c.get('joueur').id),
  };
  return c.json(reponse, 200);
});

/** Les indices offerts vont à un seul appareil du joueur : le premier qui passe. */
lettres.post('/indices', async (c) => {
  const lu = PrendreIndicesSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const reponse: IndicesPris = {
    indices: await c.get('deps').depot.prendreIndices(c.get('joueur').id, lu.data.appareil),
  };
  return c.json(reponse, 200);
});

lettres.post('/:id/lue', async (c) => {
  const id = idLigne(c.req.param('id'));
  const { depot } = c.get('deps');
  if (id === null || !(await depot.marquerLettreLue(c.get('joueur').id, id))) {
    return erreur(c, 'interne', 404);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});
