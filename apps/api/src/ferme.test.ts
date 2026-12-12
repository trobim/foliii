import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  ConflitSchema,
  CreerCompteReponseSchema,
  EnregistrerFermeReponseSchema,
  FermeServeurSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

/** Deux joueurs, chacun avec sa ferme. */
async function deuxJoueurs() {
  const m = mondeDeTest();
  await m.depot.ajouterInvitation('AAAA-BBBB-CCCC');
  await m.depot.ajouterInvitation('DDDD-EEEE-FFFF');
  const creer = async (pseudo: string, invitation: string, pieces: number) =>
    CreerCompteReponseSchema.parse(
      (
        await appeler(m.app, 'POST', '/api/compte/creer', {
          corps: {
            pseudo,
            codeSecret: 'secret1',
            invitation,
            ferme: { ...creerFerme(m.horloge()), pieces },
          },
        })
      ).corps,
    );
  const zoe = await creer('Zoe', 'AAAA-BBBB-CCCC', 10);
  const tom = await creer('Tom', 'DDDD-EEEE-FFFF', 99);
  return { ...m, zoe, tom };
}

describe('GET /api/ferme', () => {
  it('rend la ferme du joueur connecté et sa révision', async () => {
    const m = await deuxJoueurs();
    const r = await appeler(m.app, 'GET', '/api/ferme', { jeton: m.zoe.session.accessToken });
    expect(r.statut).toBe(200);
    const corps = FermeServeurSchema.parse(r.corps);
    expect(corps.revision).toBe(1);
    expect(corps.ferme?.pieces).toBe(10);
  });

  it('ne rend jamais la ferme d’un autre joueur', async () => {
    const m = await deuxJoueurs();
    const r = await appeler(m.app, 'GET', '/api/ferme?joueur=' + m.tom.joueur.id, {
      jeton: m.zoe.session.accessToken,
    });
    expect(FermeServeurSchema.parse(r.corps).ferme?.pieces).toBe(10);
  });

  it('sans ferme enregistrée : null, révision 0', async () => {
    const m = await deuxJoueurs();
    m.depot.fermes.delete(m.zoe.joueur.id);
    const r = await appeler(m.app, 'GET', '/api/ferme', { jeton: m.zoe.session.accessToken });
    expect(r.corps).toEqual({ ferme: null, revision: 0 });
  });

  it('non connecté : 401', async () => {
    const m = await deuxJoueurs();
    const r = await appeler(m.app, 'GET', '/api/ferme');
    expect(r.statut).toBe(401);
    expect(r.corps).toEqual({ erreur: 'nonConnecte' });
  });
});

describe('PUT /api/ferme', () => {
  it('enregistre et augmente la révision', async () => {
    const m = await deuxJoueurs();
    const ferme = { ...m.zoe.ferme, pieces: 50 };
    const r = await appeler(m.app, 'PUT', '/api/ferme', {
      jeton: m.zoe.session.accessToken,
      corps: { ferme, revision: 1 },
    });
    expect(r.statut).toBe(200);
    expect(EnregistrerFermeReponseSchema.parse(r.corps).revision).toBe(2);
    expect(m.depot.fermes.get(m.zoe.joueur.id)?.donnees).toMatchObject({ pieces: 50 });
    // La ferme de Tom n'a pas bougé.
    expect(m.depot.fermes.get(m.tom.joueur.id)).toMatchObject({ revision: 1 });
  });

  it('révision périmée : 409 avec la ferme et la révision du serveur', async () => {
    const m = await deuxJoueurs();
    const jeton = m.zoe.session.accessToken;
    await appeler(m.app, 'PUT', '/api/ferme', {
      jeton,
      corps: { ferme: { ...m.zoe.ferme, pieces: 70 }, revision: 1 },
    });
    const r = await appeler(m.app, 'PUT', '/api/ferme', {
      jeton,
      corps: { ferme: { ...m.zoe.ferme, pieces: 5 }, revision: 1 },
    });
    expect(r.statut).toBe(409);
    const conflit = ConflitSchema.parse(r.corps);
    expect(conflit.revision).toBe(2);
    expect(conflit.ferme.pieces).toBe(70);
    expect(m.depot.fermes.get(m.zoe.joueur.id)?.donnees).toMatchObject({ pieces: 70 });
  });

  it('ferme invalide, sans Chocolat ou trop grosse : 400 fermeInvalide', async () => {
    const m = await deuxJoueurs();
    const sansChocolat = {
      ...m.zoe.ferme,
      cochons: m.zoe.ferme.cochons.filter((c) => c.id !== 'chocolat'),
    };
    const grosse = structuredClone(m.zoe.ferme);
    grosse.cochons[0]!.nom = 'x'.repeat(257 * 1024);
    for (const ferme of [{ version: 5 }, sansChocolat, grosse]) {
      const r = await appeler(m.app, 'PUT', '/api/ferme', {
        jeton: m.zoe.session.accessToken,
        corps: { ferme, revision: 1 },
      });
      expect(r.statut).toBe(400);
      expect(r.corps).toEqual({ erreur: 'fermeInvalide' });
    }
    expect(m.depot.fermes.get(m.zoe.joueur.id)?.revision).toBe(1);
  });

  it('un type de cochon d’Inde inventé n’est pas gardé (migrerFerme le remplace)', async () => {
    const m = await deuxJoueurs();
    const triche = structuredClone(m.zoe.ferme);
    triche.cochons[0]!.type = 'licorne-doree';
    const r = await appeler(m.app, 'PUT', '/api/ferme', {
      jeton: m.zoe.session.accessToken,
      corps: { ferme: triche, revision: 1 },
    });
    expect(r.statut).toBe(200);
    const gardee = m.depot.fermes.get(m.zoe.joueur.id)?.donnees as typeof triche;
    expect(gardee.cochons[0]!.type).not.toBe('licorne-doree');
  });

  it('corps de plus de 300 Ko : 413', async () => {
    const m = await deuxJoueurs();
    const r = await appeler(m.app, 'PUT', '/api/ferme', {
      jeton: m.zoe.session.accessToken,
      brut: JSON.stringify({ ferme: m.zoe.ferme, revision: 1, bourre: 'x'.repeat(301 * 1024) }),
    });
    expect(r.statut).toBe(413);
  });

  it('non connecté : 401', async () => {
    const m = await deuxJoueurs();
    const r = await appeler(m.app, 'PUT', '/api/ferme', {
      corps: { ferme: m.zoe.ferme, revision: 1 },
    });
    expect(r.statut).toBe(401);
  });
});
