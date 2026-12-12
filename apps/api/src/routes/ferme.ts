import { Hono } from 'hono';
import {
  EnregistrerFermeSchema,
  type Conflit,
  type EnregistrerFermeReponse,
  type FermeServeur,
} from '@foliii/protocol';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import type { Ferme } from '@foliii/game-core';
import { retenirClassement } from '../classement.ts';
import { validerFerme } from '../validerFerme.ts';

/** Ferme du joueur connecté (jamais celle d'un autre : l'id vient du jeton vérifié). */
export const ferme = new Hono<Env>();

ferme.use('*', exigerJoueur);

ferme.get('/', async (c) => {
  const lue = await c.get('deps').depot.lireFerme(c.get('joueur').id);
  // Ferme abîmée sur le serveur : on la montre absente, la prochaine sauvegarde la remplace.
  const reponse: FermeServeur = lue
    ? { ferme: validerFerme(lue.donnees), revision: lue.revision }
    : { ferme: null, revision: 0 };
  return c.json(reponse, 200);
});

/**
 * Sauvegarde si la révision n'a pas bougé ; sinon 409 avec la ferme du serveur.
 * Met aussi à jour la ligne du classement (J5).
 */
ferme.put('/', async (c) => {
  const { depot } = c.get('deps');
  const joueurId = c.get('joueur').id;
  const lu = EnregistrerFermeSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'fermeInvalide', 400);
  const valide = validerFerme(lu.data.ferme);
  if (!valide) return erreur(c, 'fermeInvalide', 400);

  const revision = await depot.enregistrerFerme(joueurId, valide, valide.version, lu.data.revision);
  if (revision !== null) {
    // Classement entre amis (plafonné) : ne fait jamais échouer la sauvegarde.
    await retenirClassement(c.get('deps'), joueurId, valide as unknown as Ferme);
    const reponse: EnregistrerFermeReponse = { revision };
    return c.json(reponse, 200);
  }

  const serveur = await depot.lireFerme(joueurId);
  const fermeServeur = serveur ? validerFerme(serveur.donnees) : null;
  if (!serveur || !fermeServeur) throw new Error('conflit sans ferme lisible sur le serveur');
  const conflit: Conflit = { erreur: 'conflit', ferme: fermeServeur, revision: serveur.revision };
  return c.json(conflit, 409);
});
