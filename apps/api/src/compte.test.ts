import { describe, expect, it } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  CreerCompteReponseSchema,
  EntrerReponseSchema,
  ErreurSchema,
  MoiSchema,
  RafraichirReponseSchema,
} from '@foliii/protocol';
import { appeler, mondeDeTest } from './faux.ts';

const INVITATION = 'ABCD-EFGH-JKMN';

async function monde() {
  const m = mondeDeTest();
  await m.depot.ajouterInvitation(INVITATION);
  return m;
}

const creer = (m: Awaited<ReturnType<typeof monde>>, corps: Record<string, unknown>) =>
  appeler(m.app, 'POST', '/api/compte/creer', {
    corps: { pseudo: 'Zoé', codeSecret: 'carotte', invitation: INVITATION, ...corps },
  });

/** Une ferme v4 (avant J3) comme en gardent les appareils pas encore mis à jour. */
function fermeV4(t: number) {
  const v4: Record<string, unknown> = { ...creerFerme(t), version: 4 };
  for (const cle of ['pieces', 'xp', 'achats', 'villageois', 'envie', 'quete', 'marche']) {
    delete v4[cle];
  }
  return v4;
}

describe('POST /api/compte/creer', () => {
  it('sans ferme : ferme neuve, révision 1, session et joueur', async () => {
    const m = await monde();
    const r = await creer(m, {});
    expect(r.statut).toBe(201);
    const corps = CreerCompteReponseSchema.parse(r.corps);
    expect(corps.joueur).toMatchObject({ pseudo: 'Zoé', admin: false });
    expect(corps.revision).toBe(1);
    expect(corps.ferme.cochons.map((c) => c.id)).toEqual(['popcorn', 'chocolat']);
    // Le compte Auth a un e-mail technique, jamais le pseudo.
    const u = m.auth.utilisateurs.get(corps.joueur.id)!;
    expect(u.email).toBe(`j-${corps.joueur.id}@joueurs.foliii.invalid`);
    expect(u.email).not.toContain('zo');
    // L'invitation est consommée.
    expect(m.depot.invitations[0]).toMatchObject({ utilisePar: corps.joueur.id });
    expect(m.depot.fermes.get(corps.joueur.id)?.revision).toBe(1);
  });

  it('avec la ferme de l’appareil : elle devient celle du compte', async () => {
    const m = await monde();
    const ferme = { ...creerFerme(m.horloge() - 3600_000), pieces: 42 };
    const r = await creer(m, { ferme });
    expect(r.statut).toBe(201);
    expect(CreerCompteReponseSchema.parse(r.corps).ferme.pieces).toBe(42);
  });

  it('une ferme v4 est migrée en v6', async () => {
    const m = await monde();
    const r = await creer(m, { ferme: fermeV4(m.horloge() - 3600_000) });
    expect(r.statut).toBe(201);
    const corps = CreerCompteReponseSchema.parse(r.corps);
    expect(corps.ferme.version).toBe(6);
    expect(m.depot.fermes.get(corps.joueur.id)?.version).toBe(6);
  });

  it('ferme invalide ou sans Popcorn : fermeInvalide, invitation intacte', async () => {
    const m = await monde();
    const sansHeros = creerFerme(m.horloge());
    sansHeros.cochons = sansHeros.cochons.filter((c) => c.id !== 'popcorn');
    for (const ferme of [{ version: 99 }, { ...creerFerme(m.horloge()), pieces: -5 }, sansHeros]) {
      const r = await creer(m, { ferme });
      expect(r.statut).toBe(400);
      expect(ErreurSchema.parse(r.corps).erreur).toBe('fermeInvalide');
    }
    expect(m.depot.invitations[0]!.reserveLe).toBeNull();
    expect(m.auth.utilisateurs.size).toBe(0);
  });

  it('ferme trop grosse : fermeInvalide', async () => {
    const m = await monde();
    const ferme = creerFerme(m.horloge());
    ferme.cochons[0]!.nom = 'x'.repeat(260 * 1024);
    const r = await creer(m, { ferme });
    expect(r.corps).toEqual({ erreur: 'fermeInvalide' });
  });

  it('pseudo déjà pris, même avec une autre casse ou sans accent', async () => {
    const m = await monde();
    await m.depot.ajouterInvitation('WXYZ-2345-6789');
    expect((await creer(m, {})).statut).toBe(201);
    const r = await creer(m, { pseudo: 'ZOE', invitation: 'WXYZ-2345-6789' });
    expect(r.statut).toBe(409);
    expect(r.corps).toEqual({ erreur: 'pseudoPris' });
    // La 2e invitation a été rendue, aucun utilisateur Auth en trop.
    expect(m.depot.invitations[1]!.reserveLe).toBeNull();
    expect(m.depot.invitations[1]!.utiliseLe).toBeNull();
    expect(m.auth.utilisateurs.size).toBe(1);
  });

  it('sans invitation valide, on ne peut pas savoir si un pseudo existe (pas d’énumération)', async () => {
    const m = await monde();
    expect((await creer(m, {})).statut).toBe(201);
    const pris = await creer(m, { invitation: 'NONE-XIST-ANTE' });
    const libre = await creer(m, { pseudo: 'Personne', invitation: 'NONE-XIST-ANTE' });
    expect(pris.statut).toBe(400);
    expect(pris.corps).toEqual({ erreur: 'invitationInvalide' });
    expect(libre.corps).toEqual(pris.corps);
  });

  it('pseudo pris pendant la création : tout est annulé', async () => {
    const m = await monde();
    m.depot.volerPseudoALaCreation = true;
    const r = await creer(m, {});
    expect(r.corps).toEqual({ erreur: 'pseudoPris' });
    expect(m.auth.utilisateurs.size).toBe(0);
    expect(m.depot.invitations[0]!.reserveLe).toBeNull();
  });

  it.each(['m3', 'a b c', 'Зоя', 'x'.repeat(17)])('pseudo mal formé : %s', async (pseudo) => {
    const m = await monde();
    const r = await creer(m, { pseudo });
    expect(r.statut).toBe(400);
    expect(r.corps).toEqual({ erreur: 'pseudoInvalide' });
  });

  it.each([
    'Popcorn',
    'pou-pi',
    'P0UP1',
    'Admin',
    'con',
    'C-O-N',
    'SuperMerde',
    'M3rd-e',
    'xx-s4l0pe-xx',
    'Nazi77',
  ])('pseudo interdit : %s → pseudoRefuse, invitation intacte', async (pseudo) => {
    const m = await monde();
    const r = await creer(m, { pseudo });
    expect(r.statut).toBe(400);
    expect(r.corps).toEqual({ erreur: 'pseudoRefuse' });
    expect(m.depot.invitations[0]!.reserveLe).toBeNull();
  });

  it.each(['Conan', 'Unique', 'Computer', 'Dickens', 'Poupinette'])(
    'pseudo accepté même s’il contient un mot interdit seulement à l’égalité : %s',
    async (pseudo) => {
      const m = await monde();
      expect((await creer(m, { pseudo })).statut).toBe(201);
    },
  );

  it.each(['123456', 'AZERTY', 'Popcorn', 'motdepasse'])(
    'code secret trop facile : %s → codeSecretFacile',
    async (codeSecret) => {
      const m = await monde();
      const r = await creer(m, { codeSecret });
      expect(r.statut).toBe(400);
      expect(r.corps).toEqual({ erreur: 'codeSecretFacile' });
      expect(m.auth.utilisateurs.size).toBe(0);
    },
  );

  it('code secret trop court : codeSecretCourt', async () => {
    const m = await monde();
    const r = await creer(m, { codeSecret: '12345' });
    expect(r.corps).toEqual({ erreur: 'codeSecretCourt' });
  });

  it('invitation inconnue, déjà utilisée ou expirée : invitationInvalide', async () => {
    const m = await monde();
    await m.depot.ajouterInvitation('VIEU-XCOD-E234', { expireLe: m.horloge() - 1 });
    expect((await creer(m, { invitation: 'NONE-XIST-ANTE' })).corps).toEqual({
      erreur: 'invitationInvalide',
    });
    expect((await creer(m, { invitation: 'VIEU-XCOD-E234' })).corps).toEqual({
      erreur: 'invitationInvalide',
    });
    expect((await creer(m, {})).statut).toBe(201);
    const r = await creer(m, { pseudo: 'Autre' });
    expect(r.statut).toBe(400);
    expect(r.corps).toEqual({ erreur: 'invitationInvalide' });
  });

  it('le code est lu sans tenir compte des espaces ni des minuscules', async () => {
    const m = await monde();
    expect((await creer(m, { invitation: `  ${INVITATION.toLowerCase()} ` })).statut).toBe(201);
  });

  it('invitation admin : le joueur devient admin', async () => {
    const m = mondeDeTest();
    await m.depot.ajouterInvitation('FOND-ATEU-R234', { admin: true });
    const r = await appeler(m.app, 'POST', '/api/compte/creer', {
      corps: { pseudo: 'Papa', codeSecret: 'secret1', invitation: 'FOND-ATEU-R234' },
    });
    expect(CreerCompteReponseSchema.parse(r.corps).joueur.admin).toBe(true);
  });

  it('création Auth en échec : invitation rendue', async () => {
    const m = await monde();
    m.auth.echouerCreation = true;
    const r = await creer(m, {});
    expect(r.statut).toBe(500);
    expect(r.corps).toEqual({ erreur: 'interne' });
    expect(m.depot.invitations[0]!.reserveLe).toBeNull();
    expect(m.depot.joueurs.size).toBe(0);
  });

  it('corps qui n’est pas du JSON : 400', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { brut: '{pas du json' });
    expect(r.statut).toBe(400);
    ErreurSchema.parse(r.corps);
  });
});

describe('avatar et pseudo', () => {
  async function connecte() {
    const m = await monde();
    const cree = CreerCompteReponseSchema.parse(
      (await creer(m, { avatar: 'dessin-pirate' })).corps,
    );
    const jeton = cree.session.accessToken;
    return {
      m,
      id: cree.joueur.id,
      joueur: cree.joueur,
      mettre: (quoi: string, corps: unknown) =>
        appeler(m.app, 'PUT', `/api/compte/${quoi}`, { jeton, corps }),
    };
  }

  it('l’avatar se choisit à la création, puis se change', async () => {
    const { m, id, joueur, mettre } = await connecte();
    expect(joueur.avatar).toBe('dessin-pirate');
    const r = await mettre('avatar', { avatar: 'peinture-reine' });
    expect(r.statut).toBe(200);
    expect(MoiSchema.parse(r.corps).joueur).toMatchObject({ id, avatar: 'peinture-reine' });
    expect((await mettre('avatar', { avatar: '../../secret' })).statut).toBe(400);
    expect(m.depot.joueurs.get(id)?.avatar).toBe('peinture-reine');
  });

  it('un avatar refusé par la base n’empêche pas de créer le compte', async () => {
    const m = await monde();
    m.depot.choisirAvatar = () => Promise.reject(new Error('panne'));
    expect((await creer(m, { avatar: 'dessin-pirate' })).statut).toBe(201);
  });

  it('nouveau pseudo : même compte, on entre avec lui et le même code secret', async () => {
    const { m, id, joueur, mettre } = await connecte();
    const r = await mettre('pseudo', { pseudo: 'Etoile' });
    expect(r.statut).toBe(200);
    expect(MoiSchema.parse(r.corps).joueur).toEqual({ ...joueur, pseudo: 'Etoile' });
    const entrer = (pseudo: string) =>
      appeler(m.app, 'POST', '/api/compte/entrer', { corps: { pseudo, codeSecret: 'carotte' } });
    expect(EntrerReponseSchema.parse((await entrer('etoile')).corps).joueur.id).toBe(id);
    expect((await entrer('Zoé')).statut).toBe(401);
    // Sa ferme et son invitation le suivent.
    expect(m.depot.fermes.has(id)).toBe(true);
    expect(m.depot.invitations[0]).toMatchObject({ utilisePar: id });
  });

  it('l’ancien pseudo reste à son joueur : lui seul peut le reprendre', async () => {
    const { m, mettre } = await connecte();
    await mettre('pseudo', { pseudo: 'Etoile' });
    await m.depot.ajouterInvitation('WXYZ-2345-6789');
    const autre = { invitation: 'WXYZ-2345-6789' };
    expect((await creer(m, { ...autre, pseudo: 'ZOE' })).corps).toEqual({ erreur: 'pseudoPris' });
    expect((await creer(m, { ...autre, pseudo: 'Lulu' })).statut).toBe(201);
    expect((await mettre('pseudo', { pseudo: 'lulu' })).corps).toEqual({ erreur: 'pseudoPris' });
    expect((await mettre('pseudo', { pseudo: 'Zoé' })).statut).toBe(200);
  });

  it('mêmes règles qu’à la création, et cinq changements par jour', async () => {
    const { m, mettre } = await connecte();
    expect((await mettre('pseudo', { pseudo: 'a b' })).corps).toEqual({ erreur: 'pseudoInvalide' });
    expect((await mettre('pseudo', { pseudo: 'P0PC0RN' })).corps).toEqual({
      erreur: 'pseudoRefuse',
    });
    for (let i = 0; i < 5; i += 1)
      expect((await mettre('pseudo', { pseudo: `Etoile${i}` })).statut).toBe(200);
    const trop = await mettre('pseudo', { pseudo: 'Etoile9' });
    expect([trop.statut, trop.corps]).toEqual([429, { erreur: 'tropDePseudos' }]);
    m.avancer(24 * 3600_000);
    expect((await mettre('pseudo', { pseudo: 'Etoile9' })).statut).toBe(200);
  });

  it('sans compte : rien ne change', async () => {
    const m = await monde();
    const corps = { pseudo: 'Etoile', avatar: 'dessin-rock' };
    expect((await appeler(m.app, 'PUT', '/api/compte/pseudo', { corps })).statut).toBe(401);
    expect((await appeler(m.app, 'PUT', '/api/compte/avatar', { corps })).statut).toBe(401);
  });
});

describe('POST /api/compte/entrer', () => {
  async function avecCompte() {
    const m = await monde();
    await creer(m, {});
    return m;
  }
  const entrer = (m: Awaited<ReturnType<typeof monde>>, pseudo: string, codeSecret: string) =>
    appeler(m.app, 'POST', '/api/compte/entrer', { corps: { pseudo, codeSecret } });

  it('bon code : session et joueur (pseudo en casse libre)', async () => {
    const m = await avecCompte();
    const r = await entrer(m, 'zoe', 'carotte');
    expect(r.statut).toBe(200);
    expect(EntrerReponseSchema.parse(r.corps).joueur.pseudo).toBe('Zoé');
  });

  it('mauvais code ou pseudo inconnu : même réponse identifiantsFaux', async () => {
    const m = await avecCompte();
    const a = await entrer(m, 'Zoé', 'navet!!');
    const b = await entrer(m, 'Personne', 'carotte');
    expect([a.statut, b.statut]).toEqual([401, 401]);
    expect(a.corps).toEqual({ erreur: 'identifiantsFaux' });
    expect(b.corps).toEqual(a.corps);
  });

  it('10 échecs en 15 minutes : même le bon code est refusé, puis ça repasse', async () => {
    const m = await avecCompte();
    for (let i = 0; i < 10; i += 1) await entrer(m, 'Zoé', `mauvais${i}`);
    const essais = m.auth.essais.length;
    const bloque = await entrer(m, 'ZOE', 'carotte');
    expect(bloque.statut).toBe(401);
    expect(bloque.corps).toEqual({ erreur: 'identifiantsFaux' });
    // Bloqué avant d'appeler Auth.
    expect(m.auth.essais).toHaveLength(essais);
    m.avancer(15 * 60_000 + 1);
    expect((await entrer(m, 'Zoé', 'carotte')).statut).toBe(200);
  });

  it('connexion réussie : les échecs du pseudo sont oubliés', async () => {
    const m = await avecCompte();
    for (let i = 0; i < 9; i += 1) await entrer(m, 'Zoé', `mauvais${i}`);
    expect((await entrer(m, 'Zoé', 'carotte')).statut).toBe(200);
    expect(m.depot.echecs.filter((e) => e.pseudoCle === 'zoe')).toHaveLength(0);
    for (let i = 0; i < 9; i += 1) await entrer(m, 'Zoé', `encore${i}`);
    expect((await entrer(m, 'Zoé', 'carotte')).statut).toBe(200);
  });

  it('la limite vaut aussi pour un pseudo inconnu, et Auth est appelé quand même', async () => {
    const m = await avecCompte();
    m.auth.essais = [];
    for (let i = 0; i < 10; i += 1) await entrer(m, 'Fantome', `mauvais${i}`);
    expect(m.depot.echecs.filter((e) => e.pseudoCle === 'fantome')).toHaveLength(10);
    // Même durée qu'un vrai pseudo : un e-mail technique qui n'existe pas est essayé.
    expect(m.auth.essais).toHaveLength(10);
    expect(new Set(m.auth.essais).size).toBe(1);
    expect([...m.auth.utilisateurs.values()].map((u) => u.email)).not.toContain(m.auth.essais[0]);
    expect(m.auth.essais[0]).toMatch(/^j-.+@joueurs\.foliii\.invalid$/);
  });

  it('30 échecs par IP en 15 minutes, sur des pseudos différents : l’IP est bloquée', async () => {
    const m = await avecCompte();
    const depuis = (ip: string, pseudo: string, codeSecret: string) =>
      appeler(m.app, 'POST', '/api/compte/entrer', {
        corps: { pseudo, codeSecret },
        entetes: { 'x-forwarded-for': `${ip}, 10.0.0.1` },
      });
    for (let i = 0; i < 30; i += 1) {
      expect((await depuis('203.0.113.7', `Inconnu${i}`, 'mauvais')).statut).toBe(401);
    }
    const essais = m.auth.essais.length;
    // La même IP ne passe plus, même avec le bon code ; une autre IP, si.
    expect((await depuis('203.0.113.7', 'Zoé', 'carotte')).statut).toBe(401);
    expect(m.auth.essais).toHaveLength(essais);
    expect((await depuis('198.51.100.2', 'Zoé', 'carotte')).statut).toBe(200);
    // x-real-ip compte pour la même IP quand x-forwarded-for manque.
    const r = await appeler(m.app, 'POST', '/api/compte/entrer', {
      corps: { pseudo: 'Zoé', codeSecret: 'carotte' },
      entetes: { 'x-real-ip': '203.0.113.7' },
    });
    expect(r.statut).toBe(401);
    m.avancer(15 * 60_000 + 1);
    expect((await depuis('203.0.113.7', 'Zoé', 'carotte')).statut).toBe(200);
  });

  it('tentatives de plus d’un jour : effacées au passage (ménage global)', async () => {
    const m = await avecCompte();
    await entrer(m, 'Autre', 'mauvais');
    m.avancer(24 * 3600_000 + 1);
    await entrer(m, 'Zoé', 'mauvais');
    expect(m.depot.echecs.map((e) => e.pseudoCle)).toEqual(['zoe']);
  });

  it('Auth en panne : 503 interne, et la tentative n’est pas comptée comme un échec', async () => {
    const m = await avecCompte();
    m.auth.enPanne = true;
    for (let i = 0; i < 12; i += 1) {
      const r = await entrer(m, 'Zoé', 'carotte');
      expect(r.statut).toBe(503);
      expect(r.corps).toEqual({ erreur: 'interne' });
    }
    expect(m.depot.echecs).toHaveLength(0);
    m.auth.enPanne = false;
    expect((await entrer(m, 'Zoé', 'carotte')).statut).toBe(200);
  });
});

describe('POST /api/compte/rafraichir et GET /api/compte/moi', () => {
  it('rafraîchit la session et donne le joueur', async () => {
    const m = await monde();
    const cree = CreerCompteReponseSchema.parse((await creer(m, {})).corps);
    const r = await appeler(m.app, 'POST', '/api/compte/rafraichir', {
      corps: { refreshToken: cree.session.refreshToken },
    });
    expect(r.statut).toBe(200);
    const { session } = RafraichirReponseSchema.parse(r.corps);
    const moi = await appeler(m.app, 'GET', '/api/compte/moi', { jeton: session.accessToken });
    expect(moi.statut).toBe(200);
    expect(MoiSchema.parse(moi.corps).joueur).toEqual(cree.joueur);
  });

  it('jeton de rafraîchissement refusé : nonConnecte', async () => {
    const m = await monde();
    const r = await appeler(m.app, 'POST', '/api/compte/rafraichir', {
      corps: { refreshToken: 'faux' },
    });
    expect(r.statut).toBe(401);
    expect(r.corps).toEqual({ erreur: 'nonConnecte' });
  });

  it('Auth en panne : rafraîchir et vérifier un jeton répondent 503 interne', async () => {
    const m = await monde();
    const cree = CreerCompteReponseSchema.parse((await creer(m, {})).corps);
    m.auth.enPanne = true;
    const r = await appeler(m.app, 'POST', '/api/compte/rafraichir', {
      corps: { refreshToken: cree.session.refreshToken },
    });
    expect(r.statut).toBe(503);
    expect(r.corps).toEqual({ erreur: 'interne' });
    const moi = await appeler(m.app, 'GET', '/api/compte/moi', {
      jeton: cree.session.accessToken,
    });
    expect(moi.statut).toBe(503);
    expect(moi.corps).toEqual({ erreur: 'interne' });
  });

  it('sans jeton ou jeton faux : 401 nonConnecte', async () => {
    const m = await monde();
    for (const jeton of [undefined, 'inconnu']) {
      const r = await appeler(m.app, 'GET', '/api/compte/moi', jeton ? { jeton } : {});
      expect(r.statut).toBe(401);
      expect(r.corps).toEqual({ erreur: 'nonConnecte' });
    }
  });

  it('les réponses ne sont jamais mises en cache', async () => {
    const m = await monde();
    const r = await creer(m, {});
    expect(r.res.headers.get('Cache-Control')).toBe('no-store');
  });
});
