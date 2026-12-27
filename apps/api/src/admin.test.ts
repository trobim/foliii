import { describe, expect, it } from 'vitest';
import {
  CodeTemporaireSchema,
  CreerCompteReponseSchema,
  EntrerReponseSchema,
  ListeGroupesSchema,
  InvitationCreeeSchema,
  ListeAvisSchema,
  ListeInvitationsSchema,
  ListeJoueursSchema,
  ListeLettresSchema,
} from '@foliii/protocol';
import { AuthIndisponible } from './auth.ts';
import { empreinte } from './codes.ts';
import { appeler, mondeDeTest } from './faux.ts';

/** Un admin (code fondateur) et un joueur simple. */
async function monde() {
  const m = mondeDeTest();
  await m.depot.ajouterInvitation('FOND-ATEU-R234', { admin: true });
  await m.depot.ajouterInvitation('JOUE-URSI-MPLE');
  const creer = async (pseudo: string, invitation: string) =>
    CreerCompteReponseSchema.parse(
      (
        await appeler(m.app, 'POST', '/api/compte/creer', {
          corps: { pseudo, codeSecret: 'secret1', invitation },
        })
      ).corps,
    );
  const papa = await creer('Papa', 'FOND-ATEU-R234');
  const zoe = await creer('Zoe', 'JOUE-URSI-MPLE');
  const lettres = async (jeton: string) =>
    ListeLettresSchema.parse((await appeler(m.app, 'GET', '/api/lettres', { jeton })).corps);
  return { ...m, papa, zoe, lettres, jetonAdmin: papa.session.accessToken };
}

describe('POST /api/avis', () => {
  it('5 avis par jour, le 6e est refusé (429 tropDAvis), puis ça repasse', async () => {
    const m = await monde();
    const envoyer = () =>
      appeler(m.app, 'POST', '/api/avis', {
        jeton: m.zoe.session.accessToken,
        corps: { humeur: 'adore', texte: 'Trop bien', ecran: 'ferme', version: 'abc1234' },
      });
    for (let i = 0; i < 5; i += 1) {
      const r = await envoyer();
      expect(r.statut).toBe(200);
      expect(r.corps).toEqual({ ok: true });
    }
    const r = await envoyer();
    expect(r.statut).toBe(429);
    expect(r.corps).toEqual({ erreur: 'tropDAvis' });
    m.avancer(24 * 3600_000 + 1);
    expect((await envoyer()).statut).toBe(200);
  });

  it('texte trop long ou humeur inconnue : 400 ; non connecté : 401', async () => {
    const m = await monde();
    const jeton = m.zoe.session.accessToken;
    const long = await appeler(m.app, 'POST', '/api/avis', {
      jeton,
      corps: { humeur: 'bof', texte: 'x'.repeat(301) },
    });
    expect(long.statut).toBe(400);
    const humeur = await appeler(m.app, 'POST', '/api/avis', { jeton, corps: { humeur: 'grr' } });
    expect(humeur.statut).toBe(400);
    const anonyme = await appeler(m.app, 'POST', '/api/avis', { corps: { humeur: 'bof' } });
    expect(anonyme.statut).toBe(401);
    expect(m.depot.avis).toHaveLength(0);
  });
});

describe('administration', () => {
  it.each([
    ['POST', '/api/admin/invitations'],
    ['GET', '/api/admin/invitations'],
    ['DELETE', '/api/admin/invitations/1'],
    ['GET', '/api/admin/groupes'],
    ['POST', '/api/admin/groupes'],
    ['PUT', '/api/admin/groupes/1'],
    ['DELETE', '/api/admin/groupes/1'],
    ['GET', '/api/admin/avis'],
    ['GET', '/api/admin/joueurs'],
    ['POST', '/api/admin/avis/1/fait'],
    ['POST', '/api/admin/avis/1/reponse'],
    ['POST', '/api/admin/cadeaux'],
    ['POST', '/api/admin/joueurs/Papa/code-secret'],
  ])('%s %s : 403 pasAdmin pour un joueur simple, 401 sans jeton', async (methode, chemin) => {
    const m = await monde();
    const simple = await appeler(m.app, methode, chemin, { jeton: m.zoe.session.accessToken });
    expect(simple.statut).toBe(403);
    expect(simple.corps).toEqual({ erreur: 'pasAdmin' });
    const anonyme = await appeler(m.app, methode, chemin);
    expect(anonyme.statut).toBe(401);
    expect(anonyme.corps).toEqual({ erreur: 'nonConnecte' });
  });

  it('crée un code XXXX-XXXX-XXXX, relisible par l’admin tant qu’il n’a pas servi', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/admin/invitations', { jeton: m.jetonAdmin });
    expect(r.statut).toBe(201);
    const { code } = InvitationCreeeSchema.parse(r.corps);
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    const gardee = m.depot.invitations.at(-1)!;
    expect(gardee.codeHash).toBe(await empreinte(code));
    const lire = async () =>
      ListeInvitationsSchema.parse(
        (await appeler(m.app, 'GET', '/api/admin/invitations', { jeton: m.jetonAdmin })).corps,
      ).invitations.find((i) => i.id === gardee.id);
    expect(await lire()).toMatchObject({ etat: 'libre', nom: '', code });
    // Expirée : elle ne se renvoie plus.
    const fin = gardee.expireLe;
    gardee.expireLe = m.horloge() - 1;
    expect(await lire()).toMatchObject({ etat: 'expiree' });
    expect(await lire()).not.toHaveProperty('code');
    gardee.expireLe = fin;
    expect(gardee.apercu).toBe(code.slice(0, 4));
    expect(gardee.admin).toBe(false);
    // Expire dans 30 jours.
    expect(gardee.expireLe).toBe(m.horloge() + 30 * 24 * 3600_000);

    // Le code marche pour créer un compte, une seule fois.
    const creer = (pseudo: string) =>
      appeler(m.app, 'POST', '/api/compte/creer', {
        corps: { pseudo, codeSecret: 'secret1', invitation: code },
      });
    expect((await creer('Lou')).statut).toBe(201);
    expect((await creer('Max')).corps).toEqual({ erreur: 'invitationInvalide' });
    const servie = await lire();
    expect(servie).toMatchObject({ etat: 'utilisee', utiliseePar: 'Lou' });
    expect(servie?.utiliseeLe).toBeDefined();
    expect(JSON.stringify(servie)).not.toContain(code);
    expect(JSON.stringify(gardee)).not.toContain(code);
  });

  it('donne un nom à une invitation (24 caractères au plus)', async () => {
    const m = await monde();
    const creer = (nom: string) =>
      appeler(m.app, 'POST', '/api/admin/invitations', { jeton: m.jetonAdmin, corps: { nom } });
    expect((await creer('  Cousins ')).statut).toBe(201);
    expect(m.depot.invitations.at(-1)!.nom).toBe('Cousins');
    expect((await creer('x'.repeat(25))).statut).toBe(400);
  });

  it('à plusieurs : une ligne par arrivé, son cadeau et ses amis, puis complète', async () => {
    const m = await monde();
    const admin = m.depot.joueurs.values().next().value!.id;
    const inconnu = '00000000-0000-4000-8000-000000000009';
    const r = await appeler(m.app, 'POST', '/api/admin/invitations', {
      jeton: m.jetonAdmin,
      corps: { nom: 'Cousins', places: 2, jours: 7, pieces: 100, amis: [admin, inconnu] },
    });
    const { code, expireLe } = InvitationCreeeSchema.parse(r.corps);
    expect(Date.parse(expireLe)).toBe(m.horloge() + 7 * 24 * 3600_000);
    const lire = async () =>
      ListeInvitationsSchema.parse(
        (await appeler(m.app, 'GET', '/api/admin/invitations', { jeton: m.jetonAdmin })).corps,
      ).invitations.filter((i) => i.nom === 'Cousins');
    const creer = (pseudo: string) =>
      appeler(m.app, 'POST', '/api/compte/creer', {
        corps: { pseudo, codeSecret: 'secret1', invitation: code },
      });
    // Un pseudo déjà pris rend la place.
    expect((await creer('Zoe')).corps).toEqual({ erreur: 'pseudoPris' });
    const lou = await creer('Lou');
    expect(lou.statut).toBe(201);
    const { joueur } = lou.corps as { joueur: { id: string } };
    expect(await m.depot.sontAmis(joueur.id, admin)).toBe(true);
    expect((await m.depot.lettresDe(joueur.id)).map((l) => l.cadeau)).toEqual([
      { quoi: 'pieces', nombre: 100 },
    ]);
    expect((await lire()).map((i) => [i.etat, i.places, i.arrives, i.utiliseePar])).toEqual([
      ['libre', 2, 1, undefined],
      ['utilisee', 1, 0, 'Lou'],
    ]);
    // Une place réservée puis abandonnée redevient libre au bout de dix minutes.
    expect(await m.depot.utiliserInvitation(await empreinte(code))).not.toBeNull();
    expect((await creer('Max')).corps).toEqual({ erreur: 'invitationInvalide' });
    m.avancer(11 * 60_000);
    // Un cadeau en panne n'empêche ni le compte ni les amis.
    m.depot.envoyerCadeau = () => Promise.reject(new Error('panne'));
    const max = await creer('Max');
    expect(max.statut).toBe(201);
    const { joueur: arrive } = max.corps as { joueur: { id: string } };
    expect(await m.depot.sontAmis(arrive.id, admin)).toBe(true);
    expect((await creer('Eva')).corps).toEqual({ erreur: 'invitationInvalide' });
    const complete = (await lire())[0]!;
    expect(complete).toMatchObject({ etat: 'utilisee', arrives: 2 });
    expect(complete.code).toBeUndefined();
  });

  it('groupe : son lien fait entrer, et rend ami avec tout le groupe', async () => {
    const m = await monde();
    const admin = m.depot.joueurs.values().next().value!.id;
    const zoe = m.zoe.joueur.id;
    const appelerAdmin = (methode: string, chemin: string, corps?: unknown) =>
      appeler(m.app, methode, `/api/admin${chemin}`, { jeton: m.jetonAdmin, corps });
    const lire = async () =>
      ListeGroupesSchema.parse((await appelerAdmin('GET', '/groupes')).corps).groupes;

    expect(
      (await appelerAdmin('POST', '/groupes', { nom: ' Judo ', membres: [admin, zoe, zoe] }))
        .statut,
    ).toBe(201);
    expect(await m.depot.sontAmis(admin, zoe)).toBe(true);
    const [judo] = await lire();
    expect(judo).toMatchObject({ nom: 'Judo', membres: [{ pseudo: 'Papa' }, { pseudo: 'Zoe' }] });

    const lien = await appelerAdmin('POST', '/invitations', { places: 10, groupe: judo!.id });
    const { code } = InvitationCreeeSchema.parse(lien.corps);
    const lou = await appeler(m.app, 'POST', '/api/compte/creer', {
      corps: { pseudo: 'Lou', codeSecret: 'secret1', invitation: code },
    });
    const { groupe, joueur } = CreerCompteReponseSchema.parse(lou.corps);
    expect(groupe?.nom).toBe('Judo');
    expect(groupe?.amis.map((a) => a.pseudo).sort()).toEqual(['Papa', 'Zoe']);
    expect(await m.depot.sontAmis(joueur.id, zoe)).toBe(true);

    // Sortir du groupe garde les amis ; le lien ouvert suit le nouveau nom.
    const chemin = `/groupes/${judo!.id}`;
    expect(
      (await appelerAdmin('PUT', chemin, { nom: 'Judo club', ajouter: [], retirer: [zoe] })).statut,
    ).toBe(200);
    expect((await lire())[0]!.membres.map((x) => x.pseudo)).toEqual(['Lou', 'Papa']);
    expect(await m.depot.sontAmis(admin, zoe)).toBe(true);
    const { invitations } = ListeInvitationsSchema.parse(
      (await appelerAdmin('GET', '/invitations')).corps,
    );
    expect(invitations.find((i) => i.etat === 'libre')).toMatchObject({
      nom: 'Judo club',
      groupe: judo!.id,
    });

    // Effacer le groupe éteint son lien.
    expect((await appelerAdmin('DELETE', chemin)).statut).toBe(200);
    expect((await appelerAdmin('DELETE', chemin)).statut).toBe(404);
    expect(await lire()).toEqual([]);
    const max = await appeler(m.app, 'POST', '/api/compte/creer', {
      corps: { pseudo: 'Max', codeSecret: 'secret1', invitation: code },
    });
    expect(max.corps).toEqual({ erreur: 'invitationInvalide' });
    expect((await appelerAdmin('POST', '/invitations', { groupe: judo!.id })).statut).toBe(404);
    expect((await appelerAdmin('POST', '/groupes', { nom: '', membres: [] })).statut).toBe(400);
  });

  it('effacer une invitation à plusieurs garde ceux qui sont arrivés', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/admin/invitations', {
      jeton: m.jetonAdmin,
      corps: { nom: 'Club', places: 5 },
    });
    const { code } = InvitationCreeeSchema.parse(r.corps);
    const groupe = m.depot.invitations.at(-1)!.id;
    const creer = (pseudo: string) =>
      appeler(m.app, 'POST', '/api/compte/creer', {
        corps: { pseudo, codeSecret: 'secret1', invitation: code },
      });
    expect((await creer('Lou')).statut).toBe(201);
    const chemin = `/api/admin/invitations/${groupe}`;
    // Quelqu'un est en train de créer son compte avec une place.
    await m.depot.utiliserInvitation(await empreinte(code));
    expect((await appeler(m.app, 'DELETE', chemin, { jeton: m.jetonAdmin })).statut).toBe(404);
    m.avancer(11 * 60_000);
    expect((await appeler(m.app, 'DELETE', chemin, { jeton: m.jetonAdmin })).statut).toBe(200);
    expect((await creer('Max')).corps).toEqual({ erreur: 'invitationInvalide' });
    expect(m.depot.invitations.filter((i) => i.nom === 'Club')).toHaveLength(1);
  });

  it.each([{ places: 3 }, { places: 0 }, { jours: 365 }, { pieces: 5000 }, { amis: ['moi'] }])(
    'refuse un choix qui n’existe pas : %o',
    async (corps) => {
      const m = await monde();
      const r = await appeler(m.app, 'POST', '/api/admin/invitations', {
        jeton: m.jetonAdmin,
        corps,
      });
      expect(r.statut).toBe(400);
    },
  );

  it('efface une invitation dont personne ne s’est servi, jamais une autre', async () => {
    const m = await monde();
    const effacer = async (id: number | string) =>
      (await appeler(m.app, 'DELETE', `/api/admin/invitations/${id}`, { jeton: m.jetonAdmin }))
        .statut;
    const libre = await m.depot.ajouterInvitation('LIBR-XXXX-XXXX');
    const vieille = await m.depot.ajouterInvitation('VIEU-XXXX-XXXX', {
      expireLe: m.horloge() - 1,
    });
    const enCours = await m.depot.ajouterInvitation('ENCO-URSX-XXXX');
    enCours.reserveLe = m.horloge();
    expect(await effacer(libre.id)).toBe(200);
    expect(await effacer(libre.id)).toBe(404);
    expect(await effacer(vieille.id)).toBe(200);
    // Un compte est en train de se créer avec elle.
    expect(await effacer(enCours.id)).toBe(404);
    // Le code fondateur ne se recrée pas.
    const fondateur = await m.depot.ajouterInvitation('FOND-DEUX-XXXX', { admin: true });
    expect(await effacer(fondateur.id)).toBe(404);
    // Déjà utilisées, ou pas une invitation.
    expect(await effacer(1)).toBe(404);
    expect(await effacer(2)).toBe(404);
    expect(await effacer('abc')).toBe(404);
    expect(m.depot.invitations.map((i) => i.apercu)).toEqual(['FOND', 'JOUE', 'ENCO', 'FOND']);
    const r = await appeler(m.app, 'POST', '/api/compte/creer', {
      corps: { pseudo: 'Max', codeSecret: 'secret1', invitation: 'LIBR-XXXX-XXXX' },
    });
    expect(r.corps).toEqual({ erreur: 'invitationInvalide' });
  });

  it('liste les codes : utilisé par, libre, expiré (dates ISO)', async () => {
    const m = await monde();
    await appeler(m.app, 'POST', '/api/admin/invitations', { jeton: m.jetonAdmin });
    await m.depot.ajouterInvitation('VIEU-XXXX-XXXX', { expireLe: m.horloge() - 1 });
    const r = await appeler(m.app, 'GET', '/api/admin/invitations', { jeton: m.jetonAdmin });
    expect(r.statut).toBe(200);
    const { invitations } = ListeInvitationsSchema.parse(r.corps);
    expect(invitations.map((i) => [i.etat, i.utiliseePar ?? null])).toEqual([
      ['utilisee', 'Papa'],
      ['utilisee', 'Zoe'],
      ['libre', null],
      ['expiree', null],
    ]);
    expect(invitations[0]!.expireLe).toBeNull();
  });

  it('liste les joueurs : dernière partie et niveaux gagnés, rien de plus', async () => {
    const m = await monde();
    m.depot.vus.set(m.zoe.joueur.id, m.horloge());
    m.depot.machineJoueurs.set(m.zoe.joueur.id, { finis: 9, semaine: 9, lundi: null });
    const r = await appeler(m.app, 'GET', '/api/admin/joueurs', { jeton: m.jetonAdmin });
    expect(r.statut).toBe(200);
    const { joueurs } = ListeJoueursSchema.parse(r.corps);
    expect(joueurs.map((j) => [j.pseudo, j.admin, j.vuLe])).toEqual([
      ['Papa', true, null],
      ['Zoe', false, new Date(m.horloge()).toISOString()],
    ]);
    expect(joueurs[1]!.niveaux).toMatchObject({ farm: 0, metal: 0, machine: 9 });
    expect(Object.keys((r.corps as { joueurs: object[] }).joueurs[0]!).sort()).toEqual([
      'admin',
      'avatar',
      'creeLe',
      'id',
      'niveaux',
      'pause',
      'pseudo',
      'testeur',
      'vuLe',
    ]);
  });

  it('répond à un avis une seule fois : le joueur lit la réponse, puis l’avis est fait', async () => {
    const m = await monde();
    const jeton = m.zoe.session.accessToken;
    const admin = (chemin: string, corps?: object) =>
      appeler(m.app, 'POST', `/api/admin/avis/${chemin}`, { jeton: m.jetonAdmin, corps });
    await appeler(m.app, 'POST', '/api/avis', {
      jeton,
      corps: { humeur: 'bug', texte: 'Le nid clignote' },
    });
    const avis = async () =>
      ListeAvisSchema.parse(
        (await appeler(m.app, 'GET', '/api/admin/avis', { jeton: m.jetonAdmin })).corps,
      ).avis[0]!;
    const { id, ...neuf } = await avis();
    expect(neuf).toMatchObject({ pseudo: 'Zoe', humeur: 'bug', lu: false, fait: false });
    expect(neuf.reponse).toBeNull();

    expect((await admin(`${id}/reponse`, { texte: '  ' })).statut).toBe(400);
    expect((await admin(`${id}/reponse`, { texte: 'Réparé !' })).corps).toEqual({ ok: true });
    expect((await admin(`${id}/reponse`, { texte: 'Réparé !' })).statut).toBe(200);
    expect((await admin(`${id}/reponse`, { texte: 'Encore' })).statut).toBe(404);
    expect(await avis()).toMatchObject({ lu: true, fait: false, reponse: 'Réparé !' });

    const { lettres } = await m.lettres(jeton);
    expect(lettres).toHaveLength(1);
    expect(lettres[0]).toMatchObject({
      de: 'Papa',
      texte: 'Réparé !',
      lue: false,
      avis: { humeur: 'bug', texte: 'Le nid clignote' },
      cadeau: null,
    });

    expect((await admin(`${id}/fait`)).corps).toEqual({ ok: true });
    expect((await avis()).fait).toBe(true);
    for (const faux of ['999', 'abc', '-1']) {
      expect((await admin(`${faux}/fait`)).statut).toBe(404);
      expect((await admin(`${faux}/reponse`, { texte: 'x' })).statut).toBe(404);
    }
  });

  it('offre un cadeau à un joueur ou à tous, une seule fois par envoi', async () => {
    const m = await monde();
    const jeton = m.zoe.session.accessToken;
    const offrir = (corps: object) =>
      appeler(m.app, 'POST', '/api/admin/cadeaux', { jeton: m.jetonAdmin, corps });
    const pieces = {
      envoi: crypto.randomUUID(),
      joueurId: m.zoe.joueur.id,
      texte: 'Bravo',
      cadeau: { quoi: 'pieces', nombre: 200 },
    };
    // Réponse perdue, puis renvoyé : rien de plus.
    for (let i = 0; i < 2; i += 1) {
      const r = await offrir(pieces);
      expect([r.statut, r.corps]).toEqual([201, { joueurs: 1 }]);
    }
    const objet = { quoi: 'objet', objet: 'tunnel' };
    const tous = { envoi: crypto.randomUUID(), joueurId: null, texte: '', cadeau: objet };
    expect((await offrir(tous)).corps).toEqual({ joueurs: 2 });
    expect((await m.lettres(jeton)).lettres.map((l) => l.cadeau)).toEqual([objet, pieces.cadeau]);
    expect((await m.lettres(m.jetonAdmin)).lettres).toHaveLength(1);

    for (const cadeau of [
      { quoi: 'pieces', nombre: 5000 },
      { quoi: 'objet', objet: 'cabane' },
      { quoi: 'lune' },
    ])
      expect((await offrir({ ...pieces, envoi: crypto.randomUUID(), cadeau })).statut).toBe(400);
    const personne = { ...pieces, envoi: crypto.randomUUID(), joueurId: crypto.randomUUID() };
    expect((await offrir(personne)).statut).toBe(404);
  });

  it('les lettres : 401 sans session, et chacun ne marque lues que les siennes', async () => {
    const m = await monde();
    const jeton = m.zoe.session.accessToken;
    expect((await appeler(m.app, 'GET', '/api/lettres')).statut).toBe(401);
    await appeler(m.app, 'POST', '/api/admin/cadeaux', {
      jeton: m.jetonAdmin,
      corps: {
        envoi: crypto.randomUUID(),
        joueurId: m.zoe.joueur.id,
        texte: '',
        cadeau: { quoi: 'indices', nombre: 2 },
      },
    });
    const { id } = (await m.lettres(jeton)).lettres[0]!;
    const lire = (j: string, n: unknown) =>
      appeler(m.app, 'POST', `/api/lettres/${String(n)}/lue`, { jeton: j });
    expect((await lire(m.jetonAdmin, id)).statut).toBe(404);
    expect((await lire(jeton, 'abc')).statut).toBe(404);
    expect((await m.lettres(jeton)).lettres[0]!.lue).toBe(false);
    expect((await lire(jeton, id)).statut).toBe(200);
    expect((await m.lettres(jeton)).lettres[0]!.lue).toBe(true);

    // Les indices : au premier appareil seulement, et le redemander rend la même chose.
    const prendre = async (j: string, appareil: string) =>
      (await appeler(m.app, 'POST', '/api/lettres/indices', { jeton: j, corps: { appareil } }))
        .corps;
    const [telephone, tablette] = [crypto.randomUUID(), crypto.randomUUID()];
    expect(await prendre(m.jetonAdmin, telephone)).toEqual({ indices: [] });
    expect(await prendre(jeton, telephone)).toEqual({ indices: [[id, 2]] });
    expect(await prendre(jeton, telephone)).toEqual({ indices: [[id, 2]] });
    expect(await prendre(jeton, tablette)).toEqual({ indices: [] });
    expect(await prendre(jeton, 'abc')).toEqual({ erreur: 'interne' });
  });

  it('redonne un code secret temporaire (8 caractères) qui permet d’entrer', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/admin/joueurs/zoé/code-secret', {
      jeton: m.jetonAdmin,
    });
    expect(r.statut).toBe(200);
    const { codeTemporaire } = CodeTemporaireSchema.parse(r.corps);
    expect(codeTemporaire).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    const ancien = await appeler(m.app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Zoe', codeSecret: 'secret1' },
    });
    expect(ancien.statut).toBe(401);
    const entrer = await appeler(m.app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Zoe', codeSecret: codeTemporaire },
    });
    expect(entrer.statut).toBe(200);
    const inconnu = await appeler(m.app, 'POST', '/api/admin/joueurs/Personne/code-secret', {
      jeton: m.jetonAdmin,
    });
    expect(inconnu.statut).toBe(404);
  });

  it('jamais pour un compte admin : 403 pasAdmin, code inchangé', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/admin/joueurs/papa/code-secret', {
      jeton: m.jetonAdmin,
    });
    expect(r.statut).toBe(403);
    expect(r.corps).toEqual({ erreur: 'pasAdmin' });
    const entrer = await appeler(m.app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Papa', codeSecret: 'secret1' },
    });
    expect(entrer.statut).toBe(200);
  });

  it('ferme les anciennes sessions du joueur et oublie ses échecs de connexion', async () => {
    const m = await monde();
    for (let i = 0; i < 10; i += 1) {
      await appeler(m.app, 'POST', '/api/compte/entrer', {
        corps: { pseudo: 'Zoe', codeSecret: `mauvais${i}` },
      });
    }
    m.avancer(2000);
    const r = await appeler(m.app, 'POST', '/api/admin/joueurs/Zoe/code-secret', {
      jeton: m.jetonAdmin,
    });
    expect(r.statut).toBe(200);
    const { codeTemporaire } = CodeTemporaireSchema.parse(r.corps);
    // Ancien jeton d'accès refusé par l'API, ancien jeton de rafraîchissement révoqué.
    const moi = await appeler(m.app, 'GET', '/api/compte/moi', {
      jeton: m.zoe.session.accessToken,
    });
    expect(moi.statut).toBe(401);
    expect(moi.corps).toEqual({ erreur: 'nonConnecte' });
    const rafraichir = await appeler(m.app, 'POST', '/api/compte/rafraichir', {
      corps: { refreshToken: m.zoe.session.refreshToken },
    });
    expect(rafraichir.statut).toBe(401);
    // Les 10 échecs sont oubliés : le code temporaire marche tout de suite.
    m.avancer(2000);
    const entrer = await appeler(m.app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Zoe', codeSecret: codeTemporaire },
    });
    expect(entrer.statut).toBe(200);
    const { session } = EntrerReponseSchema.parse(entrer.corps);
    const moiNeuf = await appeler(m.app, 'GET', '/api/compte/moi', {
      jeton: session.accessToken,
    });
    expect(moiNeuf.statut).toBe(200);
    // L'admin, lui, garde sa session.
    const admin = await appeler(m.app, 'GET', '/api/compte/moi', { jeton: m.jetonAdmin });
    expect(admin.statut).toBe(200);
  });

  it('Auth en panne pendant la remise à zéro : 503 interne', async () => {
    const m = await monde();
    const jeton = m.jetonAdmin;
    // La vérification du jeton admin passe, la fermeture des sessions tombe en panne.
    m.auth.fermerSessions = async () => {
      throw new AuthIndisponible('fermer sessions', 503);
    };
    const r = await appeler(m.app, 'POST', '/api/admin/joueurs/Zoe/code-secret', { jeton });
    expect(r.statut).toBe(503);
    expect(r.corps).toEqual({ erreur: 'interne' });
  });
});
