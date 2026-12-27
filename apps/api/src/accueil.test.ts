import { describe, expect, it } from 'vitest';
import { AMIS } from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import {
  AccueilSchema,
  AmisDuJoueurSchema,
  AnnonceAdminSchema,
  CreerCompteReponseSchema,
  FermeServeurSchema,
  ListeJoueursSchema,
  SauvegardesSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const JOUR_MS = 24 * 60 * 60 * 1000;

/** Zoé est admin, Tom et Lina non. */
async function monde() {
  const m = mondeDeTest();
  const creer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    const { session, joueur } = CreerCompteReponseSchema.parse(r.corps);
    return { jeton: session.accessToken, id: joueur.id };
  };
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF');
  const lina = await creer('Lina', 'GGGG-HHHH-JJJJ');
  m.depot.joueurs.get(zoe.id)!.admin = true;
  const admin = (methode: string, chemin: string, corps?: unknown) =>
    appeler(m.app, methode, `/api/admin${chemin}`, { jeton: zoe.jeton, corps });
  const accueil = async (jeton: string) =>
    AccueilSchema.parse((await appeler(m.app, 'GET', '/api/accueil', { jeton })).corps);
  return { ...m, zoe, tom, lina, admin, accueil };
}

describe('la page des jeux réglée par l’admin', () => {
  it('chaque route est réservée à l’admin', async () => {
    const m = await monde();
    const routes = [
      ['GET', '/annonce'],
      ['POST', '/annonce'],
      ['DELETE', '/annonce'],
      ['GET', '/jeux'],
      ['PUT', '/jeux/pop'],
      ['PUT', `/joueurs/${m.tom.id}/testeur`],
      ['GET', `/joueurs/${m.tom.id}/amis`],
      ['PUT', `/joueurs/${m.tom.id}/amis/${m.lina.id}`],
      ['DELETE', `/joueurs/${m.tom.id}/amis/${m.lina.id}`],
      ['PUT', `/joueurs/${m.tom.id}/pause`],
      ['DELETE', `/joueurs/${m.lina.id}`],
      ['GET', `/joueurs/${m.lina.id}/sauvegardes`],
      ['POST', `/joueurs/${m.lina.id}/sauvegardes/1`],
    ] as const;
    for (const [methode, chemin] of routes) {
      const r = await appeler(m.app, methode, `/api/admin${chemin}`, {
        jeton: m.tom.jeton,
        corps: methode === 'GET' ? undefined : {},
      });
      expect([chemin, r.statut]).toEqual([chemin, 403]);
    }
    expect((await appeler(m.app, 'GET', '/api/accueil')).statut).toBe(401);
  });

  it('une nouvelle s’affiche à tous jusqu’à sa fin, et la suivante la remplace', async () => {
    const m = await monde();
    expect((await m.accueil(m.tom.jeton)).annonce).toBeNull();
    expect((await m.admin('POST', '/annonce', { texte: '  ', jours: 3 })).statut).toBe(400);
    expect((await m.admin('POST', '/annonce', { texte: 'Salut', jours: 365 })).statut).toBe(400);
    await m.admin('POST', '/annonce', { texte: 'Première', jours: 1 });
    await m.admin('POST', '/annonce', { texte: 'Deuxième', jours: 3 });
    const { annonce } = await m.accueil(m.tom.jeton);
    expect(annonce?.texte).toBe('Deuxième');
    m.avancer(3 * JOUR_MS);
    expect(await m.depot.lireAnnonce(new Date(m.horloge()))).toBeNull();
  });

  it('une nouvelle se retire', async () => {
    const m = await monde();
    await m.admin('POST', '/annonce', { texte: 'Oups', jours: 7 });
    await m.admin('DELETE', '/annonce');
    expect((await m.accueil(m.tom.jeton)).annonce).toBeNull();
    const lue = AnnonceAdminSchema.parse((await m.admin('GET', '/annonce')).corps);
    expect(lue.annonce).toBeNull();
  });

  it('un jeu « Testeurs » s’ouvre à l’admin et aux testeurs ; fermé, à personne', async () => {
    const m = await monde();
    await m.admin('PUT', '/jeux/machine', { acces: 'testeurs' });
    await m.admin('PUT', '/jeux/pop', { acces: 'ferme' });
    expect((await m.accueil(m.tom.jeton)).fermes).toEqual({ machine: 'bientot', pop: 'travaux' });
    expect((await m.accueil(m.zoe.jeton)).fermes).toEqual({ pop: 'travaux' });
    await m.admin('PUT', `/joueurs/${m.tom.id}/testeur`, { testeur: true });
    expect((await m.accueil(m.tom.jeton)).fermes).toEqual({ pop: 'travaux' });
    const { joueurs } = ListeJoueursSchema.parse((await m.admin('GET', '/joueurs')).corps);
    expect(joueurs.filter((j) => j.testeur).map((j) => j.pseudo)).toEqual(['Tom']);
    await m.admin('PUT', '/jeux/pop', { acces: 'tous' });
    expect((await m.accueil(m.lina.jeton)).fermes).toEqual({ machine: 'bientot' });
    expect((await m.admin('PUT', '/jeux/echecs', { acces: 'ferme' })).statut).toBe(404);
    expect((await m.admin('PUT', '/jeux/pop', { acces: 'peut-être' })).statut).toBe(400);
  });

  it('relie deux joueurs sans demande, puis les sépare', async () => {
    const m = await monde();
    const AVATAR = expect.stringMatching(/^feutrine-/);
    const chemin = `/joueurs/${m.tom.id}/amis`;
    const amis = async () => AmisDuJoueurSchema.parse((await m.admin('GET', chemin)).corps).amis;
    // Une demande attendait : relier l'accepte.
    const jeton = m.lina.jeton;
    await appeler(m.app, 'POST', '/api/amis/demandes', { jeton, corps: { pseudo: 'Tom' } });
    expect(await amis()).toEqual([
      { id: m.lina.id, pseudo: 'Lina', avatar: AVATAR, accepte: false },
    ]);
    expect((await m.admin('PUT', `${chemin}/${m.lina.id}`)).statut).toBe(200);
    expect((await m.admin('PUT', `${chemin}/${m.lina.id}`)).statut).toBe(200);
    expect(await amis()).toEqual([
      { id: m.lina.id, pseudo: 'Lina', avatar: AVATAR, accepte: true },
    ]);
    expect((await m.admin('DELETE', `${chemin}/${m.lina.id}`)).statut).toBe(200);
    expect(await amis()).toEqual([]);
    const encore = await m.admin('DELETE', `${chemin}/${m.lina.id}`);
    expect([encore.statut, encore.corps]).toEqual([404, { erreur: 'pasAmis' }]);
    expect((await m.admin('PUT', `${chemin}/${m.tom.id}`)).statut).toBe(404);
    expect((await m.admin('PUT', `${chemin}/${crypto.randomUUID()}`)).statut).toBe(404);
    // Lina a déjà tous les amis permis.
    for (let i = 0; i < AMIS.maxAmis; i += 1) {
      const id = crypto.randomUUID();
      m.depot.joueurs.set(id, { ...m.depot.joueurs.get(m.tom.id)!, id });
      await m.admin('PUT', `/joueurs/${m.lina.id}/amis/${id}`);
    }
    const plein = await m.admin('PUT', `${chemin}/${m.lina.id}`);
    expect([plein.statut, plein.corps]).toEqual([400, { erreur: 'tropDAmis' }]);
  });
});

describe('un compte : pause, effacement, retour en arrière', () => {
  it('en pause, tout est refusé sans fermer la session ; puis tout reprend', async () => {
    const m = await monde();
    const ferme = () => appeler(m.app, 'GET', '/api/ferme', { jeton: m.tom.jeton });
    expect((await m.admin('PUT', `/joueurs/${m.tom.id}/pause`, { pause: true })).statut).toBe(200);
    const r = await ferme();
    expect([r.statut, r.corps]).toEqual([403, { erreur: 'enPause' }]);
    await m.admin('PUT', `/joueurs/${m.tom.id}/pause`, { pause: false });
    expect((await ferme()).statut).toBe(200);
    // Jamais un compte admin : il ne pourrait plus se rouvrir.
    const soi = await m.admin('PUT', `/joueurs/${m.zoe.id}/pause`, { pause: true });
    expect(soi.statut).toBe(403);
  });

  it('efface un compte seulement avec son pseudo, jamais un admin', async () => {
    const m = await monde();
    const effacer = (id: string, pseudo: string) => m.admin('DELETE', `/joueurs/${id}`, { pseudo });
    expect((await effacer(m.tom.id, 'Lina')).statut).toBe(400);
    expect((await effacer(m.zoe.id, 'Zoe')).statut).toBe(403);
    expect(m.depot.joueurs.size).toBe(3);
    expect((await effacer(m.tom.id, ' tom ')).statut).toBe(200);
    expect(m.depot.joueurs.has(m.tom.id)).toBe(false);
    expect(m.depot.joueurs.size).toBe(2);
    expect((await appeler(m.app, 'GET', '/api/ferme', { jeton: m.tom.jeton })).statut).toBe(401);
    expect((await effacer(m.tom.id, 'Tom')).statut).toBe(404);
  });

  it('la ferme revient à un autre jour, celle d’aujourd’hui reste gardée', async () => {
    const m = await monde();
    const chemin = `/joueurs/${m.tom.id}/sauvegardes`;
    const lire = async () => SauvegardesSchema.parse((await m.admin('GET', chemin)).corps);
    const actuelle = m.depot.fermes.get(m.tom.id)!;
    const donnees = actuelle.donnees as { xp: number };
    m.depot.garderSauvegarde(m.tom.id, 'farm', { ...donnees, xp: 500 });
    m.depot.garderSauvegarde(m.tom.id, 'farm', { abimee: true });
    const { ferme } = await lire();
    expect(ferme.jours).toHaveLength(1);
    expect(ferme.jours[0]!.niveau).toBeGreaterThan(ferme.niveau!);
    const copie = ferme.jours[0]!.id;
    // La copie d'un autre joueur ne se prend pas.
    expect((await m.admin('POST', `/joueurs/${m.lina.id}/sauvegardes/${copie}`)).statut).toBe(404);
    m.avancer(1000);
    expect((await m.admin('POST', `${chemin}/${copie}`)).statut).toBe(200);
    const jeton = m.tom.jeton;
    const lue = FermeServeurSchema.parse(
      (await appeler(m.app, 'GET', '/api/ferme', { jeton })).corps,
    );
    // Une nouvelle révision : l'appareil de Tom l'adoptera.
    expect([lue.ferme?.xp, lue.revision]).toEqual([500, 2]);
    expect((await lire()).ferme.jours.map((j) => j.niveau)).toContain(ferme.niveau);
  });

  it('rend une partie de Popcorn Metal effacée, s’il reste une place', async () => {
    const m = await monde();
    const jeton = m.tom.jeton;
    const partie = (id = crypto.randomUUID()) => ({
      id,
      heros: 'popcorn',
      joue: 60,
      niveaux: { potager: { medailles: [], score: 10 } },
      enCours: null,
    });
    const ranger = (place: number, p: object) =>
      appeler(m.app, 'PUT', `/api/metal/parties/${place}`, {
        jeton,
        corps: { partie: p, revision: 0 },
      });
    const perdue = partie();
    const { revision } = (await ranger(1, perdue)).corps as { revision: number };
    await appeler(m.app, 'DELETE', `/api/metal/parties/1?revision=${revision}`, { jeton });
    const chemin = `/joueurs/${m.tom.id}/sauvegardes`;
    const { metal } = SauvegardesSchema.parse((await m.admin('GET', chemin)).corps);
    expect(metal.map((p) => p.finis)).toEqual([1]);
    for (const place of [1, 2, 3]) expect((await ranger(place, partie())).statut).toBe(200);
    const plein = await m.admin('POST', `${chemin}/${metal[0]!.id}`);
    expect([plein.statut, plein.corps]).toEqual([400, { erreur: 'placesPrises' }]);
    m.depot.partiesMetal.delete(`${m.tom.id}|2`);
    expect((await m.admin('POST', `${chemin}/${metal[0]!.id}`)).statut).toBe(200);
    const ids = (await m.depot.lirePartiesMetal(m.tom.id)).map(
      (p) => (p.donnees as { id: string }).id,
    );
    expect(ids).toContain(perdue.id);
    expect((await m.admin('POST', `${chemin}/${metal[0]!.id}`)).statut).toBe(404);
  });
});
