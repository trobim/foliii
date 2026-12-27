import { Hono } from 'hono';
import { AMIS, ANNONCE, COMPTE, JEUX, OBJETS_CADEAU, STATISTIQUES } from '@foliii/content';
import {
  clePseudo,
  EffacerJoueurSchema,
  EnvoyerCadeauSchema,
  PartieMetalSchema,
  ReglerPauseSchema,
  IdJoueurSchema,
  PublierAnnonceSchema,
  ReglerAccesSchema,
  ReglerTesteurSchema,
  RepondreAvisSchema,
  type AccesJeux,
  type AmisDuJoueur,
  type AnnonceAdmin,
  type CadeauEnvoye,
  type CodeTemporaire,
  CreerGroupeSchema,
  CreerInvitationSchema,
  ReglerGroupeSchema,
  type InvitationCreee,
  type ListeAvis,
  type ListeGroupes,
  type ListeInvitations,
  type LienParents,
  type ListeJoueurs,
  type ListePlantages,
  type Ok,
  type Sauvegardes,
  type Statistiques,
} from '@foliii/protocol';
import { niveauDe } from '@foliii/game-core';
import { emailTechnique } from '../auth.ts';
import { jourDe, joursAvant } from '../classement.ts';
import { empreinte, nouveauCodeInvitation, nouveauCodeTemporaire, nouveauJeton } from '../codes.ts';
import { erreur, exigerAdmin, exigerJoueur, idLigne, lireJson, type Env } from '../contexte.ts';
import type { InvitationLigne } from '../depot.ts';
import { lireNiveauxGagnes } from '../niveaux.ts';
import { prevenir, TOUS } from '../notifications.ts';
import { validerFerme } from '../validerFerme.ts';

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Une réservation plus vieille est abandonnée (même durée que dans utiliser_invitation). */
const RESERVATION_MS = 10 * 60 * 1000;

/** Administration : seulement pour un joueur admin (403 `pasAdmin` sinon). */
export const admin = new Hono<Env>();

admin.use('*', exigerJoueur, exigerAdmin);

const sansDoublon = (ids: string[]) => [...new Set(ids.map((id) => id.toLowerCase()))];

/** Nouvelle invitation, avec un nom si l'admin en donne un. Son code reste lisible pour lui tant qu'il peut servir. */
admin.post('/invitations', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const lu = CreerInvitationSchema.safeParse((await lireJson(c)) ?? {});
  if (!lu.success) return erreur(c, 'interne', 400);
  const { places = 1, jours = COMPTE.invitationJours, pieces, amis, groupe } = lu.data;
  const permis = (choix: readonly number[], n: number) => choix.includes(n);
  if (
    !permis(COMPTE.invitationPlaces, places) ||
    !permis(COMPTE.invitationDurees, jours) ||
    (pieces !== null && !permis(COMPTE.invitationPieces, pieces)) ||
    amis.length > COMPTE.invitationAmisMax
  )
    return erreur(c, 'interne', 400);
  // Le message d'une invitation de groupe porte le nom du groupe.
  const nom =
    groupe === null ? lu.data.nom : (await depot.listerGroupes()).find((g) => g.id === groupe)?.nom;
  if (nom === undefined) return erreur(c, 'interne', 404);
  const code = nouveauCodeInvitation();
  const expireLe = new Date(maintenant() + jours * JOUR_MS).toISOString();
  await depot.creerInvitation({
    codeHash: await empreinte(code),
    code,
    nom,
    places,
    pieces,
    amis: sansDoublon(amis),
    groupe,
    apercu: code.slice(0, 4),
    creePar: c.get('joueur').id,
    expireLe,
  });
  const reponse: InvitationCreee = { code, expireLe };
  return c.json(reponse, 201);
});

function etat(i: InvitationLigne, maintenant: number) {
  if (i.utiliseLe || (i.places > 1 && i.arrives >= i.places)) return 'utilisee' as const;
  if (i.reserveLe && Date.parse(i.reserveLe) > maintenant - RESERVATION_MS) return 'utilisee';
  if (i.expireLe && Date.parse(i.expireLe) <= maintenant) return 'expiree' as const;
  return 'libre' as const;
}

admin.get('/invitations', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const t = maintenant();
  const reponse: ListeInvitations = {
    invitations: (await depot.listerInvitations()).map((i) => {
      const e = etat(i, t);
      return {
        id: i.id,
        apercu: i.apercu,
        nom: i.nom,
        etat: e,
        ...(e === 'libre' && i.code ? { code: i.code } : {}),
        ...(i.utiliseePar ? { utiliseePar: i.utiliseePar } : {}),
        ...(i.utiliseLe ? { utiliseeLe: i.utiliseLe } : {}),
        places: i.places,
        arrives: i.arrives,
        ...(i.groupe !== null && { groupe: i.groupe }),
        creeLe: i.creeLe,
        expireLe: i.expireLe,
      };
    }),
  };
  return c.json(reponse, 200);
});

/** Efface une invitation dont personne ne s'est servi : son lien ne marche plus. */
admin.delete('/invitations/:id', async (c) => {
  const id = idLigne(c.req.param('id'));
  if (id === null || !(await c.get('deps').depot.effacerInvitation(id))) {
    return erreur(c, 'interne', 404);
  }
  const reponse: Ok = { ok: true };
  return c.json(reponse, 200);
});

/* ---------- Groupes : une famille, un club ; tout le monde y est ami ---------- */

admin.get('/groupes', async (c) => {
  const parPseudo = (x: { pseudo: string }, y: { pseudo: string }) =>
    x.pseudo.localeCompare(y.pseudo, 'fr');
  const reponse: ListeGroupes = {
    groupes: (await c.get('deps').depot.listerGroupes()).map((g) => ({
      ...g,
      membres: g.membres.sort(parPseudo),
    })),
  };
  return c.json(reponse, 200);
});

admin.post('/groupes', async (c) => {
  const lu = CreerGroupeSchema.safeParse(await lireJson(c));
  if (!lu.success || lu.data.membres.length > AMIS.groupeMax) return erreur(c, 'interne', 400);
  await c.get('deps').depot.reglerGroupe(
    {
      id: null,
      nom: lu.data.nom,
      auteur: c.get('joueur').id,
      ajouter: sansDoublon(lu.data.membres),
      retirer: [],
    },
    AMIS.groupeMax,
    AMIS.maxAmis,
  );
  return c.json({ ok: true } satisfies Ok, 201);
});

admin.put('/groupes/:id', async (c) => {
  const id = idLigne(c.req.param('id'));
  const lu = ReglerGroupeSchema.safeParse(await lireJson(c));
  if (!lu.success || lu.data.ajouter.length > AMIS.groupeMax) return erreur(c, 'interne', 400);
  const { nom, ajouter, retirer } = lu.data;
  const fait =
    id !== null &&
    (await c.get('deps').depot.reglerGroupe(
      {
        id,
        nom,
        auteur: c.get('joueur').id,
        ajouter: sansDoublon(ajouter),
        retirer: sansDoublon(retirer),
      },
      AMIS.groupeMax,
      AMIS.maxAmis,
    ));
  return fait ? c.json({ ok: true } satisfies Ok, 200) : erreur(c, 'interne', 404);
});

/** Efface un groupe et ses liens. Ses joueurs restent amis. */
admin.delete('/groupes/:id', async (c) => {
  const id = idLigne(c.req.param('id'));
  if (id === null || !(await c.get('deps').depot.effacerGroupe(id)))
    return erreur(c, 'interne', 404);
  return c.json({ ok: true } satisfies Ok, 200);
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

/** Les plantages des jeux : ce qui casse, sur quels appareils, jamais chez qui. */
admin.get('/plantages', async (c) => {
  const reponse: ListePlantages = { plantages: await c.get('deps').depot.listerPlantages() };
  return c.json(reponse, 200);
});

admin.post('/plantages/:id/repare', async (c) => {
  const id = idLigne(c.req.param('id'));
  const { depot, maintenant } = c.get('deps');
  if (id === null || !(await depot.reparerPlantage(id, new Date(maintenant()).toISOString()))) {
    return erreur(c, 'interne', 404);
  }
  return c.json({ ok: true } satisfies Ok, 200);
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
  const deps = c.get('deps');
  const { id: moi, pseudo } = c.get('joueur');
  if (id === null || !(await deps.depot.repondreAvis(moi, id, lu.data.texte))) {
    return erreur(c, 'interne', 404);
  }
  await prevenir(deps, () => deps.depot.auteurAvis(id), {
    message: 'reponse',
    de: String(id),
    valeurs: { pseudo },
  });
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
  const deps = c.get('deps');
  const { id, pseudo } = c.get('joueur');
  const joueurs = await deps.depot.envoyerCadeau(id, lu.data);
  if (joueurs === 0) return erreur(c, 'interne', 404);
  const { joueurId, envoi } = lu.data;
  await prevenir(deps, joueurId === null ? TOUS : joueurId.toLowerCase(), {
    message: 'cadeauAdmin',
    de: envoi,
    valeurs: { pseudo },
  });
  const reponse: CadeauEnvoye = { joueurs };
  return c.json(reponse, 201);
});

/* ---------- La page des jeux : nouvelle, jeux ouverts, testeurs ---------- */

admin.get('/annonce', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const reponse: AnnonceAdmin = { annonce: await depot.lireAnnonce(new Date(maintenant())) };
  return c.json(reponse, 200);
});

admin.post('/annonce', async (c) => {
  const lu = PublierAnnonceSchema.safeParse(await lireJson(c));
  if (!lu.success || !ANNONCE.jours.some((j) => j === lu.data.jours)) {
    return erreur(c, 'interne', 400);
  }
  const { depot, maintenant } = c.get('deps');
  const { texte, jours } = lu.data;
  const finitLe = new Date(maintenant() + jours * JOUR_MS).toISOString();
  const id = await depot.publierAnnonce(texte, finitLe);
  const reponse: AnnonceAdmin = { annonce: { id, texte, finitLe } };
  return c.json(reponse, 201);
});

admin.delete('/annonce', async (c) => {
  await c.get('deps').depot.retirerAnnonce();
  return c.json({ ok: true } satisfies Ok, 200);
});

admin.get('/jeux', async (c) => {
  const reponse: AccesJeux = { acces: await c.get('deps').depot.lireAccesJeux() };
  return c.json(reponse, 200);
});

admin.put('/jeux/:jeu', async (c) => {
  const jeu = JEUX.find((j) => j.id === c.req.param('jeu'));
  const lu = ReglerAccesSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  if (!jeu) return erreur(c, 'interne', 404);
  await c.get('deps').depot.reglerAccesJeu(jeu.id, lu.data.acces);
  return c.json({ ok: true } satisfies Ok, 200);
});

/** Un joueur cité dans l'adresse (uuid, en minuscules), ou null. */
function idDe(brut: string): string | null {
  const lu = IdJoueurSchema.safeParse(brut);
  return lu.success ? lu.data.toLowerCase() : null;
}

admin.put('/joueurs/:id/testeur', async (c) => {
  const id = idDe(c.req.param('id'));
  const lu = ReglerTesteurSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  if (id === null || !(await c.get('deps').depot.reglerTesteur(id, lu.data.testeur))) {
    return erreur(c, 'joueurInconnu', 404);
  }
  return c.json({ ok: true } satisfies Ok, 200);
});

/* ---------- Les amis d'un joueur ---------- */

admin.get('/joueurs/:id/amis', async (c) => {
  const id = idDe(c.req.param('id'));
  if (id === null) return erreur(c, 'joueurInconnu', 404);
  const lignes = await c.get('deps').depot.listerAmities(id);
  const reponse: AmisDuJoueur = {
    amis: lignes
      .map((l) => ({
        id: l.autreId,
        pseudo: l.autrePseudo,
        avatar: l.autreAvatar,
        accepte: l.etat === 'amis',
      }))
      .sort((x, y) => x.pseudo.localeCompare(y.pseudo, 'fr')),
  };
  return c.json(reponse, 200);
});

/** Relie deux joueurs tout de suite, sans demande à accepter. */
admin.put('/joueurs/:id/amis/:autre', async (c) => {
  const id = idDe(c.req.param('id'));
  const autre = idDe(c.req.param('autre'));
  if (id === null || autre === null) return erreur(c, 'joueurInconnu', 404);
  const r = await c.get('deps').depot.lierAmis(id, autre, AMIS.maxAmis);
  if (r === 'joueurInconnu') return erreur(c, r, 404);
  if (r === 'tropDAmis') return erreur(c, r, 400);
  return c.json({ ok: true } satisfies Ok, 200);
});

admin.delete('/joueurs/:id/amis/:autre', async (c) => {
  const id = idDe(c.req.param('id'));
  const autre = idDe(c.req.param('autre'));
  if (id === null || autre === null || !(await c.get('deps').depot.retirerAmi(id, autre))) {
    return erreur(c, 'pasAmis', 404);
  }
  return c.json({ ok: true } satisfies Ok, 200);
});

/* ---------- Le lien de ses parents ---------- */

admin.get('/joueurs/:id/parents', async (c) => {
  const id = idDe(c.req.param('id'));
  if (id === null) return erreur(c, 'joueurInconnu', 404);
  const ligne = await c.get('deps').depot.parentsDe(id);
  return c.json({ jeton: ligne?.jeton ?? null } satisfies LienParents, 200);
});

admin.put('/joueurs/:id/parents', async (c) => {
  const { depot } = c.get('deps');
  const id = idDe(c.req.param('id'));
  if (id === null || !(await depot.joueurParId(id))) return erreur(c, 'joueurInconnu', 404);
  const jeton = await depot.creerParents(id, nouveauJeton());
  return c.json({ jeton } satisfies LienParents, 200);
});

/** Le lien ne marche plus, et les limites s'en vont avec lui : personne ne pourrait les enlever. */
admin.delete('/joueurs/:id/parents', async (c) => {
  const id = idDe(c.req.param('id'));
  if (id === null) return erreur(c, 'joueurInconnu', 404);
  await c.get('deps').depot.couperParents(id);
  return c.json({ jeton: null } satisfies LienParents, 200);
});

/* ---------- Revenir en arrière, pause, effacer ---------- */

admin.get('/joueurs/:id/sauvegardes', async (c) => {
  const { depot } = c.get('deps');
  const id = idDe(c.req.param('id'));
  if (id === null) return erreur(c, 'joueurInconnu', 404);
  const [ferme, copies] = await Promise.all([depot.lireFerme(id), depot.listerSauvegardes(id)]);
  const reponse: Sauvegardes = {
    ferme: { niveau: niveauDeFerme(ferme?.donnees), jours: [] },
    metal: [],
  };
  for (const { id: numero, jeu, faiteLe, donnees } of copies) {
    if (jeu === 'farm') {
      // Une copie illisible ne se propose pas.
      const niveau = niveauDeFerme(donnees);
      if (niveau !== null) reponse.ferme.jours.push({ id: numero, faiteLe, niveau });
    } else {
      const lue = PartieMetalSchema.safeParse(donnees);
      if (!lue.success) continue;
      const finis = Object.keys(lue.data.niveaux).length;
      // Une partie jamais commencée ne manque à personne.
      if (finis > 0) reponse.metal.push({ id: numero, faiteLe, finis });
    }
  }
  return c.json(reponse, 200);
});

function niveauDeFerme(donnees: unknown): number | null {
  const ferme = donnees === undefined ? null : validerFerme(donnees);
  return ferme && niveauDe(ferme.xp).niveau;
}

/** La ferme redevient celle de ce jour-là, ou la partie de Popcorn Metal effacée revient. */
admin.post('/joueurs/:id/sauvegardes/:sauvegarde', async (c) => {
  const { depot } = c.get('deps');
  const id = idDe(c.req.param('id'));
  const numero = idLigne(c.req.param('sauvegarde'));
  if (id === null) return erreur(c, 'joueurInconnu', 404);
  const copie = (await depot.listerSauvegardes(id)).find((s) => s.id === numero);
  if (!copie) return erreur(c, 'interne', 404);
  if (copie.jeu === 'farm') {
    const ferme = validerFerme(copie.donnees);
    if (!ferme) return erreur(c, 'fermeInvalide', 400);
    await depot.revenirFerme(id, ferme, ferme.version);
  } else {
    const r = await depot.rendrePartieMetal(id, copie.id);
    if (r === 'inconnue') return erreur(c, 'interne', 404);
    if (r === 'plein') return erreur(c, 'placesPrises', 400);
  }
  return c.json({ ok: true } satisfies Ok, 200);
});

/** Un compte en pause ne joue plus en ligne et n'entre plus dans les jeux ; rien n'est perdu. */
admin.put('/joueurs/:id/pause', async (c) => {
  const { depot } = c.get('deps');
  const lu = ReglerPauseSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const id = idDe(c.req.param('id'));
  const joueur = id === null ? null : await depot.joueurParId(id);
  if (!joueur) return erreur(c, 'joueurInconnu', 404);
  if (joueur.admin) return erreur(c, 'pasAdmin', 403);
  await depot.reglerPause(joueur.id, lu.data.pause);
  if (lu.data.pause) await depot.oublierAppareilsDe(joueur.id);
  return c.json({ ok: true } satisfies Ok, 200);
});

/** Efface un compte pour de bon. Son pseudo recopié doit être le bon ; jamais un compte admin. */
admin.delete('/joueurs/:id', async (c) => {
  const { depot, auth } = c.get('deps');
  const id = idDe(c.req.param('id'));
  const lu = EffacerJoueurSchema.safeParse(await lireJson(c));
  const joueur = id === null ? null : await depot.joueurParId(id);
  if (!joueur) return erreur(c, 'joueurInconnu', 404);
  if (joueur.admin) return erreur(c, 'pasAdmin', 403);
  if (!lu.success || clePseudo(lu.data.pseudo) !== clePseudo(joueur.pseudo)) {
    return erreur(c, 'pseudoInvalide', 400);
  }
  await depot.effacerEchecs(clePseudo(joueur.pseudo));
  if (!(await auth.effacerUtilisateur(joueur.id))) return erreur(c, 'interne', 500);
  return c.json({ ok: true } satisfies Ok, 200);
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
  // Qui connaissait l'ancien code ne reçoit plus rien ; le joueur se réinscrit à sa prochaine visite.
  await depot.oublierAppareilsDe(joueur.id);
  const reponse: CodeTemporaire = { codeTemporaire };
  return c.json(reponse, 200);
});
