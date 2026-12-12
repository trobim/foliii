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

  it('une ferme v4 est migrée en v5', async () => {
    const m = await monde();
    const r = await creer(m, { ferme: fermeV4(m.horloge() - 3600_000) });
    expect(r.statut).toBe(201);
    const corps = CreerCompteReponseSchema.parse(r.corps);
    expect(corps.ferme.version).toBe(5);
    expect(m.depot.fermes.get(corps.joueur.id)?.version).toBe(5);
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
    // La 2e invitation n'a pas été touchée.
    expect(m.depot.invitations[1]!.reserveLe).toBeNull();
  });

  it('pseudo pris pendant la création : tout est annulé', async () => {
    const m = await monde();
    m.depot.volerPseudoALaCreation = true;
    const r = await creer(m, {});
    expect(r.corps).toEqual({ erreur: 'pseudoPris' });
    expect(m.auth.utilisateurs.size).toBe(0);
    expect(m.depot.invitations[0]!.reserveLe).toBeNull();
  });

  it.each(['Popcorn', 'pou-pi', 'Admin', 'con', 'SuperMerde', 'm3', 'a b c', 'Зоя'])(
    'pseudo refusé : %s',
    async (pseudo) => {
      const m = await monde();
      const r = await creer(m, { pseudo });
      expect(r.statut).toBe(400);
      expect(r.corps).toEqual({ erreur: 'pseudoInvalide' });
    },
  );

  it('pseudo accepté même s’il contient un mot court interdit (Conan)', async () => {
    const m = await monde();
    expect((await creer(m, { pseudo: 'Conan' })).statut).toBe(201);
  });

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
    const bloque = await entrer(m, 'ZOE', 'carotte');
    expect(bloque.statut).toBe(401);
    expect(bloque.corps).toEqual({ erreur: 'identifiantsFaux' });
    m.avancer(15 * 60_000 + 1);
    expect((await entrer(m, 'Zoé', 'carotte')).statut).toBe(200);
  });

  it('la limite vaut aussi pour un pseudo qui n’existe pas', async () => {
    const m = await avecCompte();
    for (let i = 0; i < 10; i += 1) await entrer(m, 'Fantome', `mauvais${i}`);
    expect(m.depot.echecs.filter((e) => e.pseudoCle === 'fantome')).toHaveLength(10);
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
