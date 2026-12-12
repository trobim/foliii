import { Hono } from 'hono';
import { AVIS_PAR_JOUR, AvisSchema, type Ok } from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Avis des joueurs connectés : lus seulement par un admin, jamais montrés aux autres joueurs. */
export const avis = new Hono<Env>();

avis.post('/', exigerJoueur, async (c) => {
  const lu = AvisSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const ajoute = await c.get('deps').depot.ajouterAvis(c.get('joueur').id, lu.data, AVIS_PAR_JOUR);
  if (!ajoute) return erreur(c, 'tropDAvis', 429);
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});
