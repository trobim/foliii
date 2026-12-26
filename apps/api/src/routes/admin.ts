import { Hono } from 'hono';
import { COMPTE } from '@foliii/content';
import {
  clePseudo,
  type CodeTemporaire,
  type InvitationCreee,
  type ListeAvis,
  type ListeInvitations,
  type ListeJoueurs,
  type Ok,
} from '@foliii/protocol';
import { emailTechnique } from '../auth.ts';
import { empreinte, nouveauCodeInvitation, nouveauCodeTemporaire } from '../codes.ts';
import { erreur, exigerAdmin, exigerJoueur, type Env } from '../contexte.ts';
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

admin.get('/avis', async (c) => {
  const reponse: ListeAvis = { avis: await c.get('deps').depot.listerAvis() };
  return c.json(reponse, 200);
});

admin.post('/avis/:id/lu', async (c) => {
  const brut = c.req.param('id');
  const id = /^[1-9][0-9]{0,15}$/.test(brut) ? Number(brut) : null;
  if (id === null || !(await c.get('deps').depot.marquerAvisLu(id))) {
    return erreur(c, 'interne', 404);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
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
