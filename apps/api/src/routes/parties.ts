import { Hono } from 'hono';
import { STATISTIQUES } from '@foliii/content';
import { niveauExiste, NoterPartiesSchema, type Ok } from '@foliii/protocol';
import { jourDe, joursAvant } from '../classement.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';

/** Les parties finies du joueur connecté, pour les statistiques de l'admin. */
export const parties = new Hono<Env>();

parties.use('*', exigerJoueur);

parties.post('/', async (c) => {
  const lu = NoterPartiesSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { depot, maintenant } = c.get('deps');
  const jour = jourDe(maintenant());
  const oublierAvant = joursAvant(jour, STATISTIQUES.garderJours);
  // Trop vieille ou d'un niveau inconnu : écartée sans refuser les autres.
  const bonnes = lu.data.parties
    .filter((p) => p.jour >= oublierAvant && niveauExiste(p.jeu, p.niveau))
    // Un appareil mal réglé ne joue pas dans le futur.
    .map((p) => ({ ...p, jour: p.jour > jour ? jour : p.jour }));
  if (bonnes.length) await depot.noterParties(c.get('joueur').id, bonnes, oublierAvant);
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});
