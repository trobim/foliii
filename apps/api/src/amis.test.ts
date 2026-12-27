import { describe, expect, it } from 'vitest';
import { AMIS } from '@foliii/content';
import { creerFerme, scoreClassement, type Cochon, type Ferme } from '@foliii/game-core';
import {
  CadeauReponseSchema,
  ClassementSchema,
  ConflitSchema,
  CreerCompteReponseSchema,
  FermeAmiSchema,
  FermeServeurSchema,
  avatarParDefaut,
  AjouterAmiReponseSchema,
  ListeAmisSchema,
  NumeroAmiSchema,
  SuggestionsSchema,
  NouvellesSchema,
} from '@foliii/protocol';
import { jourDe } from './classement.ts';
import { appeler, mondeDeTest } from './faux.ts';

const MIN = 60_000;
const HEURE = 60 * MIN;

type Monde = ReturnType<typeof mondeDeTest>;
type Joueur = { id: string; jeton: string; pseudo: string };

let numeroCode = 0;
/** Crée un compte par la vraie route d'invitation. */
async function creer(m: Monde, pseudo: string, ferme?: Ferme): Promise<Joueur> {
  numeroCode += 1;
  const code = `CODE-${String(numeroCode).padStart(6, 'A')}`;
  await m.depot.ajouterInvitation(code);
  const r = await appeler(m.app, 'POST', '/api/compte/creer', {
    corps: {
      pseudo,
      codeSecret: 'secret1',
      invitation: code,
      ferme: ferme ?? creerFerme(m.horloge()),
    },
  });
  expect(r.statut).toBe(201);
  const c = CreerCompteReponseSchema.parse(r.corps);
  return { id: c.joueur.id, jeton: c.session.accessToken, pseudo };
}

/** Un bébé de la ferme (né il y a 5 min, pas encore adulte). */
function bebe(t: number, p: Partial<Cochon> = {}): Cochon {
  return {
    id: 'bebe-1',
    nom: 'Noisette',
    satiete: 60,
    hydratation: 70,
    bonheur: 80,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'femelle',
    neLe: t - 5 * MIN,
    parents: ['popcorn', 'chocolat'],
    ...p,
  };
}

/** Ferme sans villageois ni envie avant longtemps, avec ces cochons d'Inde en plus. */
function fermeAvec(t: number, ...cochons: Cochon[]): Ferme {
  const f = creerFerme(t);
  return {
    ...f,
    marche: { ...f.marche, prochaineArriveeLe: t + 1e6 * HEURE, prochaineEnvieLe: t + 1e6 * HEURE },
    cochons: [...f.cochons, ...cochons],
  };
}

const get = (m: Monde, j: Joueur, chemin: string) =>
  appeler(m.app, 'GET', chemin, { jeton: j.jeton });
const post = (m: Monde, j: Joueur, chemin: string, corps: unknown = {}) =>
  appeler(m.app, 'POST', chemin, { jeton: j.jeton, corps });

async function devenirAmis(m: Monde, x: Joueur, y: Joueur) {
  expect((await post(m, x, '/api/amis/demandes', { pseudo: y.pseudo })).statut).toBe(200);
  expect((await post(m, y, `/api/amis/demandes/${x.id}/accepter`)).statut).toBe(200);
}

/** Zoé (avec un bébé) et Tom, amis. */
async function zoeEtTom() {
  const m = mondeDeTest();
  const zoe = await creer(m, 'Zoe', fermeAvec(m.horloge(), bebe(m.horloge())));
  const tom = await creer(m, 'Tom', fermeAvec(m.horloge()));
  await devenirAmis(m, zoe, tom);
  return { m, zoe, tom };
}

const fermeDe = (m: Monde, j: Joueur) => m.depot.fermes.get(j.id)!;
const cochonsDe = (m: Monde, j: Joueur) => (fermeDe(m, j).donnees as { cochons: Cochon[] }).cochons;

describe('jourDe (limites du jour à l’heure de Zurich)', () => {
  it('change à minuit à Zurich, pas à minuit UTC', () => {
    expect(jourDe(Date.UTC(2026, 11, 12, 22, 59))).toBe('2026-12-12');
    expect(jourDe(Date.UTC(2026, 11, 12, 23, 1))).toBe('2026-12-13');
    // Heure d'été : UTC+2.
    expect(jourDe(Date.UTC(2026, 6, 1, 21, 59))).toBe('2026-07-01');
    expect(jourDe(Date.UTC(2026, 6, 1, 22, 1))).toBe('2026-07-02');
  });
});

describe('connexion obligatoire', () => {
  it('toutes les routes des amis répondent 401 sans jeton', async () => {
    const { m, tom } = await zoeEtTom();
    const routes: [string, string][] = [
      ['GET', '/api/amis'],
      ['POST', '/api/amis/demandes'],
      ['POST', `/api/amis/demandes/${tom.id}/accepter`],
      ['POST', `/api/amis/demandes/${tom.id}/refuser`],
      ['DELETE', `/api/amis/${tom.id}`],
      ['GET', '/api/amis/nouvelles'],
      ['POST', `/api/amis/${tom.id}/emoji`],
      ['POST', '/api/amis/emojis/lus'],
      ['POST', `/api/amis/${tom.id}/cadeau`],
      ['POST', '/api/cadeaux/1/ouvrir'],
      ['GET', `/api/amis/${tom.id}/ferme`],
      ['GET', '/api/amis/classement'],
    ];
    for (const [methode, chemin] of routes) {
      const r = await appeler(m.app, methode, chemin, methode === 'POST' ? { corps: {} } : {});
      expect(r.statut, `${methode} ${chemin}`).toBe(401);
      expect(r.corps).toEqual({ erreur: 'nonConnecte' });
    }
  });
});

describe('amis et demandes', () => {
  it('demande par pseudo (majuscules et accents ignorés), puis acceptation', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoé');
    const tom = await creer(m, 'Tom');
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'TOM' })).corps).toEqual({
      ok: true,
    });

    const vueZoe = ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps);
    expect(vueZoe).toEqual({
      amis: [],
      demandesRecues: [],
      groupes: [],
      demandesEnvoyees: [{ id: tom.id, pseudo: 'Tom', avatar: avatarParDefaut(tom.id) }],
    });
    const vueTom = ListeAmisSchema.parse((await get(m, tom, '/api/amis')).corps);
    expect(vueTom.demandesRecues).toEqual([
      { id: zoe.id, pseudo: 'Zoé', avatar: avatarParDefaut(zoe.id) },
    ]);
    expect(NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps).demandes).toBe(
      1,
    );

    expect((await post(m, tom, `/api/amis/demandes/${zoe.id}/accepter`)).statut).toBe(200);
    const apres = ListeAmisSchema.parse((await get(m, tom, '/api/amis')).corps);
    expect(apres.amis).toEqual([
      { id: zoe.id, pseudo: 'Zoé', avatar: avatarParDefaut(zoe.id), niveau: 1, carnet: 0 },
    ]);
    expect(apres.demandesRecues).toEqual([]);
    expect(ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps).amis[0]?.id).toBe(tom.id);
  });

  it('demande croisée : amis directement', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    const tom = await creer(m, 'Tom');
    await post(m, zoe, '/api/amis/demandes', { pseudo: 'Tom' });
    expect((await post(m, tom, '/api/amis/demandes', { pseudo: 'Zoe' })).corps).toEqual({
      ok: true,
    });
    expect(ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps).amis).toHaveLength(1);
    expect(ListeAmisSchema.parse((await get(m, tom, '/api/amis')).corps).amis).toHaveLength(1);
  });

  it('pseudo inconnu, soi-même, déjà amis, deux fois la même demande', async () => {
    const { m, zoe } = await zoeEtTom();
    const inconnu = await post(m, zoe, '/api/amis/demandes', { pseudo: 'Fantome' });
    expect([inconnu.statut, inconnu.corps]).toEqual([404, { erreur: 'joueurInconnu' }]);
    const invalide = await post(m, zoe, '/api/amis/demandes', { pseudo: '<b>' });
    expect(invalide.corps).toEqual({ erreur: 'joueurInconnu' });
    const moi = await post(m, zoe, '/api/amis/demandes', { pseudo: 'zoe' });
    expect([moi.statut, moi.corps]).toEqual([400, { erreur: 'soiMeme' }]);
    const deja = await post(m, zoe, '/api/amis/demandes', { pseudo: 'Tom' });
    expect([deja.statut, deja.corps]).toEqual([409, { erreur: 'dejaAmis' }]);

    const lea = await creer(m, 'Lea');
    await post(m, zoe, '/api/amis/demandes', { pseudo: 'Lea' });
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'Lea' })).statut).toBe(200);
    // Tom puis Léa : la 2e demande à Léa n'est pas comptée.
    expect(m.depot.limites.get(`${zoe.id}|demande|${jourDe(m.horloge())}`)).toBe(2);
    expect(
      ListeAmisSchema.parse((await get(m, lea, '/api/amis')).corps).demandesRecues,
    ).toHaveLength(1);
  });

  it('recherches de pseudo comptées, connues ou non : au-delà de la limite, tropDeDemandes', async () => {
    const { m, zoe } = await zoeEtTom();
    await creer(m, 'Lea');
    const cle = `${zoe.id}|recherche|${jourDe(m.horloge())}`;
    expect(m.depot.limites.get(cle)).toBe(1); // la demande de zoeEtTom
    for (let i = 1; i < AMIS.recherchesParJour; i++) {
      const r = await post(m, zoe, '/api/amis/demandes', { pseudo: `Fantome${i}` });
      expect(r.statut).toBe(404);
    }
    expect(m.depot.limites.get(cle)).toBe(AMIS.recherchesParJour);
    // Même un pseudo qui existe ne se cherche plus aujourd'hui.
    const lea = await post(m, zoe, '/api/amis/demandes', { pseudo: 'Lea' });
    expect([lea.statut, lea.corps]).toEqual([429, { erreur: 'tropDeDemandes' }]);
    const fantome = await post(m, zoe, '/api/amis/demandes', { pseudo: 'Fantome99' });
    expect([fantome.statut, fantome.corps]).toEqual([429, { erreur: 'tropDeDemandes' }]);
    expect(m.depot.limites.get(cle)).toBe(AMIS.recherchesParJour);
    // Le lendemain (jour de Zurich), ça repart.
    m.avancer(24 * 3600_000);
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'Lea' })).statut).toBe(200);
  });

  it('accepter sans demande, ou une demande que j’ai moi-même envoyée : joueurInconnu', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    const tom = await creer(m, 'Tom');
    expect((await post(m, zoe, `/api/amis/demandes/${tom.id}/accepter`)).corps).toEqual({
      erreur: 'joueurInconnu',
    });
    await post(m, zoe, '/api/amis/demandes', { pseudo: 'Tom' });
    expect((await post(m, zoe, `/api/amis/demandes/${tom.id}/accepter`)).statut).toBe(404);
    expect((await post(m, zoe, '/api/amis/demandes/pas-un-uuid/accepter')).statut).toBe(404);
    expect(await m.depot.sontAmis(zoe.id, tom.id)).toBe(false);
  });

  it('refuser une demande, retirer un ami', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const lea = await creer(m, 'Lea');
    await post(m, lea, '/api/amis/demandes', { pseudo: 'Zoe' });
    expect((await post(m, zoe, `/api/amis/demandes/${lea.id}/refuser`)).corps).toEqual({
      ok: true,
    });
    expect(ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps).demandesRecues).toEqual(
      [],
    );
    // Refuser ne retire pas un ami.
    await post(m, zoe, `/api/amis/demandes/${tom.id}/refuser`);
    expect(await m.depot.sontAmis(zoe.id, tom.id)).toBe(true);

    const r = await appeler(m.app, 'DELETE', `/api/amis/${tom.id}`, { jeton: zoe.jeton });
    expect(r.corps).toEqual({ ok: true });
    expect(ListeAmisSchema.parse((await get(m, tom, '/api/amis')).corps).amis).toEqual([]);
  });

  it(`au plus ${AMIS.maxAmis} amis (à la demande, à l’acceptation, en demande croisée)`, async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    for (let i = 0; i < AMIS.maxAmis; i++) {
      const ami = await creer(m, `Ami-${i}`);
      await post(m, ami, '/api/amis/demandes', { pseudo: 'Zoe' });
      expect((await post(m, zoe, `/api/amis/demandes/${ami.id}/accepter`)).statut).toBe(200);
    }
    const encore = await creer(m, 'Encore');
    const demande = await post(m, zoe, '/api/amis/demandes', { pseudo: 'Encore' });
    expect([demande.statut, demande.corps]).toEqual([400, { erreur: 'tropDAmis' }]);

    await post(m, encore, '/api/amis/demandes', { pseudo: 'Zoe' });
    const accepter = await post(m, zoe, `/api/amis/demandes/${encore.id}/accepter`);
    expect(accepter.corps).toEqual({ erreur: 'tropDAmis' });
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'Encore' })).corps).toEqual({
      erreur: 'tropDAmis',
    });
    expect(ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps).amis).toHaveLength(
      AMIS.maxAmis,
    );
  });

  it(`au plus ${AMIS.demandesParJour} demandes par jour de Zurich, même refusées`, async () => {
    const m = mondeDeTest();
    // 22:50 à Zurich.
    m.avancer(Date.UTC(2026, 11, 12, 21, 50) - m.horloge());
    const zoe = await creer(m, 'Zoe');
    const autres: Joueur[] = [];
    for (let i = 0; i <= AMIS.demandesParJour; i++) autres.push(await creer(m, `Copain-${i}`));
    for (let i = 0; i < AMIS.demandesParJour; i++) {
      expect((await post(m, zoe, '/api/amis/demandes', { pseudo: autres[i]!.pseudo })).statut).toBe(
        200,
      );
      await post(m, autres[i]!, `/api/amis/demandes/${zoe.id}/refuser`);
    }
    const trop = await post(m, zoe, '/api/amis/demandes', {
      pseudo: autres[AMIS.demandesParJour]!.pseudo,
    });
    expect([trop.statut, trop.corps]).toEqual([429, { erreur: 'tropDeDemandes' }]);
    // 23:59 à Zurich : toujours le même jour.
    m.avancer(69 * MIN);
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'Copain-10' })).statut).toBe(429);
    // 00:01 à Zurich : nouveau jour.
    m.avancer(2 * MIN);
    expect((await post(m, zoe, '/api/amis/demandes', { pseudo: 'Copain-10' })).statut).toBe(200);
  });
});

describe('la page des jeux : numéro, ajouter, « Tu les connais ? »', () => {
  const ajouter = (m: Monde, j: Joueur, qui: string) => post(m, j, '/api/amis/ajouter', { qui });
  const numeroDe = async (m: Monde, j: Joueur) =>
    NumeroAmiSchema.parse((await post(m, j, '/api/amis/numero')).corps);

  it('le numéro rend amis tout de suite, pendant AMIS.numeroMinutes', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    const tom = await creer(m, 'Tom');
    const lea = await creer(m, 'Lea');
    const { numero, expireLe } = await numeroDe(m, zoe);
    expect(Date.parse(expireLe)).toBe(m.horloge() + AMIS.numeroMinutes * MIN);
    // Dit en deux morceaux, il marche aussi.
    const r = await ajouter(m, tom, `${numero.slice(0, 2)} ${numero.slice(2)}`);
    expect(AjouterAmiReponseSchema.parse(r.corps).ami?.pseudo).toBe('Zoe');
    expect(await m.depot.sontAmis(zoe.id, tom.id)).toBe(true);
    expect((await ajouter(m, tom, numero)).corps).toEqual({ erreur: 'dejaAmis' });
    expect((await ajouter(m, zoe, numero)).corps).toEqual({ erreur: 'soiMeme' });
    // Redemandé, c'est le même, et il repart pour dix minutes.
    m.avancer((AMIS.numeroMinutes - 1) * MIN);
    expect((await numeroDe(m, zoe)).numero).toBe(numero);
    m.avancer((AMIS.numeroMinutes + 1) * MIN);
    expect((await ajouter(m, lea, numero)).corps).toEqual({ erreur: 'joueurInconnu' });
  });

  it('le pseudo envoie une demande ; croisée, elle rend amis', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    const chiffres = await creer(m, '12345');
    expect((await ajouter(m, zoe, '12345')).corps).toEqual({ ami: null });
    const liste = ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps);
    expect(liste.demandesEnvoyees.map((d) => d.pseudo)).toEqual(['12345']);
    const r = await ajouter(m, chiffres, ' zoé ');
    expect(AjouterAmiReponseSchema.parse(r.corps).ami?.pseudo).toBe('Zoe');
    expect((await ajouter(m, zoe, 'Personne')).statut).toBe(404);
    expect((await ajouter(m, zoe, '!')).statut).toBe(404);
  });

  it('les essais au hasard s’arrêtent à la limite du jour', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe');
    const tom = await creer(m, 'Tom');
    const { numero } = await numeroDe(m, tom);
    for (let i = 0; i < AMIS.recherchesParJour; i++) await ajouter(m, zoe, `Inconnu${i}`);
    expect((await ajouter(m, zoe, numero)).corps).toEqual({ erreur: 'tropDeDemandes' });
  });

  it('propose les amis de ses amis, jamais à travers un admin', async () => {
    const m = mondeDeTest();
    const [zoe, tom, lea, papa, max] = [
      await creer(m, 'Zoe'),
      await creer(m, 'Tom'),
      await creer(m, 'Lea'),
      await creer(m, 'Papa'),
      await creer(m, 'Max'),
    ];
    m.depot.joueurs.get(papa.id)!.admin = true;
    await devenirAmis(m, zoe, tom);
    await devenirAmis(m, tom, lea);
    await devenirAmis(m, tom, papa);
    await devenirAmis(m, zoe, papa);
    await devenirAmis(m, papa, max);
    const lire = async () =>
      SuggestionsSchema.parse((await get(m, zoe, '/api/amis/suggestions')).corps).suggestions;
    expect((await lire()).map((s) => [s.pseudo, s.par])).toEqual([['Lea', ['Tom']]]);
    // Une fois demandée, elle n'est plus proposée.
    await ajouter(m, zoe, 'Lea');
    expect(await lire()).toEqual([]);
  });

  it('un groupe ne montre à chacun que ses amis', async () => {
    const m = mondeDeTest();
    const [zoe, tom, lea] = [await creer(m, 'Zoe'), await creer(m, 'Tom'), await creer(m, 'Lea')];
    await m.depot.reglerGroupe(
      { id: null, nom: 'Judo', auteur: zoe.id, ajouter: [zoe.id, tom.id, lea.id], retirer: [] },
      AMIS.groupeMax,
      AMIS.maxAmis,
    );
    await m.depot.retirerAmi(zoe.id, lea.id);
    const liste = ListeAmisSchema.parse((await get(m, zoe, '/api/amis')).corps);
    expect(liste.groupes).toEqual([{ id: 1, nom: 'Judo', amis: [tom.id] }]);
    expect(JSON.stringify(liste)).not.toContain(lea.id);
  });
});

describe('émojis', () => {
  it('envoyés à un ami, reçus dans la boîte, marqués lus, gardés AMIS.dessinsGardesHeures', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    expect((await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'coeur' })).corps).toEqual({
      ok: true,
    });
    const n = NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps);
    expect(n.emojis).toEqual([
      {
        id: 1,
        dePseudo: 'Zoe',
        emoji: 'coeur',
        creeLe: new Date(m.horloge()).toISOString(),
        lu: false,
      },
    ]);
    // Zoé ne peut pas marquer lus les émojis de Tom.
    await post(m, zoe, '/api/amis/emojis/lus', { ids: [1] });
    expect(
      NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps).emojis,
    ).toHaveLength(1);
    expect((await post(m, tom, '/api/amis/emojis/lus', { ids: [1] })).corps).toEqual({ ok: true });
    // Vu : il reste dans la boîte (sans lever le drapeau) pendant AMIS.dessinsGardesHeures.
    const lus = () => get(m, tom, '/api/amis/nouvelles');
    expect(NouvellesSchema.parse((await lus()).corps).emojis).toMatchObject([{ id: 1, lu: true }]);
    // « Vider » : les dessins vus partent, ceux d'un autre joueur ne bougent pas.
    expect((await post(m, tom, '/api/amis/emojis/vider', {})).corps).toEqual({ ok: true });
    expect(NouvellesSchema.parse((await lus()).corps).emojis).toEqual([]);
    // Un dessin pas encore vu reste, même vieux ; les vus de plus de 24 h partent.
    await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'bravo' });
    m.avancer(AMIS.dessinsGardesHeures * 3600_000 + 1);
    expect(NouvellesSchema.parse((await lus()).corps).emojis).toMatchObject([
      { id: 2, emoji: 'bravo', lu: false },
    ]);
  });

  it('pas d’émoji libre, pas d’émoji à un non-ami', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const lea = await creer(m, 'Lea');
    const libre = await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'Coucou !' });
    expect(libre.statut).toBe(400);
    const plus = await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'coeur', texte: 'x' });
    expect(plus.statut).toBe(400);
    const nonAmi = await post(m, zoe, `/api/amis/${lea.id}/emoji`, { emoji: 'coeur' });
    expect([nonAmi.statut, nonAmi.corps]).toEqual([403, { erreur: 'pasAmis' }]);
    expect(m.depot.emojis).toEqual([]);
  });

  it(`au plus ${AMIS.emojisParJour} émojis par jour de Zurich`, async () => {
    const { m, zoe, tom } = await zoeEtTom();
    m.avancer(Date.UTC(2026, 11, 12, 22, 59) - m.horloge());
    for (let i = 0; i < AMIS.emojisParJour; i++) {
      expect((await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'rire' })).statut).toBe(200);
    }
    const trop = await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'rire' });
    expect([trop.statut, trop.corps]).toEqual([429, { erreur: 'tropDEmojis' }]);
    m.avancer(2 * MIN);
    expect((await post(m, zoe, `/api/amis/${tom.id}/emoji`, { emoji: 'rire' })).statut).toBe(200);
  });
});

describe('cadeaux', () => {
  it('offrir un bébé : il quitte la ferme du donneur, attend dans la boîte, puis arrive', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 1,
    });
    expect(r.statut).toBe(200);
    const rep = CadeauReponseSchema.parse(r.corps);
    expect(rep.revision).toBe(2);
    expect(rep.ferme.cochons.map((c) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(cochonsDe(m, zoe).map((c) => c.id)).toEqual(['popcorn', 'chocolat']);
    expect(fermeDe(m, zoe).revision).toBe(2);

    const n = NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps);
    expect(n.cadeaux).toHaveLength(1);
    expect(n.cadeaux[0]).toMatchObject({
      dePseudo: 'Zoe',
      cadeau: { type: 'cochon', cochon: { nom: 'Noisette', type: 'americain', sexe: 'femelle' } },
    });
    expect(
      NouvellesSchema.parse((await get(m, zoe, '/api/amis/nouvelles')).corps).cadeauDuJourFait,
    ).toBe(true);

    m.avancer(10 * MIN);
    const o = await post(m, tom, `/api/cadeaux/${n.cadeaux[0]!.id}/ouvrir`, { revision: 1 });
    expect(o.statut).toBe(200);
    const ouvert = CadeauReponseSchema.parse(o.corps);
    expect(ouvert.revision).toBe(2);
    const arrive = ouvert.ferme.cochons.find((c) => c.offertPar === 'Zoe');
    expect(arrive).toMatchObject({ nom: 'Noisette', type: 'americain' });
    expect(ouvert.ferme.carnet.types.americain).toBe(1);
    expect(cochonsDe(m, tom)).toHaveLength(3);
    expect(NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps).cadeaux).toEqual(
      [],
    );

    // Une seule fois.
    const encore = await post(m, tom, `/api/cadeaux/${n.cadeaux[0]!.id}/ouvrir`, { revision: 2 });
    expect([encore.statut, encore.corps]).toEqual([404, { erreur: 'cadeauImpossible' }]);
  });

  it('offrir un champignon : −1 chez le donneur, +1 chez l’ami', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const avant = (fermeDe(m, zoe).donnees as Ferme).champignons;
    const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'champignon' },
      revision: 1,
    });
    expect(CadeauReponseSchema.parse(r.corps).ferme.champignons).toBe(avant - 1);
    const stockTom = (fermeDe(m, tom).donnees as Ferme).champignons;
    const o = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 1 });
    expect(CadeauReponseSchema.parse(o.corps).ferme.champignons).toBe(stockTom + 1);
  });

  it('jamais Popcorn ni Chocolat, jamais un adulte, un absent, un gardé : cadeauImpossible', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const zoe = await creer(
      m,
      'Zoe',
      fermeAvec(
        t,
        bebe(t, { id: 'bebe-2', neLe: t - 1e3 * HEURE }),
        bebe(t, { id: 'bebe-3', garde: true }),
      ),
    );
    const tom = await creer(m, 'Tom');
    await devenirAmis(m, zoe, tom);
    for (const cochonId of ['popcorn', 'chocolat', 'bebe-2', 'bebe-3', 'personne']) {
      const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
        contenu: { type: 'cochon', cochonId },
        revision: 1,
      });
      expect([r.statut, r.corps], cochonId).toEqual([400, { erreur: 'cadeauImpossible' }]);
    }
    // Rien n'a bougé, aucun cadeau, la limite du jour n'est pas consommée.
    expect(fermeDe(m, zoe).revision).toBe(1);
    expect(cochonsDe(m, zoe).map((c) => c.id)).toEqual(['popcorn', 'chocolat', 'bebe-2', 'bebe-3']);
    expect(m.depot.cadeaux).toEqual([]);
  });

  it('un cadeau fabriqué par le jeu (contenu inventé) est refusé par le schéma', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochon: { nom: 'Popcorn', type: 'popcorn' } },
      revision: 1,
    });
    expect([r.statut, r.corps]).toEqual([400, { erreur: 'cadeauImpossible' }]);
    expect(m.depot.cadeaux).toEqual([]);
  });

  it('pas ami : pasAmis, rien ne bouge', async () => {
    const m = mondeDeTest();
    const zoe = await creer(m, 'Zoe', fermeAvec(m.horloge(), bebe(m.horloge())));
    const lea = await creer(m, 'Lea');
    await post(m, zoe, '/api/amis/demandes', { pseudo: 'Lea' }); // demande seulement
    const r = await post(m, zoe, `/api/amis/${lea.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 1,
    });
    expect([r.statut, r.corps]).toEqual([403, { erreur: 'pasAmis' }]);
    const soi = await post(m, zoe, `/api/amis/${zoe.id}/cadeau`, {
      contenu: { type: 'champignon' },
      revision: 1,
    });
    expect(soi.corps).toEqual({ erreur: 'pasAmis' });
    expect(fermeDe(m, zoe).revision).toBe(1);
    expect(m.depot.cadeaux).toEqual([]);
  });

  it('révision dépassée : 409 avec la ferme du serveur, rien n’est offert', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 7,
    });
    expect(r.statut).toBe(409);
    const conflit = ConflitSchema.parse(r.corps);
    expect(conflit.revision).toBe(1);
    expect(conflit.ferme.cochons.map((c) => c.id)).toContain('bebe-1');
    expect(m.depot.cadeaux).toEqual([]);
  });

  it('atomique : un autre appareil sauve entre la lecture et l’écriture → 409, ni ferme ni cadeau', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    m.depot.avantEcritureCadeau = () => {
      fermeDe(m, zoe).revision += 1;
      m.depot.avantEcritureCadeau = null;
    };
    const r = await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 1,
    });
    expect(r.statut).toBe(409);
    expect(ConflitSchema.parse(r.corps).revision).toBe(2);
    expect(cochonsDe(m, zoe).map((c) => c.id)).toContain('bebe-1');
    expect(m.depot.cadeaux).toEqual([]);
  });

  it('un cadeau par jour de Zurich, y compris autour de minuit', async () => {
    const m = mondeDeTest();
    m.avancer(Date.UTC(2026, 11, 12, 22, 58) - m.horloge()); // 23:58 à Zurich
    const t = m.horloge();
    const zoe = await creer(
      m,
      'Zoe',
      fermeAvec(t, bebe(t), bebe(t, { id: 'bebe-2' }), bebe(t, { id: 'bebe-3' })),
    );
    const tom = await creer(m, 'Tom');
    const lea = await creer(m, 'Lea');
    await devenirAmis(m, zoe, tom);
    await devenirAmis(m, zoe, lea);
    const offrir = (ami: Joueur, cochonId: string, revision: number) =>
      post(m, zoe, `/api/amis/${ami.id}/cadeau`, {
        contenu: { type: 'cochon', cochonId },
        revision,
      });

    expect((await offrir(tom, 'bebe-1', 1)).statut).toBe(200);
    m.avancer(MIN); // 23:59
    const deja = await offrir(lea, 'bebe-2', 2);
    expect([deja.statut, deja.corps]).toEqual([429, { erreur: 'cadeauDejaFait' }]);
    expect(cochonsDe(m, zoe).map((c) => c.id)).toContain('bebe-2');
    m.avancer(2 * MIN); // 00:01 le lendemain
    expect(
      NouvellesSchema.parse((await get(m, zoe, '/api/amis/nouvelles')).corps).cadeauDuJourFait,
    ).toBe(false);
    expect((await offrir(lea, 'bebe-2', 2)).statut).toBe(200);
    expect((await offrir(tom, 'bebe-3', 3)).corps).toEqual({ erreur: 'cadeauDejaFait' });
  });

  it('cabane pleine : cabanePleine, le cadeau attend ; ouvert après avoir fait de la place', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const zoe = await creer(m, 'Zoe', fermeAvec(t, bebe(t)));
    const pleins = [1, 2, 3, 4, 5, 6].map((i) => bebe(t, { id: `bebe-${i}`, nom: 'Caramel' }));
    const tom = await creer(m, 'Tom', fermeAvec(t, ...pleins));
    await devenirAmis(m, zoe, tom);
    await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 1,
    });
    const r = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 1 });
    expect([r.statut, r.corps]).toEqual([400, { erreur: 'cabanePleine' }]);
    expect(fermeDe(m, tom).revision).toBe(1);
    expect(
      NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps).cadeaux,
    ).toHaveLength(1);

    // Tom fait de la place (sauvegarde normale), puis ouvre.
    const f = fermeDe(m, tom).donnees as Ferme;
    await appeler(m.app, 'PUT', '/api/ferme', {
      jeton: tom.jeton,
      corps: { ferme: { ...f, cochons: f.cochons.filter((c) => c.id !== 'bebe-6') }, revision: 1 },
    });
    const o = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 2 });
    expect(o.statut).toBe(200);
    const ids = CadeauReponseSchema.parse(o.corps).ferme.cochons.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(8);
  });

  it('ouvrir : révision dépassée → 409, cadeau d’un autre → cadeauImpossible', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'champignon' },
      revision: 1,
    });
    const conflit = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 5 });
    expect(conflit.statut).toBe(409);
    expect(ConflitSchema.parse(conflit.corps).revision).toBe(1);
    const autre = await post(m, zoe, '/api/cadeaux/1/ouvrir', { revision: 2 });
    expect([autre.statut, autre.corps]).toEqual([404, { erreur: 'cadeauImpossible' }]);
    expect((await post(m, tom, '/api/cadeaux/abc/ouvrir', { revision: 1 })).statut).toBe(404);
    expect(m.depot.cadeaux[0]!.ouvertLe).toBeNull();

    m.depot.avantEcritureCadeau = () => {
      fermeDe(m, tom).revision += 1;
      m.depot.avantEcritureCadeau = null;
    };
    const course = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 1 });
    expect(course.statut).toBe(409);
    expect(m.depot.cadeaux[0]!.ouvertLe).toBeNull();

    // Ferme effacée entre la lecture et l'écriture : cadeauImpossible, pas une panne.
    m.depot.avantEcritureCadeau = () => {
      m.depot.fermes.delete(tom.id);
      m.depot.avantEcritureCadeau = null;
    };
    const sansFerme = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 2 });
    expect([sansFerme.statut, sansFerme.corps]).toEqual([400, { erreur: 'cadeauImpossible' }]);
    expect(m.depot.cadeaux[0]!.ouvertLe).toBeNull();
    // Sans ferme du tout : pareil.
    const encore = await post(m, tom, '/api/cadeaux/1/ouvrir', { revision: 2 });
    expect([encore.statut, encore.corps]).toEqual([400, { erreur: 'cadeauImpossible' }]);
  });

  it('un nom douteux n’est jamais envoyé à l’ami', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const zoe = await creer(m, 'Zoe', fermeAvec(t, bebe(t, { nom: 'Merde', nomDonne: true })));
    const tom = await creer(m, 'Tom');
    await devenirAmis(m, zoe, tom);
    await post(m, zoe, `/api/amis/${tom.id}/cadeau`, {
      contenu: { type: 'cochon', cochonId: 'bebe-1' },
      revision: 1,
    });
    const cadeau = NouvellesSchema.parse((await get(m, tom, '/api/amis/nouvelles')).corps)
      .cadeaux[0]!.cadeau;
    expect(cadeau.type === 'cochon' && cadeau.cochon.nom).not.toBe('Merde');
    expect(cadeau.type === 'cochon' && cadeau.cochon.nomDonne).toBeFalsy();
  });
});

describe('visite', () => {
  it('la ferme d’un ami, en lecture seule', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const r = await get(m, tom, `/api/amis/${zoe.id}/ferme`);
    expect(r.statut).toBe(200);
    const visite = FermeAmiSchema.parse(r.corps);
    expect(visite.pseudo).toBe('Zoe');
    expect(visite.ferme.cochons.map((c) => c.id)).toEqual(['popcorn', 'chocolat', 'bebe-1']);
    expect(visite.ferme.cochons.map((c) => c.nom)).toContain('Popcorn');
    expect(fermeDe(m, zoe).revision).toBe(1);
  });

  it('accès à la ferme d’un autre joueur qui n’est pas ami : refusé, rien sur lui', async () => {
    const { m, zoe } = await zoeEtTom();
    const lea = await creer(m, 'Lea');
    await post(m, lea, '/api/amis/demandes', { pseudo: 'Zoe' }); // demande non acceptée
    const r = await get(m, lea, `/api/amis/${zoe.id}/ferme`);
    expect([r.statut, r.corps]).toEqual([403, { erreur: 'pasAmis' }]);
    const inconnu = await get(m, lea, '/api/amis/00000000-0000-4000-8000-000000000000/ferme');
    expect([inconnu.statut, inconnu.corps]).toEqual([403, { erreur: 'pasAmis' }]);
    const soi = await get(m, lea, `/api/amis/${lea.id}/ferme`);
    expect(soi.corps).toEqual({ erreur: 'pasAmis' });
    // Ni la ferme ni le classement d'un non-ami par les autres routes.
    const top = ClassementSchema.parse((await get(m, lea, '/api/amis/classement')).corps);
    expect(top.lignes.map((l) => l.pseudo)).toEqual(['Lea']);
    // Un ancien ami n'y a plus accès.
    const { m: m2, zoe: z2, tom: t2 } = await zoeEtTom();
    await appeler(m2.app, 'DELETE', `/api/amis/${t2.id}`, { jeton: z2.jeton });
    expect((await get(m2, t2, `/api/amis/${z2.id}/ferme`)).statut).toBe(403);
  });

  it('les noms douteux écrits par le jeu sont remplacés en visite', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const zoe = await creer(
      m,
      'Zoe',
      fermeAvec(
        t,
        bebe(t, { nom: 'Va voir ici www', offertPar: 'Merde' }),
        bebe(t, { id: 'bebe-2', nom: 'Noisette' }),
      ),
    );
    const tom = await creer(m, 'Tom');
    await devenirAmis(m, zoe, tom);
    const visite = FermeAmiSchema.parse((await get(m, tom, `/api/amis/${zoe.id}/ferme`)).corps);
    const douteux = visite.ferme.cochons.find((c) => c.id === 'bebe-1')!;
    expect(douteux.nom).not.toBe('Va voir ici www');
    expect(douteux.offertPar).toBeUndefined();
    expect(visite.ferme.cochons.find((c) => c.id === 'bebe-2')!.nom).toBe('Noisette');
  });

  it('en visite, les sauvages des mondes et les voyageurs (et leurs noms) ne partent pas', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const sauvage = { id: 'braise-1', nom: 'Va voir ici www', sexe: 'male', confiance: 1 } as const;
    const zoe = await creer(m, 'Zoe', {
      ...fermeAvec(t),
      voyages: [
        { cochonId: 'b9', nom: 'Va voir ici', type: 'americain', parti: t, carte: 'machu-picchu' },
      ],
      neige: {
        graine: 1,
        prochainGivre: 2,
        givre: [
          {
            id: 'givre-1',
            nom: 'Va voir ici www',
            humeur: 'timide',
            sexe: 'male',
            confiance: 0,
            dernierGeste: null,
          },
        ],
        adoptions: 1,
        adoptionsMajLe: t,
        givreAdoptes: 0,
        poupi: { retrouve: false, confiance: 0, dernierGeste: null },
      },
      mondes: {
        volcan: {
          graine: 1,
          prochain: 2,
          sauvages: [sauvage],
          adoptions: 1,
          adoptionsMajLe: t,
          adoptes: 2,
          heros: { gagne: true, retrouve: true },
        },
      },
    });
    const tom = await creer(m, 'Tom');
    await devenirAmis(m, zoe, tom);
    const r = await get(m, tom, `/api/amis/${zoe.id}/ferme`);
    expect(JSON.stringify(r.corps)).not.toContain('Va voir ici');
    const { volcan } = FermeAmiSchema.parse(r.corps).ferme.mondes!;
    expect(volcan!.sauvages).toEqual([]);
    expect(volcan!.heros.gagne).toBe(true);
  });

  it('en visite, « Cadeau de … » est toujours retiré : pas de pseudo d’un tiers', async () => {
    const m = mondeDeTest();
    const t = m.horloge();
    const zoe = await creer(m, 'Zoe', fermeAvec(t, bebe(t, { offertPar: 'Lea' })));
    const tom = await creer(m, 'Tom');
    await devenirAmis(m, zoe, tom);
    const r = await get(m, tom, `/api/amis/${zoe.id}/ferme`);
    const visite = FermeAmiSchema.parse(r.corps);
    expect(visite.ferme.cochons.every((c) => c.offertPar === undefined)).toBe(true);
    expect(JSON.stringify(r.corps)).not.toContain('Lea');
    // Zoé, elle, garde le nom de son amie sur sa propre ferme.
    expect((fermeDe(m, zoe).donnees as Ferme).cochons[2]?.offertPar).toBe('Lea');
  });
});

describe('classement entre amis', () => {
  const sauver = async (m: Monde, j: Joueur, ferme: Ferme) => {
    const revision = fermeDe(m, j).revision;
    return appeler(m.app, 'PUT', '/api/ferme', { jeton: j.jeton, corps: { ferme, revision } });
  };

  it('PUT /api/ferme retient une progression plafonnée (départ, puis par heure)', async () => {
    const { m, zoe, tom } = await zoeEtTom();
    const { xpDepart, xpParHeure } = AMIS.plafonds;
    const base = fermeDe(m, zoe).donnees as Ferme;
    expect((await sauver(m, zoe, { ...base, xp: xpDepart + 5 * xpParHeure })).statut).toBe(200);
    expect(m.depot.classement.get(zoe.id)?.xp).toBe(xpDepart);

    m.avancer(HEURE / 2);
    await sauver(m, zoe, { ...base, xp: xpDepart + 5 * xpParHeure });
    expect(m.depot.classement.get(zoe.id)?.xp).toBe(xpDepart + xpParHeure / 2);

    // Petites sauvegardes fréquentes : les avances décimales se cumulent.
    for (let i = 0; i < 3; i++) {
      m.avancer(1_234);
      await sauver(m, zoe, { ...base, xp: xpDepart + 5 * xpParHeure });
    }
    expect(m.depot.classement.get(zoe.id)?.xp).toBeCloseTo(
      xpDepart + xpParHeure / 2 + (xpParHeure * 3 * 1_234) / HEURE,
      6,
    );

    // Tom n'a jamais sauvé : niveau 1, 0.
    const top = ClassementSchema.parse((await get(m, tom, '/api/amis/classement')).corps);
    expect(top.lignes).toHaveLength(2);
    expect(top.lignes[0]).toMatchObject({
      pseudo: 'Zoe',
      moi: false,
      xp: xpDepart + xpParHeure / 2 + 1,
    });
    expect(Number.isInteger(top.lignes[0]!.xp)).toBe(true);
    expect(top.lignes[1]).toEqual({
      pseudo: 'Tom',
      avatar: avatarParDefaut(tom.id),
      niveau: 1,
      xp: 0,
      carnet: 0,
      moi: true,
    });
    expect(top.lignes[0]!.niveau).toBeGreaterThan(1);

    const liste = ListeAmisSchema.parse((await get(m, tom, '/api/amis')).corps);
    expect(liste.amis[0]).toMatchObject({ pseudo: 'Zoe', niveau: top.lignes[0]!.niveau });
  });

  it('le carnet retenu ne compte que les vraies pages, plafonné au départ', async () => {
    const { m, zoe } = await zoeEtTom();
    const base = fermeDe(m, zoe).donnees as Ferme;
    const types = { ...base.carnet.types, americain: 2, inventee: 3 } as Ferme['carnet']['types'];
    const r = await sauver(m, zoe, { ...base, carnet: { ...base.carnet, types } });
    expect(r.statut).toBe(200);
    const top = ClassementSchema.parse((await get(m, zoe, '/api/amis/classement')).corps);
    const moi = top.lignes.find((l) => l.moi)!;
    const vraies = scoreClassement(fermeDe(m, zoe).donnees as Ferme).carnet;
    expect(vraies).toBeGreaterThan(0);
    expect(moi.carnet).toBe(Math.min(vraies, AMIS.plafonds.carnetDepart));
  });

  it('une panne du classement ne fait jamais échouer la sauvegarde', async () => {
    const { m, zoe } = await zoeEtTom();
    m.depot.classementEnPanne = true;
    const base = fermeDe(m, zoe).donnees as Ferme;
    const r = await sauver(m, zoe, { ...base, xp: 10 });
    expect(r.statut).toBe(200);
    expect(FermeServeurSchema.parse((await get(m, zoe, '/api/ferme')).corps).ferme?.xp).toBe(10);
  });
});
