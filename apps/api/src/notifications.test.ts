import { describe, expect, it } from 'vitest';
import { JEUX, type GenreNotification } from '@foliii/content';
import { creerFerme } from '@foliii/game-core';
import {
  CleNotificationsSchema,
  CreerCompteReponseSchema,
  InvitationCreeeSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';
import { nouvellesCles } from './pousse.ts';

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;
const CLES = { p256dh: nouvellesCles().publique, auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
const adresse = (nom: string) => `https://web.push.apple.com/${nom}`;

/** Le monde de test commence à 16 h à Zurich. Zoé est admin ; Tom et Lina sont amis. */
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
  await m.depot.lierAmis(tom.id, lina.id, 50);
  const inscrire = (
    qui: { jeton: string },
    nom: string,
    choix: GenreNotification[],
    plus: Record<string, unknown> = {},
  ) =>
    appeler(m.app, 'PUT', '/api/notifications/appareil', {
      jeton: qui.jeton,
      corps: {
        abonnement: { endpoint: adresse(nom), keys: CLES },
        choix,
        langue: 'fr',
        fuseau: 'Europe/Zurich',
        ...plus,
      },
    });
  const dessiner = (de: { jeton: string }, pour: { id: string }) =>
    appeler(m.app, 'POST', `/api/amis/${pour.id}/emoji`, {
      jeton: de.jeton,
      corps: { emoji: 'coeur' },
    });
  /** Dix minutes plus tard, Vercel appelle la tournée. */
  const tourner = async () => {
    m.avancer(10 * 60_000);
    return appeler(m.app, 'GET', '/api/notifications/tournee');
  };
  const titres = () => m.poussees.map((p) => p.titre);
  return { ...m, zoe, tom, lina, inscrire, dessiner, tourner, titres };
}

describe('les appareils', () => {
  it('sans session : 401, et la clé publique ne change pas', async () => {
    const m = await monde();
    for (const [methode, fin] of [
      ['GET', 'cle'],
      ['PUT', 'appareil'],
      ['POST', 'oublier'],
    ] as const)
      expect((await appeler(m.app, methode, `/api/notifications/${fin}`)).statut).toBe(401);
    const lire = async (jeton: string) =>
      CleNotificationsSchema.parse(
        (await appeler(m.app, 'GET', '/api/notifications/cle', { jeton })).corps,
      ).cle;
    expect(await lire(m.tom.jeton)).toBe(await lire(m.lina.jeton));
  });

  it('refuse une adresse, une langue ou un fuseau inconnus', async () => {
    const m = await monde();
    expect((await m.inscrire(m.tom, 'a', ['amis'], { fuseau: 'Lune/Mer' })).statut).toBe(400);
    expect((await m.inscrire(m.tom, 'a', ['amis'], { langue: 'es' })).statut).toBe(400);
    const abonnement = { endpoint: 'https://exemple.ch/a', keys: CLES };
    expect((await m.inscrire(m.tom, 'a', ['amis'], { abonnement })).statut).toBe(400);
    expect(m.depot.appareils).toEqual([]);
  });

  it('un appareil passé à un autre joueur ne dit plus rien au premier', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'tablette', ['amis']);
    await m.inscrire(m.zoe, 'tablette', ['amis']);
    await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toEqual([]);
    // Lina ne peut pas éteindre celui de Zoé.
    const oublier = (jeton: string) =>
      appeler(m.app, 'POST', '/api/notifications/oublier', {
        jeton,
        corps: { endpoint: adresse('tablette') },
      });
    await oublier(m.lina.jeton);
    expect(m.depot.appareils).toHaveLength(1);
    await oublier(m.zoe.jeton);
    expect(m.depot.appareils).toHaveLength(0);
  });

  it('un appareil désinstallé est oublié', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'vieux', ['amis']);
    m.service.reponse = 'perdu';
    expect((await m.dessiner(m.tom, m.lina)).statut).toBe(200);
    expect(m.depot.appareils).toEqual([]);
  });
});

describe('ce qui part', () => {
  it('un dessin prévient l’ami, dans la langue de chaque appareil', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'fr', ['amis']);
    await m.inscrire(m.lina, 'en', ['amis'], { langue: 'en' });
    await m.inscrire(m.lina, 'rien', ['messages']);
    await m.inscrire(m.zoe, 'zoe', ['amis']);
    await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toEqual([
      {
        endpoint: adresse('fr'),
        titre: 'Tom t’a envoyé un dessin',
        texte: 'Il t’attend dans ta boîte aux lettres.',
        adresse: 'https://foliii.test/farm/#courrier',
      },
      expect.objectContaining({ endpoint: adresse('en'), titre: 'Tom sent you a drawing' }),
    ]);
  });

  it('demande d’ami, puis réponse', async () => {
    const m = await monde();
    await m.inscrire(m.zoe, 'zoe', ['amis']);
    await m.inscrire(m.tom, 'tom', ['amis']);
    await appeler(m.app, 'POST', '/api/amis/demandes', {
      jeton: m.tom.jeton,
      corps: { pseudo: 'Zoe' },
    });
    await appeler(m.app, 'POST', `/api/amis/demandes/${m.tom.id}/accepter`, { jeton: m.zoe.jeton });
    expect(m.titres()).toEqual(['Demande d’ami de Tom', 'Zoe a dit oui !']);
  });

  it('un cadeau de l’admin prévient tout le monde, sans dire son mot', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['messages']);
    await m.inscrire(m.lina, 'lina', ['messages']);
    await appeler(m.app, 'POST', '/api/admin/cadeaux', {
      jeton: m.zoe.jeton,
      corps: {
        envoi: crypto.randomUUID(),
        joueurId: null,
        texte: 'Mot secret',
        cadeau: { quoi: 'pieces', nombre: 100 },
      },
    });
    expect(m.titres()).toEqual(['Un cadeau de Zoe', 'Un cadeau de Zoe']);
    expect(JSON.stringify(m.poussees)).not.toContain('secret');
  });

  it('une réponse à un avis prévient son auteur', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['messages']);
    await appeler(m.app, 'POST', '/api/avis', {
      jeton: m.tom.jeton,
      corps: { humeur: 'bug', texte: 'Le nid clignote' },
    });
    const { id } = m.depot.avis[0]!;
    await appeler(m.app, 'POST', `/api/admin/avis/${id}/reponse`, {
      jeton: m.zoe.jeton,
      corps: { texte: 'Réparé' },
    });
    expect(m.poussees).toEqual([
      expect.objectContaining({
        titre: 'Zoe t’a répondu',
        adresse: 'https://foliii.test/#messages',
      }),
    ]);
  });

  it('un compte en pause ne reçoit rien, et une panne ne gêne pas le geste', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'lina', ['amis']);
    await m.depot.reglerPause(m.lina.id, true);
    await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toEqual([]);
    m.depot.deposerNotification = () => Promise.reject(new Error('panne'));
    expect((await m.dessiner(m.tom, m.lina)).statut).toBe(200);
  });
});

describe('un appareil à problème', () => {
  it('pause ou code redonné : ses appareils se taisent, même pour ce qui attendait', async () => {
    const m = await monde();
    const moi = { jeton: m.zoe.jeton };
    await m.inscrire(m.tom, 'tom', ['amis']);
    m.avancer(8 * HEURE);
    await m.dessiner(m.lina, m.tom);
    expect(m.depot.attente).toHaveLength(1);
    await appeler(m.app, 'PUT', `/api/admin/joueurs/${m.tom.id}/pause`, {
      ...moi,
      corps: { pause: true },
    });
    expect([m.depot.appareils, m.depot.attente]).toEqual([[], []]);

    await m.inscrire(m.lina, 'lina', ['amis']);
    await appeler(m.app, 'POST', '/api/admin/joueurs/Lina/code-secret', moi);
    expect(m.depot.appareils).toEqual([]);
  });

  it('un envoi qui échoue n’empêche pas les autres', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['messages']);
    await m.inscrire(m.lina, 'lina', ['messages']);
    const pousser = m.deps.pousser;
    m.deps.pousser = (a, ...reste) =>
      a.endpoint.endsWith('tom') ? Promise.reject(new Error('panne')) : pousser(a, ...reste);
    const r = await appeler(m.app, 'POST', '/api/admin/cadeaux', {
      jeton: m.zoe.jeton,
      corps: {
        envoi: crypto.randomUUID(),
        joueurId: null,
        texte: '',
        cadeau: { quoi: 'pieces', nombre: 100 },
      },
    });
    expect(r.statut).toBe(201);
    expect(m.poussees).toHaveLength(1);
  });
});

describe('les limites', () => {
  it('trois par jour, puis de nouveau le lendemain', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'lina', ['amis']);
    for (let i = 0; i < 5; i++) await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toHaveLength(3);
    m.avancer(JOUR);
    await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toHaveLength(4);
  });

  it('la nuit, tout attend le matin, et une seule fois par ami', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'lina', ['amis']);
    m.avancer(5 * HEURE); // 21 h
    await m.dessiner(m.tom, m.lina);
    await m.dessiner(m.tom, m.lina);
    await m.tourner();
    expect(m.poussees).toEqual([]);
    m.avancer(10.5 * HEURE); // 7 h 40
    await m.tourner();
    expect(m.poussees).toEqual([]);
    m.avancer(0.5 * HEURE); // 8 h 20
    await m.tourner();
    await m.tourner();
    expect(m.titres()).toEqual(['Tom t’a envoyé un dessin']);
  });

  it('sur un aperçu, tout part tout de suite', async () => {
    const m = await monde();
    m.deps.apercu = true;
    await m.inscrire(m.lina, 'lina', ['amis']);
    m.avancer(5 * HEURE); // 21 h
    for (let i = 0; i < 5; i++) await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toHaveLength(5);
  });

  it('la nuit est celle de l’appareil', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'tokyo', ['amis'], { fuseau: 'Asia/Tokyo' });
    await m.dessiner(m.tom, m.lina);
    expect(m.poussees).toEqual([]);
  });

  it('la tournée ne passe pas deux fois de suite', async () => {
    const m = await monde();
    await m.tourner();
    const quand = m.depot.tourneeLe;
    m.avancer(60_000);
    await appeler(m.app, 'GET', '/api/notifications/tournee');
    expect(m.depot.tourneeLe).toBe(quand);
  });
});

describe('la tournée', () => {
  it('annonce une nouveauté à tous, une fois, et attend qu’un jeu fermé s’ouvre', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['nouveau']);
    m.depot.annonces = new Map(JEUX.map((j) => [j.id, j.nouveau ?? '']));
    m.depot.annonces.set('guard', 'avant');
    m.depot.annonces.delete('steam');
    await m.depot.reglerAccesJeu('steam', 'testeurs');
    await m.tourner();
    await m.tourner();
    expect(m.poussees).toEqual([
      expect.objectContaining({
        titre: 'Du nouveau dans Popcorn Guard',
        adresse: 'https://foliii.test/guard/',
      }),
    ]);
    await m.depot.reglerAccesJeu('steam', 'tous');
    await m.tourner();
    expect(m.titres()).toHaveLength(2);
    expect(m.titres()[1]).toContain('Popcorn Steam');
  });

  it('dit qu’un ami vient de passer devant, une fois', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'lina', ['records']);
    await m.depot.enregistrerMachine(m.lina.id, 4, '2026-12-07');
    await m.depot.enregistrerMachine(m.tom.id, 3, '2026-12-07');
    await m.tourner();
    expect(m.poussees).toEqual([]);
    await m.depot.enregistrerMachine(m.tom.id, 5, '2026-12-07');
    await m.tourner();
    await m.depot.enregistrerMachine(m.tom.id, 6, '2026-12-07');
    await m.tourner();
    expect(m.poussees).toEqual([
      expect.objectContaining({
        titre: 'Tom a battu ton record',
        texte: 'Popcorn Machine, niveau 5.',
      }),
    ]);
  });

  it('« Records » éteint puis rallumé : rien de vieux', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['records']);
    await m.tourner();
    expect(m.depot.recordsVus.size).toBe(1);
    await m.inscrire(m.tom, 'tom', []);
    await m.tourner();
    expect(m.depot.recordsVus.size).toBe(0);
  });

  it('ne dit rien d’un nouvel ami déjà devant', async () => {
    const m = await monde();
    await m.inscrire(m.lina, 'lina', ['records']);
    await m.depot.enregistrerMachine(m.lina.id, 4, '2026-12-07');
    await m.depot.enregistrerMachine(m.zoe.id, 9, '2026-12-07');
    await m.tourner();
    await m.depot.lierAmis(m.lina.id, m.zoe.id, 50);
    await m.tourner();
    expect(m.poussees).toEqual([]);
  });

  it('rappelle le cadeau du jour après 17 h, sauf s’il est déjà ouvert', async () => {
    const m = await monde();
    await m.inscrire(m.tom, 'tom', ['cadeau']);
    await m.inscrire(m.lina, 'lina', ['cadeau']);
    await appeler(m.app, 'POST', '/api/cadeau-jour/ouvrir', { jeton: m.lina.jeton });
    await m.tourner(); // 16 h 10
    expect(m.poussees).toEqual([]);
    m.avancer(HEURE);
    await m.tourner();
    await m.tourner();
    expect(m.poussees).toEqual([
      expect.objectContaining({ endpoint: adresse('tom'), titre: 'Ton cadeau du jour t’attend' }),
    ]);
  });
});

describe('une invitation qui sert', () => {
  it('prévient l’admin qui l’a créée, avec son nom', async () => {
    const m = await monde();
    await m.inscrire(m.zoe, 'zoe', ['amis']);
    const inviter = async (nom: string, pseudo: string) => {
      const r = await appeler(m.app, 'POST', '/api/admin/invitations', {
        jeton: m.zoe.jeton,
        corps: { nom },
      });
      const { code } = InvitationCreeeSchema.parse(r.corps);
      const corps = { pseudo, codeSecret: 'secret1', invitation: code };
      expect((await appeler(m.app, 'POST', '/api/compte/creer', { corps })).statut).toBe(201);
    };
    await inviter('Cousins', 'Max');
    await inviter('', 'Lou');
    expect(m.poussees.map((p) => [p.titre, p.texte])).toEqual([
      ['Max a rejoint Foliii !', 'Avec ton invitation « Cousins ».'],
      ['Lou a rejoint Foliii !', 'Avec ton invitation.'],
    ]);
    // Une panne ici n'empêche jamais un compte de se créer.
    m.depot.auteurInvitation = () => Promise.reject(new Error('panne'));
    await inviter('', 'Eva');
    expect(m.poussees).toHaveLength(2);
  });
});
