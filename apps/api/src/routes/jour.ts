import { Hono } from 'hono';
import { PartieMetalSchema, type FaitDuJour } from '@foliii/protocol';
import { jourDe } from '../classement.ts';
import { exigerJoueur, type Env } from '../contexte.ts';

/** Les coches du jour de la page des jeux : seulement ce que le joueur connecté a fait. */
export const jour = new Hono<Env>();

jour.use('*', exigerJoueur);

jour.get('/', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const { id } = c.get('joueur');
  const aujourdhui = jourDe(maintenant());
  const [pop, parties] = await Promise.all([
    depot.lirePop(id, aujourdhui),
    depot.lirePartiesMetal(id),
  ]);
  const reponse: FaitDuJour = {
    puzzle: pop.puzzle > 0,
    mission: parties.some(({ donnees }) => {
      const mission = PartieMetalSchema.safeParse(donnees).data?.jour?.mission;
      return mission?.jour === aujourdhui && mission.faite;
    }),
  };
  return c.json(reponse, 200);
});
