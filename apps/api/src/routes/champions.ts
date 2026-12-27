import { Hono } from 'hono';
import { type Champions } from '@foliii/protocol';
import { exigerJoueur, type Env } from '../contexte.ts';
import { moiEtMesAmis } from '../entreAmis.ts';
import { lireNiveauxGagnes } from '../niveaux.ts';

/** Champions Foliii : les niveaux gagnés dans tous les jeux, par moi et mes amis acceptés. */
export const champions = new Hono<Env>();

champions.use('*', exigerJoueur);

champions.get('/', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const joueurs = await moiEtMesAmis(depot, moi);
  const niveaux = await lireNiveauxGagnes(
    depot,
    joueurs.map((j) => j.id),
  );
  const reponse: Champions = {
    lignes: joueurs.map(({ id, ...joueur }) => ({ ...joueur, niveaux: niveaux(id) })),
  };
  return c.json(reponse, 200);
});
