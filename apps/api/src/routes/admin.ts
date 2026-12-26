import { Hono } from 'hono';
import { COMPTE, OBJETS_CADEAU, STATISTIQUES } from '@foliii/content';
import {
  clePseudo,
  EnvoyerCadeauSchema,
  RepondreAvisSchema,
  type CadeauEnvoye,
  type CodeTemporaire,
  type InvitationCreee,
  type ListeAvis,
  type ListeInvitations,
  type ListeJoueurs,
  type Ok,
  type Statistiques,
} from '@foliii/protocol';
import { emailTechnique } from '../auth.ts';
import { jourDe, joursAvant } from '../classement.ts';
import { empreinte, nouveauCodeInvitation, nouveauCodeTemporaire } from '../codes.ts';
import { erreur, exigerAdmin, exigerJoueur, idLigne, lireJson, type Env } from '../contexte.ts';
import type { InvitationLigne } from '../depot.ts';
import { lireNiveauxGagnes } from '../niveaux.ts';

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Une réservation plus vieille est abandonnée (même durée que dans utiliser_invitation). */
const RESERVATION_MS = 10 * 60 * 1000;

/** Administration : seulement pour un joueur admin (403 `pasAdmin` sinon). */
export const admin = new Hono<Env>();

admin.use('*', exigerJoueur, exigerAdmin);

/** Nouveau code d'invitation : rendu en clair une seule fois, seule son empreinte est gardée. */
admin.post('/invitations', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const code = nouveauCodeInvitation();
  await depot.creerInvitation({
    codeHash: await empreinte(code),
    apercu: code.slice(0, 4),
    creePar: c.get('joueur').id,
    expireLe: new Date(maintenant() + COMPTE.invitationJours * JOUR_MS).toISOString(),
  });
  const reponse: InvitationCreee = { code };
  return c.json(reponse, 201);
});

function etat(i: InvitationLigne, maintenant: number) {
  if (i.utiliseLe) return 'utilisee' as const;
  if (i.reserveLe && Date.parse(i.reserveLe) > maintenant - RESERVATION_MS) return 'utilisee';
  if (i.expireLe && Date.parse(i.expireLe) <= maintenant) return 'expiree' as const;
  return 'libre' as const;
}

admin.get('/invitations', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const t = maintenant();
  const reponse: ListeInvitations = {
    invitations: (await depot.listerInvitations()).map((i) => ({
      id: i.id,
      apercu: i.apercu,
      etat: etat(i, t),
      ...(i.utiliseePar ? { utiliseePar: i.utiliseePar } : {}),
      creeLe: i.creeLe,
      expireLe: i.expireLe,
    })),
  };
  return c.json(reponse, 200);
});

/** Tous les comptes : dernière partie et niveaux gagnés, rien de plus (les joueurs sont des enfants). */
admin.get('/joueurs', async (c) => {
  const { depot } = c.get('deps');
  const joueurs = await depot.listerJoueurs();
  const niveaux = await lireNiveauxGagnes(
    depot,
    joueurs.map((j) => j.id),
  );
  const reponse: ListeJoueurs = {
    joueurs: joueurs.map((j) => ({ ...j, niveaux: niveaux(j.id) })),
  };
  return c.json(reponse, 200);
});

/** Combien de joueurs, dans quels jeux, et où ils bloquent : des nombres, aucun nom. */
admin.get('/statistiques', async (c) => {
  const jours = STATISTIQUES.jours.find((n) => String(n) === c.req.query('jours'));
  if (!jours) return erreur(c, 'interne', 400);
  const { depot, maintenant } = c.get('deps');
  // Aujourd'hui compte : 7 jours, c'est lui et les 6 d'avant.
  const jour = jourDe(maintenant());
  const reponse: Statistiques = await depot.statistiques(
    joursAvant(jour, jours - 1),
    joursAvant(jour, STATISTIQUES.garderJours),
  );
  return c.json(reponse, 200);
});

admin.get('/avis', async (c) => {
  const reponse: ListeAvis = { avis: await c.get('deps').depot.listerAvis() };
  return c.json(reponse, 200);
});

admin.post('/avis/:id/fait', async (c) => {
  const id = idLigne(c.req.param('id'));
  if (id === null || !(await c.get('deps').depot.marquerAvisFait(id))) {
    return erreur(c, 'interne', 404);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});

/** La réponse à un avis : le joueur la lit sur la page des jeux. Une seule par avis. */
admin.post('/avis/:id/reponse', async (c) => {
  const id = idLigne(c.req.param('id'));
  const lu = RepondreAvisSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { depot } = c.get('deps');
  if (id === null || !(await depot.repondreAvis(c.get('joueur').id, id, lu.data.texte))) {
    return erreur(c, 'interne', 404);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});

/** Un cadeau pour un joueur, ou pour tous. */
admin.post('/cadeaux', async (c) => {
  const lu = EnvoyerCadeauSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const { cadeau } = lu.data;
  if (cadeau.quoi === 'objet' && !OBJETS_CADEAU.some((o) => o.id === cadeau.objet)) {
    return erreur(c, 'interne', 400);
  }
  const joueurs = await c.get('deps').depot.envoyerCadeau(c.get('joueur').id, lu.data);
  if (joueurs === 0) return erreur(c, 'interne', 404);
  const reponse: CadeauEnvoye = { joueurs };
  return c.json(reponse, 201);
});

/**
 * Code secret temporaire pour un joueur qui a oublié le sien (l'admin le lui donne).
 * Jamais pour un compte admin (403 `pasAdmin`). Ensuite : toutes les sessions du joueur sont
 * fermées (jetons de rafraîchissement révoqués, anciens jetons d'accès refusés par l'API) et
 * ses échecs de connexion sont oubliés.
 */
admin.post('/joueurs/:pseudo/code-secret', async (c) => {
  const { depot, auth } = c.get('deps');
  const pseudoCle = clePseudo(c.req.param('pseudo'));
  const joueur = await depot.joueurParCle(pseudoCle);
  if (!joueur) return erreur(c, 'pseudoInvalide', 404);
  if (joueur.admin) return erreur(c, 'pasAdmin', 403);
  const codeTemporaire = nouveauCodeTemporaire();
  if (!(await auth.changerMotDePasse(joueur.id, codeTemporaire))) {
    return erreur(c, 'interne', 500);
  }
  // Révoquer d'abord, puis dater le refus : un jeton obtenu entre les deux est refusé aussi.
  await auth.fermerSessions(emailTechnique(joueur.id), codeTemporaire);
  await depot.refuserJetonsAnciens(joueur.id);
  await depot.effacerEchecs(pseudoCle);
  const reponse: CodeTemporaire = { codeTemporaire };
  return c.json(reponse, 200);
});
