import { Hono } from 'hono';
import { PseudoSchema, type Champions } from '@foliii/protocol';
import { exigerJoueur, type Env } from '../contexte.ts';
import { lireNiveauxGagnes } from '../niveaux.ts';

/** Champions Foliii : les niveaux gagnés dans tous les jeux, par moi et mes amis acceptés. */
export const champions = new Hono<Env>();

champions.use('*', exigerJoueur);

champions.get('/', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const amis = (await depot.listerAmities(moi.id)).filter(
    // Un compte effacé à l'instant n'a plus de pseudo : il ne doit pas bloquer tout le classement.
    (l) => l.etat === 'amis' && PseudoSchema.safeParse(l.autrePseudo).success,
  );
  const joueurs = [
    { id: moi.id, pseudo: moi.pseudo, moi: true },
    ...amis.map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, moi: false })),
  ];
  const niveaux = await lireNiveauxGagnes(
    depot,
    joueurs.map((j) => j.id),
  );
  const reponse: Champions = {
    lignes: joueurs.map(({ id, ...joueur }) => ({ ...joueur, niveaux: niveaux(id) })),
  };
  return c.json(reponse, 200);
});
