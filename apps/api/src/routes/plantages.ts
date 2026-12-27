import { Hono } from 'hono';
import { JEUX, PLANTAGES } from '@foliii/content';
import { PlantageSchema, type Ok } from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, versionDuSite, type Env } from '../contexte.ts';
import { prevenir } from '../notifications.ts';

const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Un jeu a planté sur un appareil (docs/decisions/0020-plantages.md). Il faut un compte pour le dire,
 * pour que n'importe qui ne remplisse pas l'écran de l'admin, mais on ne garde jamais lequel.
 */
export const plantages = new Hono<Env>();

plantages.use('*', exigerJoueur);

plantages.post('/', async (c) => {
  const lu = PlantageSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const nom = lu.data.jeu === 'accueil' ? 'Foliii' : JEUX.find((j) => j.id === lu.data.jeu)?.nom;
  if (nom === undefined) return erreur(c, 'interne', 400);
  const deps = c.get('deps');
  const t = deps.maintenant();
  const oublierAvant = t - PLANTAGES.garderJours * JOUR_MS;
  const le = Date.parse(lu.data.le);
  const reponse: Ok = { ok: true };
  if (le < oublierAvant) return c.json(reponse, 200);
  const aDire = await deps.depot.noterPlantage(
    // Un appareil mal réglé ne plante pas dans le futur.
    { ...lu.data, le: new Date(Math.min(le, t)).toISOString(), version: versionDuSite() },
    new Date(oublierAvant).toISOString(),
  );
  if (aDire)
    for (const admin of await deps.depot.listerAdmins())
      await prevenir(deps, admin, {
        message: 'plantage',
        de: lu.data.jeu,
        valeurs: { jeu: nom },
      });
  return c.json(reponse, 200);
});
