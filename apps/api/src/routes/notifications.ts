import { Hono } from 'hono';
import { NOTIFICATIONS } from '@foliii/content';
import {
  InscrireAppareilSchema,
  OublierAppareilSchema,
  type CleNotifications,
  type Ok,
} from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { cles, fuseauConnu, tournee } from '../notifications.ts';

/** Les appareils du joueur connecté qui veulent des notifications, et la tournée qui les envoie. */
export const notifications = new Hono<Env>();

/** Appelée par Vercel toutes les dix minutes (`crons` de vercel.json), sur le site publié. */
notifications.get('/tournee', async (c) => {
  await tournee(c.get('deps'));
  return c.json({ ok: true } satisfies Ok, 200);
});

notifications.use('*', exigerJoueur);

notifications.get('/cle', async (c) => {
  const reponse: CleNotifications = { cle: (await cles(c.get('deps'))).publique };
  return c.json(reponse, 200);
});

/** Inscrit cet appareil pour ce joueur, ou change ses choix. */
notifications.put('/appareil', async (c) => {
  const lu = InscrireAppareilSchema.safeParse(await lireJson(c));
  if (!lu.success || !fuseauConnu(lu.data.fuseau)) return erreur(c, 'interne', 400);
  const { depot } = c.get('deps');
  await depot.inscrireAppareil(c.get('joueur').id, lu.data, NOTIFICATIONS.appareilsMax);
  return c.json({ ok: true } satisfies Ok, 200);
});

/** Déjà oublié, ou passé à un autre joueur : ok quand même, il n'y a plus rien à lui. */
notifications.post('/oublier', async (c) => {
  const lu = OublierAppareilSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  await c.get('deps').depot.oublierAppareil(lu.data.endpoint, c.get('joueur').id);
  return c.json({ ok: true } satisfies Ok, 200);
});
