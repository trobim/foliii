import { Hono } from 'hono';
import { FUSEAU_JOUR } from '@foliii/content';
import { jourDansFuseau } from '@foliii/game-core';
import type { EtatCadeauJour } from '@foliii/protocol';
import { exigerJoueur, type Env } from '../contexte.ts';

/** Le cadeau du jour de la page des jeux : un seul par joueur et par jour, à l'heure du serveur. */
export const cadeauJour = new Hono<Env>();

cadeauJour.use('*', exigerJoueur);

/** Le même changement de jour que les quêtes de la ferme. */
const aujourdhui = (t: number) => jourDansFuseau(t, FUSEAU_JOUR);

cadeauJour.get('/', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const lu = await depot.lireCadeauJour(c.get('joueur').id);
  const reponse: EtatCadeauJour = {
    numero: lu?.numero ?? 0,
    aOuvrir: lu === null || lu.jour < aujourdhui(maintenant()),
  };
  return c.json(reponse, 200);
});

/** Déjà ouvert (autre appareil, réponse perdue) : même réponse, rien de plus n'est donné. */
cadeauJour.post('/ouvrir', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const numero = await depot.ouvrirCadeauJour(c.get('joueur').id, aujourdhui(maintenant()));
  const reponse: EtatCadeauJour = { numero, aOuvrir: false };
  return c.json(reponse, 200);
});
