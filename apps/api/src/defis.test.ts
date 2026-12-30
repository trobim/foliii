import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { creerFerme } from '@foliii/game-core';
import {
  avancer,
  commencer as garder,
  foinGarde,
  geste,
  niveauDefi,
  PAS,
  VIF,
  type Pose,
} from '@foliii/guard/regles';
import { demonter, eclairer } from '@foliii/machine/regles';
import { choisirCoup, commencer, creerNiveau, jouer } from '@foliii/pop/regles';
import {
  AttenteDefisSchema,
  CreerCompteReponseSchema,
  DefiSchema,
  ListeDefisSchema,
  type CoupsPop,
  type CourseFerme,
  type PassageMetal,
  type TraceTricycle,
} from '@foliii/protocol';
import { commandesRobot, CourseDefi, PAS_DEFI, REGLAGE_DEFI } from '@foliii/game-core/piste';
import { creerSiege } from '@foliii/steam/regles';
import {
  avancer as avancerMetal,
  creerDefi as creerDefiMetal,
  Enregistreur,
  RIEN,
  robot as robotMetal,
  scoreDefi,
} from '@foliii/metal/regles';
import { conclure, creerNiveau as route, jouer as rouler, tracer } from '@foliii/tricycle/regles';
import { appeler, mondeDeTest } from './faux.ts';
import { JUGES } from './juges.ts';

const JOUR = 24 * 60 * 60 * 1000;
/** Un trajet où les `n` premiers clients sont servis. */
const trajet = (n: number, niveau = 1): TraceTricycle => {
  const clients = route(niveau)
    .clients.map((c) => c.s)
    .sort((a, b) => a - b)
    .slice(0, n);
  return Array.from({ length: Math.ceil(clients.at(-1)! / 50) + 1 }, (_, i) => [
    i * 50,
    0,
    clients.filter((s) => s <= i * 50).length,
  ]);
};

async function troisJoueurs() {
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
  const max = await creer('Max', 'GGGG-HHHH-JJJJ');
  const [a, b] = [zoe.id, tom.id].sort() as [string, string];
  m.depot.amities.set(`${a}|${b}`, { a, b, demandeur: a, etat: 'amis' });
  type J = typeof zoe;
  const demander = (qui: J, methode: string, suite: string, corps?: unknown) =>
    appeler(m.app, methode, `/api/defis${suite}`, { jeton: qui.jeton, corps });
  const voir = async (qui: J, ami: J, jeu = 'tricycle') =>
    DefiSchema.parse((await demander(qui, 'GET', `/${jeu}/${ami.id}`)).corps);
  const envoyer = (qui: J, ami: J, resultat: unknown, niveau = 1, jeu = 'tricycle') =>
    demander(qui, 'POST', `/${jeu}/${ami.id}`, { niveau, resultat });
  const repondre = (qui: J, ami: J, numero: number, resultat: unknown, jeu = 'tricycle') =>
    demander(qui, 'POST', `/${jeu}/${ami.id}/reponse`, { numero, resultat });
  const vu = async (qui: J, ami: J) =>
    DefiSchema.parse((await demander(qui, 'POST', `/tricycle/${ami.id}/vu`)).corps);
  const liste = async (qui: J, jeu = 'tricycle') =>
    ListeDefisSchema.parse((await demander(qui, 'GET', `/${jeu}`)).corps).amis;
  const attente = async (qui: J) =>
    AttenteDefisSchema.parse((await demander(qui, 'GET', '')).corps).defis;
  return { ...m, zoe, tom, max, demander, voir, envoyer, repondre, vu, liste, attente };
}

afterEach(() => vi.restoreAllMocks());

describe('un défi', () => {
  it('va, revient, et compte pour le meilleur', async () => {
    const m = await troisJoueurs();
    expect((await m.envoyer(m.zoe, m.tom, trajet(2))).statut).toBe(200);
    expect(await m.liste(m.zoe)).toMatchObject([{ pseudo: 'Tom', etat: 'lui', jours: 3 }]);
    expect(await m.liste(m.tom)).toMatchObject([{ pseudo: 'Zoe', etat: 'moi', score: 2 }]);
    // Seul celui qui répond voit comment l'autre a joué.
    expect((await m.voir(m.zoe, m.tom)).trace).toBeNull();
    const recu = await m.voir(m.tom, m.zoe);
    expect(recu.trace).toEqual(trajet(2));

    const r = await m.repondre(m.tom, m.zoe, recu.numero, trajet(3));
    expect(DefiSchema.parse(r.corps)).toMatchObject({
      etat: 'libre',
      moi: 1,
      lui: 0,
      fin: { moi: 3, lui: 2 },
    });
    expect(await m.voir(m.zoe, m.tom)).toMatchObject({
      etat: 'fini',
      moi: 0,
      lui: 1,
      fin: { moi: 2, lui: 3 },
    });
    expect((await m.vu(m.zoe, m.tom)).etat).toBe('libre');
  });

  it('à égalité, ne donne de point à personne', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    const { corps } = await m.repondre(m.tom, m.zoe, 1, trajet(2));
    expect(corps).toMatchObject({ moi: 0, lui: 0, fin: { moi: 2, lui: 2 } });
  });

  it('garde le résultat à voir quand la revanche part tout de suite', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    await m.repondre(m.tom, m.zoe, 1, trajet(3));
    expect((await m.envoyer(m.tom, m.zoe, trajet(1, 2), 2)).statut).toBe(200);
    expect((await m.voir(m.zoe, m.tom)).etat).toBe('fini');
    expect(await m.vu(m.zoe, m.tom)).toMatchObject({ etat: 'moi', niveau: 2, score: 1 });
  });

  it('s’arrête au bout de trois jours, sans perdant', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    m.avancer(3 * JOUR);
    expect(await m.liste(m.tom)).toMatchObject([{ etat: 'libre', jours: 0, moi: 0, lui: 0 }]);
    expect((await m.repondre(m.tom, m.zoe, 1, trajet(3))).statut).toBe(409);
    expect((await m.envoyer(m.tom, m.zoe, trajet(1))).statut).toBe(200);
  });

  it('reste entre amis', async () => {
    const m = await troisJoueurs();
    expect((await m.envoyer(m.max, m.zoe, trajet(2))).statut).toBe(403);
    expect((await m.demander(m.max, 'GET', `/tricycle/${m.zoe.id}`)).statut).toBe(403);
    expect((await m.envoyer(m.zoe, m.zoe, trajet(2))).statut).toBe(403);
    expect((await m.demander(m.zoe, 'GET', '/cannon')).statut).toBe(404);
  });

  it('ne se compte qu’une fois quand la réponse du serveur s’est perdue', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    expect((await m.envoyer(m.zoe, m.tom, trajet(2))).corps).toMatchObject({ numero: 1 });
    await m.repondre(m.tom, m.zoe, 1, trajet(3));
    expect((await m.repondre(m.tom, m.zoe, 1, trajet(3))).corps).toMatchObject({ moi: 1 });
  });

  it('ne remplace pas celui qui attend déjà', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    expect((await m.envoyer(m.tom, m.zoe, trajet(3))).statut).toBe(409);
    expect((await m.envoyer(m.zoe, m.tom, trajet(3))).statut).toBe(409);
    expect((await m.repondre(m.zoe, m.tom, 1, trajet(3))).statut).toBe(409);
  });

  it('garde un seul des deux défis lancés au même instant', async () => {
    const m = await troisJoueurs();
    m.depot.avantEcritureDefi = () => m.envoyer(m.tom, m.zoe, trajet(1));
    expect((await m.envoyer(m.zoe, m.tom, trajet(2))).statut).toBe(409);
    expect(await m.voir(m.zoe, m.tom)).toMatchObject({ etat: 'moi', score: 1 });
  });

  it('montre qui est dans le jeu en ce moment', async () => {
    const m = await troisJoueurs();
    await m.liste(m.tom);
    expect(await m.liste(m.zoe)).toMatchObject([{ la: true }]);
    expect(await m.liste(m.zoe, 'pop')).toMatchObject([{ la: false }]);
    m.avancer(2 * 60_000);
    expect(await m.liste(m.zoe)).toMatchObject([{ la: false }]);
  });

  it('se voit sur la page des jeux', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, trajet(2));
    expect(await m.attente(m.zoe)).toEqual([]);
    expect(await m.attente(m.tom)).toMatchObject([
      { jeu: 'tricycle', pseudo: 'Zoe', etat: 'moi', score: 2 },
    ]);
    await m.repondre(m.tom, m.zoe, 1, trajet(1));
    expect(await m.attente(m.zoe)).toMatchObject([{ etat: 'fini' }]);
    // La bannière fermée revient pour ce qui arrive ensuite.
    const avant = (await m.attente(m.zoe))[0]!.depuis;
    m.avancer(1000);
    await m.envoyer(m.zoe, m.tom, trajet(2));
    expect((await m.attente(m.tom))[0]!.depuis).toBe(avant + 1000);
  });
});

describe('un casse-tête de Popcorn Machine', () => {
  const casseTete = [
    '......',
    '>..\\..',
    '....#.',
    '#.....',
    'b..p.r',
    '......',
    '..#j..',
    '......',
  ];
  const autre = ['>....\\', 'j..../', ...casseTete.map(() => '......').slice(2)];

  it('résolu, donne le point à celui qui trouve', async () => {
    const m = await troisJoueurs();
    expect((await m.envoyer(m.zoe, m.tom, casseTete, 1, 'machine')).statut).toBe(200);
    const recu = await m.voir(m.tom, m.zoe, 'machine');
    expect(recu).toMatchObject({ etat: 'moi', trace: casseTete });
    const sans = casseTete.map((l) => l.replace('p', '.'));
    expect((await m.repondre(m.tom, m.zoe, 1, sans, 'machine')).statut).toBe(400);
    expect((await m.repondre(m.tom, m.zoe, 1, casseTete, 'machine')).corps).toMatchObject({
      ...{ moi: 1, lui: 0, fin: { moi: 1, lui: 0 } },
    });
    expect(await m.voir(m.zoe, m.tom, 'machine')).toMatchObject({ etat: 'fini', moi: 0, lui: 1 });
  });

  it('abandonné, donne le point à celui qui l’a inventé', async () => {
    const m = await troisJoueurs();
    await m.envoyer(m.zoe, m.tom, casseTete, 1, 'machine');
    expect((await m.repondre(m.tom, m.zoe, 1, null, 'machine')).corps).toMatchObject({
      ...{ moi: 0, lui: 1, fin: { moi: 0, lui: 1 } },
    });
    expect(await m.voir(m.zoe, m.tom, 'machine')).toMatchObject({ etat: 'fini', moi: 1 });
  });

  it('ne part que s’il a une solution, et n’en remplace pas un autre', async () => {
    const m = await troisJoueurs();
    for (const faux of [null, [], ['trop court'], casseTete.map((l) => l.replace('\\', '.'))])
      expect((await m.envoyer(m.zoe, m.tom, faux, 1, 'machine')).statut).toBe(400);
    await m.envoyer(m.zoe, m.tom, casseTete, 1, 'machine');
    expect((await m.envoyer(m.zoe, m.tom, casseTete, 1, 'machine')).statut).toBe(200);
    expect((await m.envoyer(m.zoe, m.tom, autre, 1, 'machine')).statut).toBe(409);
  });
});

it('dans Popcorn Steam, celui qui tient le plus longtemps gagne', async () => {
  const m = await troisJoueurs();
  const releve = (secondes: number) => [...Array<number>(secondes).fill(20), 0];
  expect((await m.envoyer(m.zoe, m.tom, releve(3), 4, 'steam')).statut).toBe(400);
  expect((await m.envoyer(m.zoe, m.tom, releve(141), 4, 'steam')).statut).toBe(200);
  const recu = await m.voir(m.tom, m.zoe, 'steam');
  expect(recu).toMatchObject({ niveau: 4, score: 141 });
  const { corps } = await m.repondre(m.tom, m.zoe, 1, releve(201), 'steam');
  expect(corps).toMatchObject({ moi: 1, lui: 0, fin: { moi: 201, lui: 141 } });
});

/** Un passage de Popcorn Metal, par un robot qui lâche son arme au pas `lache`. */
function passer(heros: 'popcorn' | 'chocolat', niveau: number, lache = Infinity): PassageMetal {
  const m = creerDefiMetal(heros, niveau);
  const film = new Enregistreur();
  while (m.phase === 'jeu') {
    avancerMetal(m, m.t < lache ? robotMetal(m) : { ...RIEN, droite: true });
    film.noter(m);
  }
  return film.conclure(m);
}
it('dans Popcorn Metal, le meilleur score gagne, et un passage impossible ne part pas', async () => {
  const m = await troisJoueurs();
  const [tombe, gagne] = [passer('chocolat', 1, 600), passer('popcorn', 1)];
  for (const faux of [null, [], { ...tombe, gagne: true, vie: 3 }, { ...gagne, t: 100 }])
    expect((await m.envoyer(m.zoe, m.tom, faux, 1, 'metal')).statut).toBe(400);
  expect((await m.envoyer(m.zoe, m.tom, tombe, 1, 'metal')).statut).toBe(200);
  expect(await m.voir(m.tom, m.zoe, 'metal')).toMatchObject({
    niveau: 1,
    score: scoreDefi(tombe),
    trace: tombe,
  });
  const { corps } = await m.repondre(m.tom, m.zoe, 1, gagne, 'metal');
  expect(corps).toMatchObject({ moi: 1, fin: { moi: scoreDefi(gagne), lui: scoreDefi(tombe) } });
});

/** Une course de la ferme, par un robot. */
function courir(niveau: number, robot = true): CourseFerme {
  const c = new CourseDefi(niveau, null);
  while (c.vue.place === null)
    c.avancer(PAS_DEFI, robot ? commandesRobot(c.vue, 'parfait', REGLAGE_DEFI) : {});
  return {
    coureur: { type: 'popcorn', graine: 'bebe-3' },
    gestes: c.gestes.map(([a, b]) => [a, b]),
  };
}

it('dans Popcorn Farm, le plus rapide gagne : le serveur rejoue la course', async () => {
  const m = await troisJoueurs();
  const lente = courir(9, false);
  const rapide = courir(9);
  expect((await m.envoyer(m.zoe, m.tom, lente, 9, 'farm')).statut).toBe(200);
  const recu = await m.voir(m.tom, m.zoe, 'farm');
  expect(recu).toMatchObject({ niveau: 9, trace: lente });
  const { corps } = await m.repondre(m.tom, m.zoe, 1, rapide, 'farm');
  const { fin } = DefiSchema.parse(corps);
  expect(corps).toMatchObject({ moi: 1, lui: 0 });
  expect(fin!.moi).toBeLessThan(fin!.lui);

  // Plus lent, il perd ; à égalité, personne ne marque.
  expect((await m.envoyer(m.zoe, m.tom, rapide, 9, 'farm')).statut).toBe(200);
  expect((await m.repondre(m.tom, m.zoe, 2, lente, 'farm')).corps).toMatchObject({
    moi: 1,
    lui: 1,
  });
  expect((await m.envoyer(m.zoe, m.tom, lente, 9, 'farm')).statut).toBe(200);
  expect((await m.repondre(m.tom, m.zoe, 3, lente, 'farm')).corps).toMatchObject({
    moi: 1,
    lui: 1,
  });
});

it('dans Popcorn Farm, une course fausse est refusée', async () => {
  const m = await troisJoueurs();
  const { coureur, gestes } = courir(9);
  for (const faux of [
    { gestes },
    { coureur, gestes: [...gestes].reverse() },
    { coureur, gestes: [...gestes, [7000, 5]] },
    // Deux couloirs d'un coup.
    { coureur, gestes: [[1, 3], ...gestes] },
    { coureur: { ...coureur, type: 'renard' }, gestes },
    { coureur: { ...coureur, graine: '<b>Coucou</b>' }, gestes },
  ])
    expect((await m.envoyer(m.zoe, m.tom, faux, 9, 'farm')).statut).toBe(400);
});

describe('un résultat impossible est refusé', () => {
  it('dans Popcorn Tricycle', async () => {
    const m = await troisJoueurs();
    const total = route(1).clients.length;
    for (const faux of [
      [],
      'tout',
      [[0, 0, 3]],
      [...trajet(3), [9000, 0, 1]],
      [[900_000, 0, total + 1]],
      // D'un seul bond jusqu'à l'arrivée.
      [[route(1).longueur, 0, total]],
    ])
      expect((await m.envoyer(m.zoe, m.tom, faux)).statut).toBe(400);
  });

  it('dans Popcorn Pop, où le serveur rejoue la partie', async () => {
    const m = await troisJoueurs();
    const coups: CoupsPop = [];
    let p = commencer(creerNiveau(2));
    while (!p.fin) {
      const coup = choisirCoup(p, null)!;
      coups.push(coup);
      p = jouer(p, ...coup, false)!.partie;
    }
    expect((await m.envoyer(m.zoe, m.tom, coups.slice(1), 2, 'pop')).statut).toBe(400);
    expect((await m.envoyer(m.zoe, m.tom, coups.slice(0, -1), 2, 'pop')).statut).toBe(400);
    expect((await m.envoyer(m.zoe, m.tom, coups, 2, 'pop')).statut).toBe(200);
    const recu = await m.voir(m.tom, m.zoe, 'pop');
    expect(recu.score).toBe(p.score);
    expect(recu.trace).toHaveLength(coups.length);
    expect((recu.trace as number[]).at(-1)).toBe(p.score);
  });

  it('mais jamais une vraie partie de Popcorn Tricycle', () => {
    for (const niveau of [1, 4, 9, 25, 80])
      for (const graine of [1, 2]) {
        const trace: TraceTricycle = [];
        const joueur = { vue: 420, reflexe: 0.3, oubli: 0.15, retard: 0.2 };
        const p = rouler(route(niveau), joueur, graine, (q, t) => tracer(trace, q, t));
        const servis = p.clients.filter((c) => c === 'servi').length;
        expect(JUGES.tricycle.juger(niveau, conclure(trace, p))).toMatchObject({ score: servis });
      }
  });

  it('et trop d’envois à la suite attendent un peu', async () => {
    const m = await troisJoueurs();
    for (let i = 0; i < 12; i++)
      expect((await m.envoyer(m.zoe, m.tom, [[0, 0, 3]])).statut).toBe(400);
    expect((await m.envoyer(m.zoe, m.tom, trajet(2))).statut).toBe(429);
    m.avancer(60_000);
    expect((await m.envoyer(m.zoe, m.tom, trajet(2))).statut).toBe(200);
  });
});

it('sans la table des présences, la liste répond quand même', async () => {
  const m = await troisJoueurs();
  vi.spyOn(m.depot, 'noterPresentDefis').mockRejectedValue(new Error('panne'));
  expect(await m.liste(m.zoe)).toMatchObject([{ pseudo: 'Tom', la: false }]);
});

/** Un robot défend le foin ; `sans` : personne ne défend. */
function defendre(attaque: readonly Pose[], niveau = 1, sans = false) {
  const p = garder(niveauDefi(niveau, attaque));
  for (let i = 0; !p.fin; i++) {
    avancer(p, PAS);
    if (!sans && i % 48 === 0) geste(p, VIF);
  }
  return { gestes: p.gestes, foin: foinGarde(p) };
}
const ASSAUT: Pose[] = [
  ['renard', 19],
  ['carotte', 2],
  ['geante', 33],
];

describe('Popcorn Guard : chacun envoie ses attaquants', () => {
  it('va, revient avec l’attaque de l’ami, puis finit', async () => {
    const m = await troisJoueurs();
    const riposte: Pose[] = [['carotte', 18]];
    expect((await m.envoyer(m.zoe, m.tom, { attaque: ASSAUT }, 1, 'guard')).statut).toBe(200);
    expect((await m.voir(m.tom, m.zoe, 'guard')).trace).toEqual({
      attaque: ASSAUT,
      retour: false,
    });
    const { gestes, foin } = defendre(ASSAUT);
    const reponse = { gestes, attaque: riposte };
    const suite = await m.repondre(m.tom, m.zoe, 1, reponse, 'guard');
    expect(suite.corps).toMatchObject({ etat: 'lui', moi: 0, lui: 0, fin: null, trace: null });
    // Renvoyée une deuxième fois, elle ne change rien ; une autre n'est plus attendue.
    expect((await m.repondre(m.tom, m.zoe, 1, reponse, 'guard')).statut).toBe(200);
    const autre = { gestes, attaque: ASSAUT };
    expect((await m.repondre(m.tom, m.zoe, 1, autre, 'guard')).statut).toBe(409);

    const recu = await m.voir(m.zoe, m.tom, 'guard');
    expect(recu).toMatchObject({ etat: 'moi', numero: 1, score: foin });
    expect(recu.trace).toEqual({ attaque: riposte, retour: true });
    // Le deuxième à défendre n'attaque plus.
    const encore = { gestes: [], attaque: riposte };
    expect((await m.repondre(m.zoe, m.tom, 1, encore, 'guard')).statut).toBe(400);
    const fin = await m.repondre(m.zoe, m.tom, 1, { gestes: [] }, 'guard');
    expect(fin.corps).toMatchObject({ etat: 'libre', fin: { numero: 1, moi: 4, lui: foin } });
    expect(await m.voir(m.tom, m.zoe, 'guard')).toMatchObject({
      etat: 'fini',
      fin: { moi: foin, lui: 4 },
    });
  });

  it('refuse une attaque trop chère, une défense inventée ou sans riposte', async () => {
    const m = await troisJoueurs();
    const cher = { attaque: [0, 1, 2, 3, 4, 5].map((c) => ['geante', c]) };
    const double = {
      attaque: [
        ['pot', 3],
        ['pot', 3],
      ],
    };
    for (const faux of [cher, double, { attaque: [] }, { attaque: [['boss', 1]] }, null])
      expect((await m.envoyer(m.zoe, m.tom, faux, 1, 'guard')).statut).toBe(400);
    await m.envoyer(m.zoe, m.tom, { attaque: ASSAUT }, 1, 'guard');
    const { gestes } = defendre(ASSAUT);
    for (const faux of [
      { gestes },
      { gestes, attaque: cher.attaque },
      { gestes: [[0, 1, 5, 0], ...gestes], attaque: ASSAUT },
      { gestes: [[3, 0, 999, 0]], attaque: ASSAUT },
    ])
      expect((await m.repondre(m.tom, m.zoe, 1, faux, 'guard')).statut).toBe(400);
  });
});

/**
 * Ce test casse quand un niveau ou une règle change : augmenter alors `version` dans juges.ts (les
 * défis en cours s'arrêtent sans perdant), puis mettre à jour les nombres.
 */
it('les niveaux et les règles sont ceux de la version des juges', () => {
  const empreinte = (v: unknown) =>
    createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 12);
  const jouee = (numero: number) => {
    let p = commencer(creerNiveau(numero));
    while (!p.fin) p = jouer(p, ...choisirCoup(p, null)!, false)!.partie;
    return [creerNiveau(numero), p.score];
  };
  // Chaque lettre du plateau, et ce que la lumière en fait.
  const invente = ['>..\\.v', '^.R.B.', '#..p.r', '<b.j./', 'v.....', '......', '......', '......'];
  const { plateau, pieces } = demonter(invente);
  expect({
    farm: [
      JUGES.farm.version,
      empreinte([2, 9, 40].map((n) => [courir(n), JUGES.farm.juger(n, courir(n))?.score])),
    ],
    guard: [
      JUGES.guard.version,
      empreinte([1, 2, 9].map((n) => [niveauDefi(n, ASSAUT), defendre(ASSAUT, n)])),
    ],
    machine: [JUGES.machine.version, empreinte([plateau, eclairer(plateau, pieces).rayons])],
    metal: [
      JUGES.metal.version,
      empreinte(
        [1, 6, 25].map((n) => [creerDefiMetal('popcorn', n), scoreDefi(passer('popcorn', n))]),
      ),
    ],
    pop: [JUGES.pop.version, empreinte([2, 14, 30].map(jouee))],
    steam: [JUGES.steam.version, empreinte([2, 9, 40].map(creerSiege))],
    tricycle: [JUGES.tricycle.version, empreinte([1, 6, 40].map(route))],
  }).toEqual({
    farm: [1, 'dede8808fe82'],
    guard: [1, 'a36e77853588'],
    machine: [1, 'fca3563a73b8'],
    metal: [1, '35488ae74a08'],
    pop: [1, '6d6f0057503f'],
    steam: [1, 'a584587871ee'],
    tricycle: [1, '231daf1ff925'],
  });
});
