import { describe, expect, it } from 'vitest';
import { AMIS } from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import {
  AccueilSchema,
  AmisDuJoueurSchema,
  AnnonceAdminSchema,
  CreerCompteReponseSchema,
  ListeJoueursSchema,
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
    const chemin = `/joueurs/${m.tom.id}/amis`;
    const amis = async () => AmisDuJoueurSchema.parse((await m.admin('GET', chemin)).corps).amis;
    // Une demande attendait : relier l'accepte.
    const jeton = m.lina.jeton;
    await appeler(m.app, 'POST', '/api/amis/demandes', { jeton, corps: { pseudo: 'Tom' } });
    expect(await amis()).toEqual([{ id: m.lina.id, pseudo: 'Lina', accepte: false }]);
    expect((await m.admin('PUT', `${chemin}/${m.lina.id}`)).statut).toBe(200);
    expect((await m.admin('PUT', `${chemin}/${m.lina.id}`)).statut).toBe(200);
    expect(await amis()).toEqual([{ id: m.lina.id, pseudo: 'Lina', accepte: true }]);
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
