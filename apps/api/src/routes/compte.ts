import { Hono } from 'hono';
import { creerFerme } from '@foliii/game-core';
import {
  CreerCompteSchema,
  EntrerSchema,
  RafraichirSchema,
  clePseudo,
  type CodeErreur,
  type CreerCompteReponse,
  type EntrerReponse,
  type Moi,
  type RafraichirReponse,
} from '@foliii/protocol';
import { emailTechnique } from '../auth.ts';
import { empreinte, pseudoAutorise } from '../codes.ts';
import { LIMITES, erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { validerFerme } from '../validerFerme.ts';

/** Champ refusé par CreerCompteSchema → code d'erreur montré à l'enfant (par priorité). */
const ERREUR_CHAMP: [string, CodeErreur][] = [
  ['pseudo', 'pseudoInvalide'],
  ['codeSecret', 'codeSecretCourt'],
  ['invitation', 'invitationInvalide'],
  ['ferme', 'fermeInvalide'],
];

export const compte = new Hono<Env>();

/**
 * Création d'un compte, seulement avec un code d'invitation. Ordre sûr : l'invitation est
 * réservée (atomique) avant de créer l'utilisateur Auth, et rendue si la suite échoue.
 */
compte.post('/creer', async (c) => {
  const { depot, auth, maintenant } = c.get('deps');
  const lu = CreerCompteSchema.safeParse(await lireJson(c));
  if (!lu.success) {
    const champs = new Set(lu.error.issues.map((i) => String(i.path[0] ?? '')));
    const code = ERREUR_CHAMP.find(([champ]) => champs.has(champ))?.[1] ?? 'pseudoInvalide';
    return erreur(c, code, 400);
  }
  const { pseudo, codeSecret, invitation } = lu.data;
  if (!pseudoAutorise(pseudo)) return erreur(c, 'pseudoInvalide', 400);

  const ferme =
    lu.data.ferme === undefined ? creerFerme(maintenant()) : validerFerme(lu.data.ferme);
  if (!ferme) return erreur(c, 'fermeInvalide', 400);

  const pseudoCle = clePseudo(pseudo);
  if (await depot.joueurParCle(pseudoCle)) return erreur(c, 'pseudoPris', 409);

  const reservee = await depot.utiliserInvitation(await empreinte(invitation));
  if (!reservee) return erreur(c, 'invitationInvalide', 400);

  const id = crypto.randomUUID();
  const email = emailTechnique(id);
  let creation: Awaited<ReturnType<typeof auth.creerUtilisateur>>;
  try {
    creation = await auth.creerUtilisateur(id, email, codeSecret);
  } catch (e) {
    await depot.libererInvitation(reservee.id);
    throw e;
  }
  if (creation !== 'ok') {
    await depot.libererInvitation(reservee.id);
    return creation === 'motDePasseFaible'
      ? erreur(c, 'codeSecretCourt', 400)
      : erreur(c, 'interne', 500);
  }

  let cree: Awaited<ReturnType<typeof depot.creerJoueur>>;
  try {
    cree = await depot.creerJoueur({
      id,
      pseudo,
      pseudoCle,
      invitationId: reservee.id,
      ferme,
      version: ferme.version,
    });
  } catch (e) {
    await auth.supprimerUtilisateur(id);
    await depot.libererInvitation(reservee.id);
    throw e;
  }
  if (cree === 'pseudoPris') {
    // Un autre enfant a pris ce pseudo pendant la création.
    await auth.supprimerUtilisateur(id);
    await depot.libererInvitation(reservee.id);
    return erreur(c, 'pseudoPris', 409);
  }

  const session = await auth.seConnecter(email, codeSecret);
  if (!session) return erreur(c, 'interne', 500);
  const reponse: CreerCompteReponse = {
    session,
    joueur: { id, pseudo, admin: cree.admin },
    ferme,
    revision: 1,
  };
  return c.json(reponse, 201);
});

/**
 * Connexion par pseudo + code secret. Toujours la même erreur (`identifiantsFaux`), que le
 * pseudo existe ou non, et au plus 10 échecs par pseudo sur 15 minutes.
 */
compte.post('/entrer', async (c) => {
  const { depot, auth, maintenant } = c.get('deps');
  const lu = EntrerSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'identifiantsFaux', 401);
  const pseudoCle = clePseudo(lu.data.pseudo);
  const depuis = new Date(maintenant() - LIMITES.fenetreEchecsMs);
  if ((await depot.compterEchecs(pseudoCle, depuis)) >= LIMITES.echecsConnexion) {
    return erreur(c, 'identifiantsFaux', 401);
  }
  const joueur = await depot.joueurParCle(pseudoCle);
  const session = joueur
    ? await auth.seConnecter(emailTechnique(joueur.id), lu.data.codeSecret)
    : null;
  if (!joueur || !session) {
    await depot.noterEchec(pseudoCle, depuis);
    return erreur(c, 'identifiantsFaux', 401);
  }
  const reponse: EntrerReponse = { session, joueur };
  return c.json(reponse, 200);
});

compte.post('/rafraichir', async (c) => {
  const lu = RafraichirSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'nonConnecte', 401);
  const session = await c.get('deps').auth.rafraichir(lu.data.refreshToken);
  if (!session) return erreur(c, 'nonConnecte', 401);
  const reponse: RafraichirReponse = { session };
  return c.json(reponse, 200);
});

compte.get('/moi', exigerJoueur, (c) => {
  const reponse: Moi = { joueur: c.get('joueur') };
  return c.json(reponse, 200);
});
