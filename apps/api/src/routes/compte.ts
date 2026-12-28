import { Hono } from 'hono';
import { COMPTE, PARENTS } from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import {
  ChangerAvatarSchema,
  ChangerPseudoSchema,
  CodeParentsSchema,
  CreerCompteSchema,
  EntrerSchema,
  RafraichirSchema,
  avatarParDefaut,
  clePseudo,
  type CodeErreur,
  type CodeEssaye,
  type CreerCompteReponse,
  type EntrerReponse,
  type LienParents,
  type Moi,
  type RafraichirReponse,
} from '@foliii/protocol';
import { accueillir } from '../accueillir.ts';
import { emailTechnique } from '../auth.ts';
import { jourDe } from '../classement.ts';
import { codeSecretFacile, empreinte, nouveauJeton, pseudoAutorise } from '../codes.ts';
import { LIMITES, adresseIp, erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { empreinteCode } from './parents.ts';
import { validerFerme } from '../validerFerme.ts';

/** Champ refusé par CreerCompteSchema → code d'erreur montré à l'enfant (par priorité). */
const ERREUR_CHAMP: [string, CodeErreur][] = [
  ['pseudo', 'pseudoInvalide'],
  ['codeSecret', 'codeSecretCourt'],
  ['invitation', 'invitationInvalide'],
  ['avatar', 'interne'],
  ['ferme', 'fermeInvalide'],
];

export const compte = new Hono<Env>();

/** E-mail qui n'existe pas : connexion « pour rien » si le pseudo est inconnu (même durée). */
const EMAIL_FANTOME = emailTechnique('00000000-0000-4000-8000-000000000000');

/**
 * Création d'un compte, seulement avec un code d'invitation. Ordre sûr : l'invitation est
 * réservée (atomique) avant de créer l'utilisateur Auth, et rendue si la suite échoue.
 * « Pseudo déjà pris » n'est dit qu'après la réservation : sans code d'invitation valide, on
 * ne peut pas tester quels pseudos existent.
 */
compte.post('/creer', async (c) => {
  const deps = c.get('deps');
  const { depot, auth, maintenant } = deps;
  const lu = CreerCompteSchema.safeParse(await lireJson(c));
  if (!lu.success) {
    const champs = new Set(lu.error.issues.map((i) => String(i.path[0] ?? '')));
    const code = ERREUR_CHAMP.find(([champ]) => champs.has(champ))?.[1] ?? 'pseudoInvalide';
    return erreur(c, code, 400);
  }
  const { pseudo, codeSecret, invitation, avatar } = lu.data;
  if (!pseudoAutorise(pseudo)) return erreur(c, 'pseudoRefuse', 400);
  if (codeSecretFacile(codeSecret)) return erreur(c, 'codeSecretFacile', 400);

  const ferme =
    lu.data.ferme === undefined ? creerFerme(maintenant()) : validerFerme(lu.data.ferme);
  if (!ferme) return erreur(c, 'fermeInvalide', 400);

  const reservee = await depot.utiliserInvitation(await empreinte(invitation));
  if (!reservee) return erreur(c, 'invitationInvalide', 400);

  // Pseudo déjà pris : on le voit ici pour ne pas créer d'utilisateur Auth pour rien ;
  // creer_joueur le revérifie (23505) si un autre enfant le prend entre-temps.
  const pseudoCle = clePseudo(pseudo);
  let dejaPris: boolean;
  try {
    dejaPris = (await depot.joueurParCle(pseudoCle)) !== null;
  } catch (e) {
    await depot.libererInvitation(reservee.id);
    throw e;
  }
  if (dejaPris) {
    await depot.libererInvitation(reservee.id);
    return erreur(c, 'pseudoPris', 409);
  }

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

  // Le compte existe : un avatar raté se rechoisit, il ne doit pas gâcher la création.
  if (avatar) await depot.choisirAvatar(id, avatar).catch(() => undefined);
  const groupe = await accueillir(deps, reservee.id, { id, pseudo });

  const session = await auth.seConnecter(email, codeSecret);
  if (!session) return erreur(c, 'interne', 500);
  const reponse: CreerCompteReponse = {
    session,
    joueur: { id, pseudo, avatar: avatar ?? avatarParDefaut(id), admin: cree.admin },
    ferme,
    revision: 1,
    ...(groupe && { groupe }),
  };
  return c.json(reponse, 201);
});

/**
 * Connexion par pseudo + code secret. Toujours la même erreur (`identifiantsFaux`), que le
 * pseudo existe ou non. La tentative est notée AVANT d'appeler Auth (atomique) : au plus
 * 10 échecs par pseudo et 30 par IP sur 15 minutes. Connexion réussie : les échecs du pseudo
 * sont oubliés. Auth en panne : la tentative est retirée et l'API répond 503.
 */
compte.post('/entrer', async (c) => {
  const { depot, auth, maintenant } = c.get('deps');
  const lu = EntrerSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'identifiantsFaux', 401);
  const pseudoCle = clePseudo(lu.data.pseudo);
  const depuis = new Date(maintenant() - LIMITES.fenetreEchecsMs);
  const tentative = await depot.noterTentative(pseudoCle, adresseIp(c), depuis);
  if (
    tentative.echecsPseudo > LIMITES.echecsConnexion ||
    tentative.echecsIp > LIMITES.echecsConnexionIp
  ) {
    return erreur(c, 'identifiantsFaux', 401);
  }

  let joueur: Awaited<ReturnType<typeof depot.joueurParCle>>;
  let session: Awaited<ReturnType<typeof auth.seConnecter>>;
  try {
    joueur = await depot.joueurParCle(pseudoCle);
    // Pseudo inconnu : Auth est appelé quand même (e-mail fantôme), pour la même durée.
    session = await auth.seConnecter(
      joueur ? emailTechnique(joueur.id) : EMAIL_FANTOME,
      lu.data.codeSecret,
    );
  } catch (e) {
    // Panne (Auth ou base) : ce n'était pas un échec de l'enfant.
    await depot.annulerTentative(tentative.id).catch(() => undefined);
    throw e;
  }
  if (!joueur || !session) return erreur(c, 'identifiantsFaux', 401);

  await depot.effacerEchecs(pseudoCle);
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

compte.put('/avatar', exigerJoueur, async (c) => {
  const lu = ChangerAvatarSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const joueur = c.get('joueur');
  await c.get('deps').depot.choisirAvatar(joueur.id, lu.data.avatar);
  return c.json({ joueur: { ...joueur, avatar: lu.data.avatar } } satisfies Moi, 200);
});

/**
 * Nouveau pseudo : c'est aussi avec lui qu'on entre ensuite, le code secret ne bouge pas. Tout le
 * reste tient à l'id du joueur. L'ancien lui reste : personne d'autre ne peut le prendre.
 */
compte.put('/pseudo', exigerJoueur, async (c) => {
  const lu = ChangerPseudoSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'pseudoInvalide', 400);
  const { pseudo } = lu.data;
  if (!pseudoAutorise(pseudo)) return erreur(c, 'pseudoRefuse', 400);
  const { depot, maintenant } = c.get('deps');
  const joueur = c.get('joueur');
  const fait = await depot.changerPseudo(
    joueur.id,
    pseudo,
    clePseudo(pseudo),
    jourDe(maintenant()),
    COMPTE.pseudo.essaisParJour,
  );
  if (fait === 'pseudoPris') return erreur(c, 'pseudoPris', 409);
  if (fait === 'tropDePseudos') return erreur(c, 'tropDePseudos', 429);
  if (fait === 'joueurInconnu') return erreur(c, 'nonConnecte', 401);
  return c.json({ joueur: { ...joueur, pseudo } } satisfies Moi, 200);
});

/**
 * Le parent vient de créer le compte de son enfant : il choisit son code, et reçoit le lien de sa
 * page. Une seule fois, et peu après la création : après, un enfant s'en servirait pour lui-même.
 * Rechargé avant d'avoir vu le lien, il retape le même code et le retrouve (essais comptés).
 */
compte.put('/parents', exigerJoueur, async (c) => {
  const lu = CodeParentsSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { depot, maintenant } = c.get('deps');
  const { id } = c.get('joueur');
  const jeton = nouveauJeton();
  const fait = await depot.creerParentsCode(
    id,
    jeton,
    await empreinteCode(jeton, lu.data.code),
    new Date(maintenant() - PARENTS.code.creerMinutes * 60_000),
  );
  if (fait) return c.json({ jeton } satisfies LienParents, 201);
  const parents = await depot.parentsDe(id);
  if (!parents?.aCode) return erreur(c, 'interne', 409);
  const essai = await depot.essayerCodeParents(
    id,
    await empreinteCode(parents.jeton, lu.data.code),
  );
  if (!essai.bon) return erreur(c, 'interne', 409);
  return c.json({ jeton: parents.jeton } satisfies LienParents, 200);
});

/** « Parents » dans le menu de l'enfant : le bon code ouvre la page, sur cet appareil. */
compte.post('/parents', exigerJoueur, async (c) => {
  const lu = CodeParentsSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { depot } = c.get('deps');
  const { id } = c.get('joueur');
  const parents = await depot.parentsDe(id);
  if (!parents?.aCode) return erreur(c, 'interne', 404);
  const { jeton } = parents;
  const { bon, bloque } = await depot.essayerCodeParents(
    id,
    await empreinteCode(jeton, lu.data.code),
  );
  return c.json({ jeton: bon ? jeton : null, bloque } satisfies CodeEssaye, 200);
});
