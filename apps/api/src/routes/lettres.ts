import { Hono } from 'hono';
import type { ListeLettres, Ok } from '@foliii/protocol';
import { erreur, exigerJoueur, idLigne, type Env } from '../contexte.ts';

/** Les lettres de l'admin au joueur connecté : réponses à ses avis et cadeaux. */
export const lettres = new Hono<Env>();

lettres.use('*', exigerJoueur);

lettres.get('/', async (c) => {
  const reponse: ListeLettres = {
    lettres: await c.get('deps').depot.lettresDe(c.get('joueur').id),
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
