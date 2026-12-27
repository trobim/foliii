import { Hono } from 'hono';
import { PARENTS } from '@foliii/content';
import { NoterTempsSchema, type Ok, type TempsReponse } from '@foliii/protocol';
import { jourDe, joursAvant } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { reglesDe } from './parents.ts';

/** Le temps de jeu du joueur connecté, et les limites que ses parents ont mises. */
export const temps = new Hono<Env>();

temps.use('*', exigerJoueur);

temps.post('/', async (c) => {
  const lu = NoterTempsSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { depot, maintenant } = c.get('deps');
  const id = c.get('joueur').id;
  const t = maintenant();
  const jour = jourDe(t);
  const oublierAvant = joursAvant(jour, PARENTS.garderJours);
  // Un appareil mal réglé ne joue pas dans le futur ; demain, c'est déjà vrai plus à l'est.
  const demain = joursAvant(jour, -1);
  const lignes = lu.data.lignes.filter((l) => l.jour >= oublierAvant && l.jour <= demain);
  const [ailleurs, parents] = await Promise.all([
    depot.noterTemps(id, { ...lu.data, lignes }, oublierAvant),
    depot.parentsDe(id),
  ]);
  const reponse: TempsReponse = {
    maintenant: t,
    ailleurs,
    regles: parents && reglesDe(parents, jour),
  };
  return c.json(reponse, 200);
});

temps.post('/demande', async (c) => {
  const { depot, maintenant } = c.get('deps');
  if (!(await depot.demanderPlus(c.get('joueur').id, new Date(maintenant())))) {
    return erreur(c, 'interne', 404);
  }
  return c.json({ ok: true } satisfies Ok, 200);
});
