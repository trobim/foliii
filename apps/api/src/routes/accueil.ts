import { Hono } from 'hono';
import type { Accueil, JeuFerme } from '@foliii/protocol';
import { exigerJoueur, type Env } from '../contexte.ts';

/** La page des jeux : la nouvelle de l'admin, et les jeux où ce joueur ne peut pas entrer. */
export const accueil = new Hono<Env>();

accueil.use('*', exigerJoueur);

accueil.get('/', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const moi = c.get('joueur');
  const [annonce, acces, testeur] = await Promise.all([
    depot.lireAnnonce(new Date(maintenant())),
    depot.lireAccesJeux(),
    moi.admin || depot.estTesteur(moi.id),
  ]);
  const fermes: Record<string, JeuFerme> = {};
  for (const [jeu, a] of Object.entries(acces)) {
    if (a === 'ferme') fermes[jeu] = 'travaux';
    else if (!testeur) fermes[jeu] = 'bientot';
  }
  const reponse: Accueil = {
    annonce: annonce && { id: annonce.id, texte: annonce.texte },
    fermes,
  };
  return c.json(reponse, 200);
});
