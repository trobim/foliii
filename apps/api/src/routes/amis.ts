import { Hono, type Context } from 'hono';
import { AMIS } from '@foliii/content';
import {
  nomAuHasard,
  offrirCadeau,
  recevoirCadeau,
  validerNom,
  type Ferme,
} from '@foliii/game-core';
import {
  AjouterAmiSchema,
  CadeauSchema,
  DemandeAmiSchema,
  EmojiAmiSchema,
  EmojisLusSchema,
  EnvoyerEmojiSchema,
  IdJoueurSchema,
  IdLigneSchema,
  OffrirCadeauSchema,
  OuvrirCadeauSchema,
  clePseudo,
  type AjouterAmiReponse,
  type CadeauMessage,
  type CadeauReponse,
  type Classement,
  type Conflit,
  type FermeAmi,
  type FermeSauvegardee,
  type ListeAmis,
  type Nouvelles,
  type NumeroAmi,
  type Ok,
  type Suggestions,
} from '@foliii/protocol';
import type { ResultatDemande } from '../depot.ts';
import { jourDe, retenirClassement } from '../classement.ts';
import { pseudoAutorise } from '../codes.ts';
import { moiEtMesAmis } from '../entreAmis.ts';
import { erreur, exigerJoueur, lireJson, type Env } from '../contexte.ts';
import { prevenir } from '../notifications.ts';
import { validerFerme } from '../validerFerme.ts';

/**
 * J5 « Les copains » : amis, demandes, émojis, cadeaux, visite, classement entre amis.
 * L'id du joueur vient toujours du jeton vérifié ; celui de l'autre joueur est revérifié à
 * chaque action (amitié lue dans la base). Tout ce qui passe d'une ferme à l'autre est
 * recalculé ici avec game-core, sur la ferme du serveur, à l'heure du serveur.
 * Sur un joueur qui n'est pas un ami, rien d'autre que `joueurInconnu` / `pasAmis`.
 */
export const amis = new Hono<Env>();
/** `POST /api/cadeaux/:id/ouvrir`. */
export const cadeaux = new Hono<Env>();

amis.use('*', exigerJoueur);
cadeaux.use('*', exigerJoueur);

const ok = (c: Context<Env>) => c.json({ ok: true } satisfies Ok, 200);

/** `:id` d'un autre joueur (uuid, en minuscules), ou null. */
function idJoueur(c: Context<Env>): string | null {
  const lu = IdJoueurSchema.safeParse(c.req.param('id'));
  return lu.success ? lu.data.toLowerCase() : null;
}

/** Graine stable (FNV-1a) tirée d'un texte, pour les noms de remplacement. */
function graine(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}

/**
 * Un nom de cochon d'Inde peut-il être montré à un autre joueur ? La ferme est écrite par le
 * jeu (le serveur ne voit que sa forme) : on revérifie les règles de nom et les mots interdits
 * des pseudos.
 */
function nomMontrable(nom: string): boolean {
  const verdict = validerNom(nom);
  // Nom réservé : un des nôtres (Popcorn, Chocolat…), que les pseudos n'ont pas le droit de prendre.
  if (verdict === 'nomReserve') return true;
  return verdict === 'ok' && pseudoAutorise(nom);
}

/**
 * La ferme d'un ami telle qu'on la montre en visite : un nom douteux est remplacé par un nom
 * de NOMS_BEBES, et le « Cadeau de … » est toujours retiré (c'est le pseudo d'un tiers, que le
 * visiteur n'a pas à connaître). Les autres noms (sauvages, voyageurs) n'y sont pas.
 */
function fermePourVisite(ferme: FermeSauvegardee): FermeSauvegardee {
  const { mondes, neige } = ferme;
  return {
    ...ferme,
    // Les sauvages et les voyageurs du Pérou ont un nom eux aussi, et la visite ne les montre pas.
    voyages: [],
    ...(neige && { neige: { ...neige, givre: [] } }),
    ...(mondes && {
      mondes: Object.fromEntries(
        Object.entries(mondes).map(([id, m]) => [id, { ...m, sauvages: [] }]),
      ),
    }),
    cochons: ferme.cochons.map((x) => {
      const cochon = { ...x };
      if (!nomMontrable(cochon.nom)) {
        cochon.nom = nomAuHasard(graine(cochon.id), ferme as unknown as Ferme);
        delete cochon.nomDonne;
      }
      delete cochon.offertPar;
      return cochon;
    }),
  };
}

/** Le cadeau tel qu'il sera enregistré : nom revérifié (sinon un nom de NOMS_BEBES). */
function cadeauMontrable(cadeau: CadeauMessage, ferme: Ferme, graineTexte: string) {
  if (cadeau.type !== 'cochon' || nomMontrable(cadeau.cochon.nom)) return cadeau;
  const cochon = { ...cadeau.cochon, nom: nomAuHasard(graine(graineTexte), ferme) };
  delete cochon.nomDonne;
  return { type: 'cochon' as const, cochon };
}

/**
 * 409 : la ferme du serveur, que le jeu adopte avant de réessayer. Plus de ferme lisible sur le
 * serveur (effacée entre la lecture et l'écriture) : 400 `cadeauImpossible`, pas une panne.
 */
async function conflit(c: Context<Env>, joueurId: string) {
  const serveur = await c.get('deps').depot.lireFerme(joueurId);
  const fermeServeur = serveur ? validerFerme(serveur.donnees) : null;
  if (!serveur || !fermeServeur) return erreur(c, 'cadeauImpossible', 400);
  const corps: Conflit = { erreur: 'conflit', ferme: fermeServeur, revision: serveur.revision };
  return c.json(corps, 409);
}

/* ---------- Amis et demandes ---------- */

amis.get('/', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur').id;
  const [lignes, groupes] = await Promise.all([depot.listerAmities(moi), depot.groupesDe(moi)]);
  const idsAmis = lignes.filter((l) => l.etat === 'amis').map((l) => l.autreId);
  const scores = await depot.classementDe(idsAmis);
  const parPseudo = (x: { pseudo: string }, y: { pseudo: string }) =>
    x.pseudo.localeCompare(y.pseudo, 'fr');
  const reponse: ListeAmis = {
    amis: lignes
      .filter((l) => l.etat === 'amis')
      .map((l) => {
        const s = scores.get(l.autreId);
        return {
          id: l.autreId,
          pseudo: l.autrePseudo,
          avatar: l.autreAvatar,
          niveau: Math.max(1, Math.floor(s?.niveau ?? 1)),
          carnet: Math.max(0, Math.floor(s?.carnet ?? 0)),
        };
      })
      .sort(parPseudo),
    demandesRecues: lignes
      .filter((l) => l.etat === 'demande' && !l.demandeParMoi)
      .map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, avatar: l.autreAvatar }))
      .sort(parPseudo),
    demandesEnvoyees: lignes
      .filter((l) => l.etat === 'demande' && l.demandeParMoi)
      .map((l) => ({ id: l.autreId, pseudo: l.autrePseudo, avatar: l.autreAvatar }))
      .sort(parPseudo),
    // Seulement ses amis : un membre retiré de ses amis ne réapparaît pas par le groupe.
    groupes: groupes.map((g) => ({
      id: g.id,
      nom: g.nom,
      amis: g.membres.filter((id) => idsAmis.includes(id)),
    })),
  };
  return c.json(reponse, 200);
});

/** Ce qui a empêché de demander quelqu'un, ou null si c'est fait. */
function refus(c: Context<Env>, r: ResultatDemande) {
  switch (r) {
    case 'joueurInconnu':
      return erreur(c, r, 404);
    case 'dejaAmis':
      return erreur(c, r, 409);
    case 'soiMeme':
    case 'tropDAmis':
      return erreur(c, r, 400);
    case 'tropDeDemandes':
      return erreur(c, r, 429);
    case 'demande':
    case 'amis':
    case 'dejaDemande':
      return null;
  }
}

/** Demande par pseudo exact, et prévient l'autre. Il m'avait déjà demandé : amis tout de suite. */
async function demander(c: Context<Env>, pseudo: string): Promise<ResultatDemande> {
  const deps = c.get('deps');
  const { depot, maintenant } = deps;
  const moi = c.get('joueur');
  // Recherche du pseudo dans la même transaction que la demande, comptée chaque fois (connu
  // ou non) : AMIS.recherchesParJour au plus, pour qu'on ne devine pas les pseudos en rafale.
  const r = await depot.demanderAmi(
    moi.id,
    clePseudo(pseudo),
    jourDe(maintenant()),
    AMIS.maxAmis,
    AMIS.demandesParJour,
    AMIS.recherchesParJour,
  );
  if (r === 'demande' || r === 'amis')
    await prevenir(deps, async () => (await depot.joueurParCle(clePseudo(pseudo)))?.id, {
      message: r === 'amis' ? 'accepte' : 'demande',
      de: moi.id,
      valeurs: { pseudo: moi.pseudo },
    });
  return r;
}

amis.post('/demandes', async (c) => {
  const lu = DemandeAmiSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'joueurInconnu', 404);
  return refus(c, await demander(c, lu.data.pseudo)) ?? ok(c);
});

/* ---------- La page des jeux : numéro, ajouter, « Tu les connais ? » ---------- */

/** Mon numéro à dire à un ami. Redemandé, le même reste bon AMIS.numeroMinutes de plus. */
amis.post('/numero', async (c) => {
  const reponse: NumeroAmi = await c
    .get('deps')
    .depot.creerNumeroAmi(c.get('joueur').id, AMIS.numeroMinutes);
  return c.json(reponse, 200);
});

/** Le numéro d'un ami, sinon son pseudo (qui peut n'avoir que des chiffres lui aussi). */
amis.post('/ajouter', async (c) => {
  const deps = c.get('deps');
  const { depot, maintenant } = deps;
  const moi = c.get('joueur');
  const lu = AjouterAmiSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'joueurInconnu', 404);
  const { qui } = lu.data;
  const devenu = async (id: string | undefined) => {
    const ami = id && (await depot.listerAmities(moi.id)).find((l) => l.autreId === id);
    const reponse: AjouterAmiReponse = {
      ami: ami ? { id: ami.autreId, pseudo: ami.autrePseudo, avatar: ami.autreAvatar } : null,
    };
    return c.json(reponse, 200);
  };

  const numero = qui.replace(/\s/g, '');
  if (/^\d{5}$/.test(numero)) {
    const { statut, ami } = await depot.ajouterParNumero(
      moi.id,
      numero,
      jourDe(maintenant()),
      AMIS.maxAmis,
      AMIS.recherchesParJour,
    );
    if (statut === 'amis' && ami) {
      await prevenir(deps, ami, {
        message: 'accepte',
        de: moi.id,
        valeurs: { pseudo: moi.pseudo },
      });
      return devenu(ami);
    }
    const non = statut === 'joueurInconnu' ? null : refus(c, statut);
    if (non) return non;
  }

  const pseudo = DemandeAmiSchema.safeParse({ pseudo: qui });
  if (!pseudo.success) return erreur(c, 'joueurInconnu', 404);
  const r = await demander(c, pseudo.data.pseudo);
  return (
    refus(c, r) ??
    devenu(r === 'amis' ? (await depot.joueurParCle(clePseudo(pseudo.data.pseudo)))?.id : undefined)
  );
});

amis.get('/suggestions', async (c) => {
  const reponse: Suggestions = {
    suggestions: await c.get('deps').depot.suggererAmis(c.get('joueur').id, AMIS.suggestionsMax),
  };
  return c.json(reponse, 200);
});

amis.post('/demandes/:id/accepter', async (c) => {
  const autre = idJoueur(c);
  if (!autre) return erreur(c, 'joueurInconnu', 404);
  const deps = c.get('deps');
  const moi = c.get('joueur');
  const r = await deps.depot.accepterAmi(moi.id, autre, AMIS.maxAmis);
  if (r === 'pasDeDemande') return erreur(c, 'joueurInconnu', 404);
  if (r === 'tropDAmis') return erreur(c, 'tropDAmis', 400);
  await prevenir(deps, autre, {
    message: 'accepte',
    de: moi.id,
    valeurs: { pseudo: moi.pseudo },
  });
  return ok(c);
});

/** Refuse une demande reçue (ou annule une demande envoyée). Sans demande : ok quand même. */
amis.post('/demandes/:id/refuser', async (c) => {
  const autre = idJoueur(c);
  if (!autre) return erreur(c, 'joueurInconnu', 404);
  await c.get('deps').depot.refuserDemande(c.get('joueur').id, autre);
  return ok(c);
});

/** Retire un ami (ou une demande). Déjà retiré : ok quand même. */
amis.delete('/:id', async (c) => {
  const autre = idJoueur(c);
  if (!autre) return erreur(c, 'pasAmis', 403);
  await c.get('deps').depot.retirerAmi(c.get('joueur').id, autre);
  return ok(c);
});

/* ---------- Boîte aux lettres et émojis ---------- */

amis.get('/nouvelles', async (c) => {
  const { depot, maintenant } = c.get('deps');
  const t = maintenant();
  const n = await depot.nouvelles(
    c.get('joueur').id,
    jourDe(t),
    t - AMIS.dessinsGardesHeures * 3_600_000,
  );
  const reponse: Nouvelles = {
    // Un cadeau illisible (contenu d'une ancienne version) n'est pas montré.
    cadeaux: n.cadeaux.flatMap((x) => {
      const cadeau = CadeauSchema.safeParse(x.contenu);
      return cadeau.success
        ? [{ id: x.id, dePseudo: x.dePseudo ?? '?', cadeau: cadeau.data, creeLe: x.creeLe }]
        : [];
    }),
    emojis: n.emojis.flatMap((x) => {
      const emoji = EmojiAmiSchema.safeParse(x.emoji);
      return emoji.success
        ? [{ id: x.id, dePseudo: x.dePseudo, emoji: emoji.data, creeLe: x.creeLe, lu: x.lu }]
        : [];
    }),
    demandes: n.demandes,
    cadeauDuJourFait: n.cadeauxDuJour >= AMIS.cadeauxParJour,
  };
  return c.json(reponse, 200);
});

amis.post('/emojis/lus', async (c) => {
  const lu = EmojisLusSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const ids = lu.data.ids.filter((x): x is number => typeof x === 'number');
  if (ids.length > 0) await c.get('deps').depot.marquerEmojisLus(c.get('joueur').id, ids);
  return ok(c);
});

/** « Vider » : mes dessins déjà vus partent (ceux pas encore vus restent). */
amis.post('/emojis/vider', async (c) => {
  await c.get('deps').depot.viderEmojisLus(c.get('joueur').id);
  return ok(c);
});

amis.post('/:id/emoji', async (c) => {
  const deps = c.get('deps');
  const { depot, maintenant } = deps;
  const moi = c.get('joueur');
  const autre = idJoueur(c);
  if (!autre) return erreur(c, 'pasAmis', 403);
  const lu = EnvoyerEmojiSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'interne', 400);
  const r = await depot.envoyerEmoji(
    moi.id,
    autre,
    lu.data.emoji,
    jourDe(maintenant()),
    AMIS.emojisParJour,
  );
  if (r === 'pasAmis') return erreur(c, 'pasAmis', 403);
  if (r === 'tropDEmojis') return erreur(c, 'tropDEmojis', 429);
  await prevenir(deps, autre, {
    message: 'dessin',
    de: moi.id,
    valeurs: { pseudo: moi.pseudo },
    jeu: 'farm',
  });
  return ok(c);
});

/* ---------- Cadeaux ---------- */

/**
 * Offre un bébé ou un champignon à un ami. Le serveur relit SA ferme du donneur, applique
 * `offrirCadeau` (game-core) à son heure, puis enregistre ferme + cadeau d'un seul coup.
 */
amis.post('/:id/cadeau', async (c) => {
  const deps = c.get('deps');
  const { depot } = deps;
  const moi = c.get('joueur').id;
  const autre = idJoueur(c);
  if (!autre) return erreur(c, 'pasAmis', 403);
  const lu = OffrirCadeauSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'cadeauImpossible', 400);
  if (!(await depot.sontAmis(moi, autre))) return erreur(c, 'pasAmis', 403);

  const lue = await depot.lireFerme(moi);
  const fermeServeur = lue ? validerFerme(lue.donnees) : null;
  if (!lue || !fermeServeur) return erreur(c, 'cadeauImpossible', 400);
  if (lue.revision !== lu.data.revision) return conflit(c, moi);

  const t = deps.maintenant();
  const ferme = fermeServeur as unknown as Ferme;
  const resultat = offrirCadeau(ferme, lu.data.contenu, t);
  // Héros, adulte, gardé, au nid, absent, plus de champignon : tout est `cadeauImpossible`.
  if ('erreur' in resultat) return erreur(c, 'cadeauImpossible', 400);
  const cadeau = CadeauSchema.safeParse(
    cadeauMontrable(resultat.cadeau as CadeauMessage, ferme, `${moi}:${t}`),
  );
  const nouvelle = validerFerme(resultat.ferme);
  if (!cadeau.success || !nouvelle) return erreur(c, 'cadeauImpossible', 400);

  const ecrit = await depot.offrirCadeau({
    donneur: moi,
    pour: autre,
    donnees: nouvelle,
    version: nouvelle.version,
    revisionAttendue: lue.revision,
    contenu: cadeau.data,
    jour: jourDe(t),
    maxParJour: AMIS.cadeauxParJour,
  });
  if (ecrit === 'pasAmis') return erreur(c, 'pasAmis', 403);
  if (ecrit === 'cadeauDejaFait') return erreur(c, 'cadeauDejaFait', 429);
  if (ecrit === 'conflit') return conflit(c, moi);

  await retenirClassement(deps, moi, nouvelle as unknown as Ferme);
  await prevenir(deps, autre, {
    message: 'cadeauAmi',
    de: moi,
    valeurs: { pseudo: c.get('joueur').pseudo },
    jeu: 'farm',
  });
  const reponse: CadeauReponse = { ferme: nouvelle, revision: ecrit.revision };
  return c.json(reponse, 200);
});

/**
 * Ouvre un cadeau reçu : `recevoirCadeau` (game-core) sur la ferme du serveur, puis ferme +
 * cadeau marqué ouvert d'un seul coup. Cabane pleine : le cadeau attend.
 */
cadeaux.post('/:id/ouvrir', async (c) => {
  const deps = c.get('deps');
  const { depot } = deps;
  const moi = c.get('joueur').id;
  const id = IdLigneSchema.safeParse(Number(c.req.param('id')));
  if (!id.success || typeof id.data !== 'number') return erreur(c, 'cadeauImpossible', 404);
  const cadeauId = id.data;
  const lu = OuvrirCadeauSchema.safeParse(await lireJson(c));
  if (!lu.success) return erreur(c, 'cadeauImpossible', 400);

  const recu = await depot.lireCadeau(cadeauId, moi);
  if (!recu) return erreur(c, 'cadeauImpossible', 404);
  const cadeau = CadeauSchema.safeParse(recu.contenu);
  if (!cadeau.success) return erreur(c, 'cadeauImpossible', 400);

  const lue = await depot.lireFerme(moi);
  const fermeServeur = lue ? validerFerme(lue.donnees) : null;
  if (!lue || !fermeServeur) return erreur(c, 'cadeauImpossible', 400);
  if (lue.revision !== lu.data.revision) return conflit(c, moi);

  const resultat = recevoirCadeau(
    fermeServeur as unknown as Ferme,
    cadeau.data as Parameters<typeof recevoirCadeau>[1],
    recu.dePseudo ?? '?',
    String(cadeauId),
    deps.maintenant(),
  );
  if ('erreur' in resultat) return erreur(c, resultat.erreur, 400);
  const nouvelle = validerFerme(resultat.ferme);
  if (!nouvelle) return erreur(c, 'cadeauImpossible', 400);

  const ecrit = await depot.ouvrirCadeau({
    joueurId: moi,
    cadeauId,
    donnees: nouvelle,
    version: nouvelle.version,
    revisionAttendue: lue.revision,
  });
  if (ecrit === 'introuvable') return erreur(c, 'cadeauImpossible', 404);
  if (ecrit === 'conflit') return conflit(c, moi);

  await retenirClassement(deps, moi, nouvelle as unknown as Ferme);
  const reponse: CadeauReponse = { ferme: nouvelle, revision: ecrit.revision };
  return c.json(reponse, 200);
});

/* ---------- Visite et classement ---------- */

/** La ferme d'un ami, telle qu'elle est sauvée (lecture seule). Pas ami : `pasAmis`. */
amis.get('/:id/ferme', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur').id;
  const autre = idJoueur(c);
  if (!autre || autre === moi || !(await depot.sontAmis(moi, autre))) {
    return erreur(c, 'pasAmis', 403);
  }
  const [joueur, lue] = await Promise.all([depot.joueurParId(autre), depot.lireFerme(autre)]);
  const ferme = lue ? validerFerme(lue.donnees) : null;
  if (!joueur || !ferme) return erreur(c, 'joueurInconnu', 404);
  const reponse: FermeAmi = { pseudo: joueur.pseudo, ferme: fermePourVisite(ferme) };
  return c.json(reponse, 200);
});

/** Classement entre amis, moi compris (valeurs retenues, arrondies à l'entier inférieur). */
amis.get('/classement', async (c) => {
  const { depot } = c.get('deps');
  const moi = c.get('joueur');
  const joueurs = await moiEtMesAmis(depot, moi);
  const scores = await depot.classementDe(joueurs.map((j) => j.id));
  const reponse: Classement = {
    lignes: joueurs
      .map((j) => {
        const s = scores.get(j.id);
        return {
          pseudo: j.pseudo,
          avatar: j.avatar,
          niveau: Math.max(1, Math.floor(s?.niveau ?? 1)),
          xp: Math.max(0, Math.floor(s?.xp ?? 0)),
          carnet: Math.max(0, Math.floor(s?.carnet ?? 0)),
          moi: j.moi,
        };
      })
      .sort((x, y) => y.xp - x.xp || y.carnet - x.carnet || x.pseudo.localeCompare(y.pseudo, 'fr')),
  };
  return c.json(reponse, 200);
});
