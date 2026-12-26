import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Parcours J5 « Les copains » : boîte aux lettres, écran Courrier (lettres, fiche d'un ami,
 * classement en podium), offrir, ouvrir un cadeau,
 * visite chez un ami, émojis, classement, et la politique CSP de vercel.json.
 * L'API est simulée par un faux serveur en mémoire par page (formes de packages/protocol/src/amis.ts,
 * codes HTTP de apps/api/src/routes/amis.ts). Aucun réseau réel.
 */

const T0 = 1_800_000_000_000;
const CLE_FERME = 'foliii.ferme.v1';
const CLE_COMPTE = 'foliii.compte.v1';
/** Saute l'accueil et la connexion (voir playwright.config.ts) : `localStorage.clear()` l'efface. */
const CLE_ESSAI = 'foliii.essai.sans-compte';

const MOI = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false };
const LULU = '0a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d';
const TOM = '1a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d';
const MILA = '2a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d';
const SACHA = '3a1b2c3d-4e5f-4a6b-8c7d-9e8f7a6b5c4d';
const QUAND = '2027-01-15T08:00:00.000Z';

/** Corps JSON d'une requête (déjà vérifié par le vrai serveur dans ses propres tests). */
type Corps = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/* ---------- Fermes de test (version 5, comme celles du jeu) ---------- */

interface CochonTest {
  id: string;
  nom: string;
  type: string;
  sexe: 'male' | 'femelle';
  neLe: number;
  parents?: string[];
  offertPar?: string;
}

const cochon = (c: Partial<CochonTest> & { id: string; nom: string }): CochonTest & object => ({
  type: 'americain',
  sexe: 'femelle',
  neLe: T0 - 60_000,
  parents: ['popcorn', 'chocolat'],
  satiete: 85,
  hydratation: 80,
  bonheur: 90,
  dernierCalinLe: 0,
  ...c,
});

const HEROS = [
  cochon({
    id: 'popcorn',
    nom: 'Popcorn',
    type: 'popcorn',
    sexe: 'male',
    neLe: T0,
    parents: undefined,
  }),
  cochon({ id: 'chocolat', nom: 'Chocolat', type: 'chocolat', neLe: T0, parents: undefined }),
];

function fermeDe(cochons: object[], extras: Record<string, unknown> = {}) {
  // Le serveur relit toute ferme avec migrerFerme : ce qu'il renvoie est toujours en v6.
  return {
    version: 6,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 2,
    champignonsMajLe: T0,
    visites: 1,
    cochons,
    carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 10,
    voyages: [],
    pieces: 120,
    xp: 300,
    achats: [],
    villageois: [],
    envie: null,
    quete: { index: 0, progres: 0 },
    marche: {
      graine: 408702976,
      arrivees: 1,
      envies: 1,
      prochaineArriveeLe: T0 + 140_230,
      prochaineEnvieLe: T0 + 189_999,
    },
    disposition: {
      foin: { i: 6, j: 2, rotation: 0 },
      gamelle: { i: 5, j: 2, rotation: 0 },
      biberon: { i: 5, j: 0, rotation: 0 },
      mangeoire: { i: 5, j: 2, rotation: 0 },
      abreuvoir: { i: 5, j: 0, rotation: 0 },
    },
    ...extras,
  };
}

/** Ma ferme : 2 héros, 2 bébés (Biscotte, Pistache) et un adulte sans parents (Grand). */
const maFerme = () =>
  fermeDe([
    ...HEROS,
    cochon({ id: 'bebe-1', nom: 'Biscotte' }),
    cochon({ id: 'bebe-2', nom: 'Pistache', sexe: 'male' }),
    cochon({ id: 'adulte-1', nom: 'Grand', parents: undefined, neLe: T0 - 3_600_000 }),
  ]);

/** Une cabane pleine (8 places au départ) : 2 héros + 6 adultes. */
const fermePleine = () =>
  fermeDe([
    ...HEROS,
    ...[1, 2, 3, 4, 5, 6].map((n) =>
      cochon({
        id: `grand-${n}`,
        nom: `Grand${'abcdef'[n - 1]}`,
        parents: undefined,
        neLe: T0 - 3_600_000,
      }),
    ),
  ]);

const fermeLulu = () =>
  fermeDe(
    [
      ...HEROS,
      cochon({ id: 'bebe-1', nom: 'Caramel', sexe: 'male' }),
      cochon({ id: 'bebe-2', nom: 'Praline' }),
    ],
    { pieces: 340, xp: 900, achats: ['mangeoire'], champignons: 3 },
  );

const CADEAU_NOISETTE = {
  type: 'cochon',
  cochon: {
    nom: 'Noisette',
    type: 'americain',
    sexe: 'femelle',
    ageMs: 30_000,
    satiete: 80,
    hydratation: 80,
    bonheur: 80,
  },
};

/* ---------- Faux serveur des copains ---------- */

interface Options {
  ferme?: object;
  amis?: { id: string; pseudo: string; niveau: number; carnet: number }[];
  demandesRecues?: { id: string; pseudo: string }[];
  demandesEnvoyees?: { id: string; pseudo: string }[];
  cadeaux?: { id: number; dePseudo: string; cadeau: object; creeLe: string }[];
  emojis?: { id: number; dePseudo: string; emoji: string; creeLe: string; lu: boolean }[];
  cadeauDuJourFait?: boolean;
}

class FauxCopains {
  ferme: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  revision = 4;
  amis;
  demandesRecues;
  demandesEnvoyees;
  cadeaux;
  emojis;
  cadeauDuJourFait;
  /** Réponse forcée pour la prochaine route (code d'erreur, statut). */
  refus = new Map<string, [number, string]>();
  appels: { methode: string; chemin: string; corps: Corps | null }[] = [];

  constructor(o: Options = {}) {
    this.ferme = o.ferme ?? maFerme();
    this.amis = o.amis ?? [
      { id: LULU, pseudo: 'Lulu', niveau: 4, carnet: 7 },
      { id: TOM, pseudo: 'Tom', niveau: 2, carnet: 9 },
    ];
    this.demandesRecues = o.demandesRecues ?? [];
    this.demandesEnvoyees = o.demandesEnvoyees ?? [];
    this.cadeaux = o.cadeaux ?? [];
    this.emojis = o.emojis ?? [];
    this.cadeauDuJourFait = o.cadeauDuJourFait ?? false;
  }

  appelsDe(methode: string, motif: RegExp) {
    return this.appels.filter((a) => a.methode === methode && motif.test(a.chemin));
  }

  async installer(page: Page) {
    await page.route('**/api/**', async (route) => {
      const req = route.request();
      const chemin = new URL(req.url()).pathname.replace(/^\/api/, '');
      const corps = req.postData() ? JSON.parse(req.postData()!) : null;
      this.appels.push({ methode: req.method(), chemin, corps });
      const r = this.repondre(req.method(), chemin, corps);
      await route.fulfill({
        status: r[0],
        contentType: 'application/json',
        headers: { 'cache-control': 'no-store' },
        body: JSON.stringify(r[1]),
      });
    });
  }

  private repondre(m: string, chemin: string, corps: Corps | null): [number, unknown] {
    const forcee = this.refus.get(`${m} ${chemin}`);
    if (forcee) return [forcee[0], { erreur: forcee[1] }];
    const ok: [number, unknown] = [200, { ok: true }];

    if (chemin === '/compte/moi') return [200, { joueur: MOI }];
    if (chemin === '/ferme' && m === 'GET')
      return [200, { ferme: this.ferme, revision: this.revision }];
    if (chemin === '/ferme' && m === 'PUT') {
      this.ferme = corps!.ferme;
      this.revision += 1;
      return [200, { revision: this.revision }];
    }
    // Aucun cadeau du jour ouvert : la ferme le demande en arrivant, et n'a rien à donner.
    if (chemin === '/cadeau-jour') return [200, { numero: 0, aOuvrir: true }];
    // Aucun mot ni cadeau de l'admin (demandés en arrivant, comme sur le vrai serveur).
    if (chemin === '/lettres' && m === 'GET') return [200, { lettres: [] }];
    if (chemin === '/amis/nouvelles')
      return [
        200,
        {
          cadeaux: this.cadeaux,
          emojis: this.emojis,
          demandes: this.demandesRecues.length,
          cadeauDuJourFait: this.cadeauDuJourFait,
        },
      ];
    if (chemin === '/amis/classement')
      return [
        200,
        {
          lignes: [
            ...this.amis.map((a) => ({ ...a, xp: a.niveau * 100, moi: false })),
            { pseudo: MOI.pseudo, niveau: 3, xp: 300, carnet: 5, moi: true },
          ],
        },
      ];
    if (chemin === '/amis' && m === 'GET')
      return [
        200,
        {
          amis: this.amis,
          demandesRecues: this.demandesRecues,
          demandesEnvoyees: this.demandesEnvoyees,
        },
      ];
    if (chemin === '/amis/demandes' && m === 'POST') {
      const pseudo = String(corps!.pseudo);
      if (pseudo === 'Inconnu') return [404, { erreur: 'joueurInconnu' }];
      this.demandesEnvoyees.push({ id: TOM, pseudo });
      return ok;
    }
    const accepter = /^\/amis\/demandes\/([^/]+)\/(accepter|refuser)$/.exec(chemin);
    if (accepter && m === 'POST') {
      const d = this.demandesRecues.find((x) => x.id === accepter[1]);
      this.demandesRecues = this.demandesRecues.filter((x) => x.id !== accepter[1]);
      if (d && accepter[2] === 'accepter')
        this.amis.push({ id: d.id, pseudo: d.pseudo, niveau: 1, carnet: 2 });
      return ok;
    }
    if (chemin === '/amis/emojis/lus') return ok;
    if (chemin === '/amis/emojis/vider') return ok;
    const emoji = /^\/amis\/([^/]+)\/emoji$/.exec(chemin);
    if (emoji && m === 'POST') return ok;
    const cadeau = /^\/amis\/([^/]+)\/cadeau$/.exec(chemin);
    if (cadeau && m === 'POST') {
      if (this.cadeauDuJourFait) return [429, { erreur: 'cadeauDejaFait' }];
      if (corps!.revision !== this.revision)
        return [409, { erreur: 'conflit', ferme: this.ferme, revision: this.revision }];
      const c = corps!.contenu;
      if (c.type === 'cochon')
        this.ferme = {
          ...this.ferme,
          cochons: this.ferme.cochons.filter((x: { id: string }) => x.id !== c.cochonId),
        };
      else this.ferme = { ...this.ferme, champignons: this.ferme.champignons - 1 };
      this.revision += 1;
      this.cadeauDuJourFait = true;
      return [200, { ferme: this.ferme, revision: this.revision }];
    }
    const ouvrir = /^\/cadeaux\/([^/]+)\/ouvrir$/.exec(chemin);
    if (ouvrir && m === 'POST') {
      const k = this.cadeaux.find((x) => String(x.id) === ouvrir[1]);
      if (!k) return [404, { erreur: 'cadeauImpossible' }];
      if (corps!.revision !== this.revision)
        return [409, { erreur: 'conflit', ferme: this.ferme, revision: this.revision }];
      const c = k.cadeau as { type: string; cochon?: { nom: string } };
      if (c.type === 'cochon') {
        if (this.ferme.cochons.length >= 8) return [400, { erreur: 'cabanePleine' }];
        this.ferme = {
          ...this.ferme,
          prochainId: this.ferme.prochainId + 1,
          cochons: [
            ...this.ferme.cochons,
            cochon({
              id: `bebe-${this.ferme.prochainId}`,
              nom: c.cochon!.nom,
              neLe: T0 + 30_000,
              parents: [`ami:${k.id}:a`, `ami:${k.id}:b`],
              offertPar: k.dePseudo,
            }),
          ],
        };
      } else {
        this.ferme = { ...this.ferme, champignons: this.ferme.champignons + 1 };
      }
      this.cadeaux = this.cadeaux.filter((x) => x.id !== k.id);
      this.revision += 1;
      return [200, { ferme: this.ferme, revision: this.revision }];
    }
    const visite = /^\/amis\/([^/]+)\/ferme$/.exec(chemin);
    if (visite && m === 'GET') {
      const ami = this.amis.find((a) => a.id === visite[1]);
      return ami ? [200, { pseudo: ami.pseudo, ferme: fermeLulu() }] : [403, { erreur: 'pasAmis' }];
    }
    const retirer = /^\/amis\/([^/]+)$/.exec(chemin);
    if (retirer && m === 'DELETE') {
      this.amis = this.amis.filter((a) => a.id !== retirer[1]);
      return ok;
    }
    return [404, { erreur: 'interne' }];
  }
}

/* ---------- Gestes et lectures ---------- */

const bouton = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
const carte = (page: Page, nom: string) => page.getByRole('dialog', { name: nom });
const cactus = (page: Page) => page.getByRole('status', { name: 'Le cactus' });
const reaction = (page: Page) => page.getByRole('status', { name: 'Réaction' });
const boite = (page: Page) => page.locator('.jeton-boite button');

/** Monte le jeu : ferme locale, compte connecté (ou non), horloge figée, faux serveur. */
async function monter(page: Page, serveur: FauxCopains | null, ferme?: object) {
  const local = ferme ?? serveur?.ferme ?? maFerme();
  await page.clock.setFixedTime(T0 + 60_000);
  await page.addInitScript(
    ([cleFerme, cleCompte, cleEssai, f, joueur, connecte]) => {
      // Une seule fois par onglet : un rechargement ne doit pas écraser la partie.
      if (sessionStorage.getItem('monte')) return;
      sessionStorage.setItem('monte', '1');
      localStorage.clear();
      localStorage.setItem(cleEssai as string, '1');
      // Coupe le tutoriel : la carte de proposition d'une ferme ancienne masquerait la scène.
      localStorage.setItem('foliii.essai.sans-tuto', '1');
      localStorage.setItem(cleFerme as string, f as string);
      if (connecte) {
        localStorage.setItem(
          cleCompte as string,
          JSON.stringify({
            session: { accessToken: 'a', refreshToken: 'r', expireLe: 9e15 },
            joueur,
            revision: 4,
            enAttente: false,
          }),
        );
      }
    },
    [CLE_FERME, CLE_COMPTE, CLE_ESSAI, JSON.stringify(local), MOI, serveur !== null],
  );
  if (serveur) await serveur.installer(page);
  await page.goto('/farm/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(bouton(page, 'Popcorn')).toBeAttached();
}

/** La boîte aux lettres se touche dans la scène ; au clavier, son bouton caché fait la même chose. */
async function ouvrirBoite(page: Page) {
  const b = boite(page);
  await b.focus();
  await b.press('Enter');
}

/** Ouvre l'écran Courrier (vue des lettres). */
async function ouvrirCourrier(page: Page) {
  await ouvrirBoite(page);
  const c = carte(page, 'Courrier');
  await expect(c).toBeVisible();
  await expect(c).toHaveAttribute('data-vue', 'lettres');
  return c;
}

/** Le rond d'un ami en haut du courrier (son nom accessible peut dire « Lulu, du neuf ! »). */
const rondAmi = (page: Page, pseudo: string) =>
  carte(page, 'Courrier')
    .getByRole('list', { name: 'Tes amis' })
    .getByRole('button', { name: new RegExp(`^${pseudo}(,|$)`) });

/** Ouvre le courrier puis la fiche d'un ami. */
async function ouvrirFiche(page: Page, pseudo: string) {
  const c = await ouvrirCourrier(page);
  await rondAmi(page, pseudo).click();
  await expect(c).toHaveAttribute('data-vue', 'ami');
  await expect(c.getByRole('heading', { name: pseudo, exact: true })).toBeVisible();
  return c;
}

/** Ouvre le courrier puis le classement. */
async function ouvrirClassement(page: Page) {
  const c = await ouvrirCourrier(page);
  await c.getByRole('button', { name: 'Classement', exact: true }).click();
  await expect(c).toHaveAttribute('data-vue', 'classement');
  return c;
}

const lireFermeLocale = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE_FERME);

const ids = (f: { cochons: { id: string }[] } | null) => (f?.cochons ?? []).map((c) => c.id).sort();

/* ---------- Parcours ---------- */

test.describe('Les copains', () => {
  test('sans compte, toucher la boîte aux lettres ouvre « Crée un compte », bouton Compte', async ({
    page,
  }) => {
    const serveur = new FauxCopains();
    await serveur.installer(page);
    await monter(page, null);
    await ouvrirBoite(page);
    const petite = carte(page, 'La boîte aux lettres');
    await expect(petite).toBeVisible();
    await expect(petite).toContainText('Crée un compte pour jouer avec tes copains !');
    await expect(carte(page, 'Courrier')).toHaveCount(0);
    await petite.getByRole('button', { name: 'Compte', exact: true }).click();
    await expect(carte(page, 'Ton compte')).toBeVisible();
    // Sans compte, le jeu ne parle jamais à l'API des copains.
    expect(serveur.appels.filter((a) => a.chemin.startsWith('/amis'))).toEqual([]);
  });

  test('la notification d’un ami ouvre le Courrier', async ({ page }) => {
    const serveur = new FauxCopains();
    await serveur.installer(page);
    await monter(page, serveur);
    await page.evaluate(() => (location.hash = '#courrier'));
    await expect(carte(page, 'Courrier')).toHaveAttribute('data-vue', 'lettres');
    expect(new URL(page.url()).hash).toBe('');
  });

  test('le bouton Courrier (coin bas gauche) : sans compte, la petite carte ; pas de pastille', async ({
    page,
  }) => {
    await monter(page, null);
    const courrier = page.getByRole('button', { name: 'Courrier', exact: true });
    await expect(courrier).toBeVisible();
    await expect(page.getByTestId('pastille-courrier')).toHaveCount(0);
    await courrier.click();
    await expect(carte(page, 'La boîte aux lettres')).toBeVisible();
  });

  test('le bouton Courrier compte ce qui est à lire et ouvre les lettres (cadeau, demande, dessin)', async ({
    page,
  }) => {
    await monter(
      page,
      new FauxCopains({
        cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
        demandesRecues: [{ id: MILA, pseudo: 'Mila' }],
        emojis: [{ id: 5, dePseudo: 'Tom', emoji: 'coeur', creeLe: QUAND, lu: false }],
      }),
    );
    await expect(page.getByTestId('pastille-courrier')).toHaveText('3');
    await page.getByRole('button', { name: 'Courrier : 3 à lire' }).click();
    const c = carte(page, 'Courrier');
    await expect(c).toHaveAttribute('data-vue', 'lettres');
    await expect(c.getByRole('heading', { name: 'Courrier', exact: true })).toBeVisible();
    const lettres = c.getByRole('list', { name: 'Tes lettres' });
    await expect(lettres.getByRole('listitem')).toHaveCount(3);
    await expect(lettres).toContainText('Mila veut être ton ami');
    await expect(lettres).toContainText('Lulu t’offre Noisette !');
    await expect(lettres.getByRole('listitem', { name: 'Tom t’envoie Cœur' })).toBeVisible();
    // Lulu (cadeau) et Tom (dessin) ont un point sur leur rond.
    await expect(rondAmi(page, 'Lulu')).toHaveAccessibleName('Lulu, du neuf !');
    await expect(rondAmi(page, 'Tom')).toHaveAccessibleName('Tom, du neuf !');
    // La croix ferme, le jeu reprend.
    await c.getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(c).toHaveCount(0);
  });

  test('sans compte, la petite carte se ferme et la partie continue', async ({ page }) => {
    await monter(page, null);
    await ouvrirBoite(page);
    await expect(carte(page, 'La boîte aux lettres')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(carte(page, 'La boîte aux lettres')).toHaveCount(0);
    await expect(bouton(page, 'Popcorn')).toBeAttached();
  });

  test('le drapeau se lève quand il y a du nouveau, retombe quand la boîte est vide', async ({
    page,
  }) => {
    const calme = new FauxCopains();
    await monter(page, calme);
    await expect(boite(page)).toHaveText('La boîte aux lettres');
    await ouvrirCourrier(page);
    await expect(
      page.getByText('Pas de lettre aujourd’hui. Le facteur fait sa tournée !'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Vider', exact: true })).toHaveCount(0);
  });

  test('le drapeau est levé avec un cadeau, une demande ou un dessin', async ({
    browser,
  }, info) => {
    const cas: Options[] = [
      { cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }] },
      { demandesRecues: [{ id: MILA, pseudo: 'Mila' }] },
      { emojis: [{ id: 5, dePseudo: 'Tom', emoji: 'coeur', creeLe: QUAND, lu: false }] },
    ];
    for (const o of cas) {
      const contexte = await browser.newContext({ ...info.project.use });
      const page = await contexte.newPage();
      await monter(page, new FauxCopains(o));
      await expect(boite(page)).toHaveText('Du nouveau dans la boîte aux lettres !');
      await contexte.close();
    }
  });

  test('ajouter un ami par pseudo : le « + », demande envoyée, rond grisé, pseudo inconnu refusé', async ({
    page,
  }) => {
    const serveur = new FauxCopains({ amis: [] });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await expect(c).toContainText('Pas encore de copains');
    const plus = c.getByRole('list', { name: 'Tes amis' }).getByRole('button', { name: 'Ajouter' });
    await expect(plus).toHaveAttribute('aria-expanded', 'false');
    await plus.click();
    await expect(plus).toHaveAttribute('aria-expanded', 'true');
    const champ = c.getByLabel(/Pseudo de ton copain/);
    await expect(champ).toBeFocused();
    await expect(c.locator('form')).toContainText('0/30 amis');
    const ajouter = c.locator('form').getByRole('button', { name: 'Ajouter', exact: true });
    await expect(ajouter).toBeDisabled();

    await champ.fill('Inconnu');
    await ajouter.click();
    await expect(c.getByText('Pseudo inconnu. Vérifie chaque lettre !')).toBeVisible();

    await champ.fill('Sacha');
    await ajouter.click();
    await expect(c.getByText('Demande envoyée à Sacha !')).toBeVisible();
    await expect(c.getByRole('listitem', { name: 'Sacha n’a pas encore répondu' })).toBeVisible();
    expect(serveur.appelsDe('POST', /^\/amis\/demandes$/).map((a) => a.corps)).toEqual([
      { pseudo: 'Inconnu' },
      { pseudo: 'Sacha' },
    ]);
    await expect(champ).toHaveValue('');
  });

  test('accepter une demande d’ami : « Oui », puis son rond apparaît', async ({ page }) => {
    const serveur = new FauxCopains({
      amis: [],
      demandesRecues: [{ id: MILA, pseudo: 'Mila' }],
    });
    await monter(page, serveur);
    await expect(boite(page)).toHaveText('Du nouveau dans la boîte aux lettres !');
    const c = await ouvrirCourrier(page);
    await expect(c.getByText('Mila veut être ton ami')).toBeVisible();
    await c.getByRole('button', { name: 'Oui', exact: true }).click();
    await expect(c.getByText('Mila et toi, vous êtes amis !')).toBeVisible();
    expect(serveur.appelsDe('POST', new RegExp(`/amis/demandes/${MILA}/accepter`))).toHaveLength(1);
    await expect(rondAmi(page, 'Mila')).toBeVisible();
    await expect(c.getByText('Pas encore de copains')).toHaveCount(0);
    await expect(c.getByText('Mila veut être ton ami')).toHaveCount(0);
  });

  test('refuser une demande d’ami : « Non », rien ne s’ajoute', async ({ page }) => {
    const serveur = new FauxCopains({
      amis: [],
      demandesRecues: [{ id: MILA, pseudo: 'Mila' }],
    });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await c.getByRole('button', { name: 'Non', exact: true }).click();
    await expect(c.getByText('Demande refusée. Pas de souci !')).toBeVisible();
    await expect(rondAmi(page, 'Mila')).toHaveCount(0);
  });

  test('la fiche d’un ami : Niv., pages, Visiter, Offrir, Dessin ; la flèche revient aux lettres', async ({
    page,
  }) => {
    await monter(
      page,
      new FauxCopains({
        emojis: [{ id: 7, dePseudo: 'Lulu', emoji: 'rire', creeLe: QUAND, lu: true }],
      }),
    );
    const c = await ouvrirFiche(page, 'Lulu');
    await expect(c).toContainText('Niv. 4');
    await expect(c).toContainText('7 pages');
    for (const b of ['Visiter', 'Offrir', 'Dessin', 'Retirer'])
      await expect(c.getByRole('button', { name: b, exact: true })).toBeVisible();
    await expect(c.getByText('Dernier dessin de Lulu')).toBeVisible();
    await expect(c.getByRole('button', { name: 'Classement', exact: true })).toHaveCount(0);
    await c.getByRole('button', { name: 'Retour', exact: true }).click();
    await expect(c).toHaveAttribute('data-vue', 'lettres');
    // Échap ferme tout le courrier, même depuis une fiche.
    await rondAmi(page, 'Tom').click();
    await expect(c).toHaveAttribute('data-vue', 'ami');
    await page.keyboard.press('Escape');
    await expect(carte(page, 'Courrier')).toHaveCount(0);
  });

  test('offrir un bébé : Popcorn, Chocolat et les adultes ne sont jamais proposés', async ({
    page,
  }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    const choix = carte(page, 'Offrir à Lulu');
    await expect(choix).toBeVisible();
    const noms = choix.locator('.offrir-nom');
    await expect(noms.filter({ hasText: 'Biscotte' })).toHaveCount(1);
    await expect(noms.filter({ hasText: 'Pistache' })).toHaveCount(1);
    await expect(noms.filter({ hasText: 'Champignon' })).toHaveCount(1);
    for (const interdit of ['Popcorn', 'Chocolat', 'Grand']) {
      await expect(noms.filter({ hasText: interdit })).toHaveCount(0);
    }
    await expect(c).toBeHidden();

    // « Non » : retour à la liste, rien n'est parti.
    await choix.locator('.offrir-choix', { hasText: 'Biscotte' }).click();
    const question = carte(page, 'Offrir Biscotte à Lulu ?');
    await expect(question).toBeVisible();
    await question.getByRole('button', { name: 'Non', exact: true }).click();
    await expect(choix).toBeVisible();
    expect(serveur.appelsDe('POST', /cadeau$/)).toHaveLength(0);

    // « Oui » : le bébé part.
    await choix.locator('.offrir-choix', { hasText: 'Biscotte' }).click();
    await carte(page, 'Offrir Biscotte à Lulu ?')
      .getByRole('button', { name: 'Oui', exact: true })
      .click();
    await expect(cactus(page)).toContainText('Biscotte part chez Lulu !');
    await expect(carte(page, 'Courrier')).toHaveCount(0);
    const envois = serveur.appelsDe('POST', new RegExp(`/amis/${LULU}/cadeau$`));
    expect(envois).toHaveLength(1);
    expect(envois[0]!.corps).toMatchObject({ contenu: { type: 'cochon', cochonId: 'bebe-1' } });
    await expect(bouton(page, 'Biscotte')).toHaveCount(0);
    await expect(bouton(page, 'Pistache')).toBeAttached();
    await expect.poll(async () => ids(await lireFermeLocale(page))).not.toContain('bebe-1');
  });

  test('offrir : Échap sur le choix revient à la fiche de l’ami', async ({ page }) => {
    await monter(page, new FauxCopains());
    const c = await ouvrirFiche(page, 'Tom');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await expect(carte(page, 'Offrir à Tom')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(carte(page, 'Offrir à Tom')).toHaveCount(0);
    await expect(c).toHaveAttribute('data-vue', 'ami');
    await expect(c.getByRole('heading', { name: 'Tom', exact: true })).toBeVisible();
    // La croix, elle, ferme tout : retour à la ferme.
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await carte(page, 'Offrir à Tom').getByRole('button', { name: 'Fermer' }).click();
    await expect(carte(page, 'Offrir à Tom')).toHaveCount(0);
    await expect(c).toHaveCount(0);
    await expect(boite(page)).toBeAttached();
  });

  test('offrir un champignon : confirmation puis stock moins un', async ({ page }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Tom');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await carte(page, 'Offrir à Tom').locator('.offrir-choix', { hasText: 'Champignon' }).click();
    await carte(page, 'Offrir un champignon à Tom ?')
      .getByRole('button', { name: 'Oui', exact: true })
      .click();
    await expect(cactus(page)).toContainText('Un champignon file chez Tom !');
    expect(serveur.appelsDe('POST', new RegExp(`/amis/${TOM}/cadeau$`))[0]!.corps).toMatchObject({
      contenu: { type: 'champignon' },
    });
    expect(serveur.ferme.champignons).toBe(1);
  });

  test('un cadeau par jour : le second essai dit « reviens demain », sans rien envoyer', async ({
    page,
  }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    let c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await carte(page, 'Offrir à Lulu').locator('.offrir-choix', { hasText: 'Pistache' }).click();
    await carte(page, 'Offrir Pistache à Lulu ?')
      .getByRole('button', { name: 'Oui', exact: true })
      .click();
    await expect(cactus(page)).toContainText('Pistache part chez Lulu !');
    expect(serveur.cadeauDuJourFait).toBe(true);

    c = await ouvrirFiche(page, 'Tom');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await expect(c.getByText('Un cadeau par jour : reviens demain !')).toBeVisible();
    await expect(carte(page, 'Offrir à Tom')).toHaveCount(0);
    expect(serveur.appelsDe('POST', /cadeau$/)).toHaveLength(1);
  });

  test('un cadeau par jour : si le serveur refuse quand même, le message s’affiche', async ({
    page,
  }) => {
    // Le jeu croit qu'il peut offrir (relève en retard), le serveur dit non.
    const serveur = new FauxCopains();
    serveur.refus.set(`POST /amis/${LULU}/cadeau`, [429, 'cadeauDejaFait']);
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    const choix = carte(page, 'Offrir à Lulu');
    await choix.locator('.offrir-choix', { hasText: 'Biscotte' }).click();
    await carte(page, 'Offrir Biscotte à Lulu ?')
      .getByRole('button', { name: 'Oui', exact: true })
      .click();
    await expect(page.getByText('Un cadeau par jour : reviens demain !')).toBeVisible();
    // Le bébé est toujours là.
    expect(ids(await lireFermeLocale(page))).toContain('bebe-1');
  });

  test('ouvrir un cadeau reçu : le bébé arrive, sa fiche dit « Cadeau de Lulu »', async ({
    page,
  }) => {
    const serveur = new FauxCopains({
      cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
    });
    await monter(page, serveur);
    await expect(bouton(page, 'Noisette')).toHaveCount(0);
    await expect(boite(page)).toHaveText('Du nouveau dans la boîte aux lettres !');
    const c = await ouvrirCourrier(page);
    await expect(c.getByText('Lulu t’offre Noisette !')).toBeVisible();
    await c.getByRole('button', { name: 'Ouvrir', exact: true }).click();
    await expect(cactus(page)).toContainText('Noisette arrive dans ta cabane !');
    expect(serveur.appelsDe('POST', /^\/cadeaux\/12\/ouvrir$/)).toHaveLength(1);
    await expect(carte(page, 'Courrier')).toHaveCount(0);
    await expect(bouton(page, 'Noisette')).toBeAttached();
    await expect.poll(async () => ids(await lireFermeLocale(page))).toContain('bebe-10');
    // Le drapeau est retombé.
    await expect(boite(page)).toHaveText('La boîte aux lettres');

    // Sa fiche.
    const noisette = bouton(page, 'Noisette');
    await noisette.focus();
    await noisette.press('Enter');
    await expect(page.getByText('Cadeau de Lulu', { exact: true })).toBeVisible();
  });

  test('ouvrir un cadeau champignon : +1 au stock', async ({ page }) => {
    const serveur = new FauxCopains({
      cadeaux: [{ id: 13, dePseudo: 'Tom', cadeau: { type: 'champignon' }, creeLe: QUAND }],
    });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await expect(c.getByText('Tom t’offre un champignon !')).toBeVisible();
    await c.getByRole('button', { name: 'Ouvrir', exact: true }).click();
    await expect(cactus(page)).toContainText('+1 champignon. Merci Tom !');
    await expect.poll(async () => (await lireFermeLocale(page)).champignons).toBe(3);
  });

  test('cabane pleine : « Fais de la place », le cadeau attend dans la boîte', async ({ page }) => {
    const serveur = new FauxCopains({
      ferme: fermePleine(),
      cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
    });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await c.getByRole('button', { name: 'Ouvrir', exact: true }).click();
    await expect(c.getByText('Fais de la place dans la cabane d’abord !')).toBeVisible();
    // Le cadeau est toujours là, rien n'a changé, l'écran reste utilisable.
    await expect(c.getByText('Lulu t’offre Noisette !')).toBeVisible();
    await expect(c.getByRole('button', { name: 'Ouvrir', exact: true })).toBeEnabled();
    await expect(bouton(page, 'Noisette')).toHaveCount(0);
    expect(ids(await lireFermeLocale(page))).toHaveLength(8);
  });

  test('visiter la ferme d’un ami : bandeau « Chez Lulu », aucun PUT /api/ferme, Retour', async ({
    page,
  }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    await expect(boite(page)).toBeAttached();
    const avant = await lireFermeLocale(page);
    const c = await ouvrirFiche(page, 'Lulu');
    // Laisse passer les sauvegardes déjà en route avant de compter.
    await page.waitForTimeout(500);
    const putsAvant = serveur.appelsDe('PUT', /^\/ferme$/).length;

    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    const bandeau = page.getByRole('region', { name: 'Chez Lulu' });
    await expect(bandeau).toBeVisible();
    await expect(c).toHaveCount(0);
    expect(serveur.appelsDe('GET', new RegExp(`^/amis/${LULU}/ferme$`))).toHaveLength(1);
    // Ses cochons d'Inde sont dans la scène, les miens aussi (au clavier).
    await expect(bandeau.getByRole('button', { name: 'Retour', exact: true })).toBeVisible();
    // La flèche en haut, les dessins en bas : la ferme de Lulu est libre au milieu.
    const hauteur = page.viewportSize()!.height;
    const dessins = await bandeau.getByRole('group').boundingBox();
    const fleche = await bandeau.getByRole('button', { name: 'Retour', exact: true }).boundingBox();
    expect(fleche!.y).toBeLessThan(40);
    expect(dessins!.y).toBeGreaterThan(hauteur * 0.7);
    // Aucun menu de soin, de cabane ni de nid ne s'ouvre en visite.
    await expect(page.locator('.menu-cochon, .menu-nid, .menu-cabane')).toHaveCount(0);
    await page.waitForTimeout(1500);

    // Un dessin pour Lulu.
    await bandeau
      .getByRole('group', { name: 'Laisser un dessin à Lulu' })
      .getByRole('button', { name: 'Waouh', exact: true })
      .click();
    await expect(reaction(page)).toContainText('Lulu trouvera ton dessin !');
    expect(serveur.appelsDe('POST', new RegExp(`/amis/${LULU}/emoji$`))[0]!.corps).toEqual({
      emoji: 'waouh',
    });

    await bandeau.getByRole('button', { name: 'Retour', exact: true }).click();
    await expect(bandeau).toHaveCount(0);
    await expect(bouton(page, 'Biscotte')).toBeAttached();
    await page.waitForTimeout(1500);

    // Rien de la ferme de Lulu n'a été écrit, ni sur le serveur, ni sur l'appareil.
    expect(serveur.appelsDe('PUT', /^\/ferme$/)).toHaveLength(putsAvant);
    expect(ids(await lireFermeLocale(page))).toEqual(ids(avant));
    expect((await lireFermeLocale(page)).pieces).toBe((avant as { pieces: number }).pieces);
    expect(serveur.ferme.pieces).toBe(120);
  });

  test('visite : le bouton Echap / Retour ramène à ma ferme, mes coins reviennent', async ({
    page,
  }) => {
    await monter(page, new FauxCopains());
    const c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toHaveCount(0);
    await expect(boite(page)).toBeAttached();
  });

  test('visiter un ami disparu (403) : message, retour à ma ferme', async ({ page }) => {
    const serveur = new FauxCopains();
    serveur.refus.set(`GET /amis/${LULU}/ferme`, [403, 'pasAmis']);
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toHaveCount(0);
    await expect(page.getByText('Vous n’êtes pas (encore) amis.')).toBeVisible();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
  });

  test('envoyer un dessin depuis la fiche, puis la limite du jour', async ({ page }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Lulu');
    const dessin = c.getByRole('button', { name: 'Dessin', exact: true });
    const rangee = c.getByRole('group', { name: 'Envoyer un dessin à Lulu' });
    await expect(rangee).toHaveCount(0);
    await dessin.click();
    await expect(dessin).toHaveAttribute('aria-expanded', 'true');
    // 6 dessins, tous maison.
    await expect(rangee.getByRole('button')).toHaveCount(6);
    await rangee.getByRole('button', { name: 'Cœur', exact: true }).click();
    await expect(c.getByText('Dessin envoyé à Lulu !')).toBeVisible();
    // Envoyé : la rangée se referme.
    await expect(rangee).toHaveCount(0);
    expect(serveur.appelsDe('POST', new RegExp(`/amis/${LULU}/emoji$`))[0]!.corps).toEqual({
      emoji: 'coeur',
    });
    serveur.refus.set(`POST /amis/${LULU}/emoji`, [429, 'tropDEmojis']);
    await dessin.click();
    await rangee.getByRole('button', { name: 'Rire', exact: true }).click();
    await expect(c.getByText('30 dessins aujourd’hui, c’est le max. À demain !')).toBeVisible();
    await expect(rangee).toBeVisible();
  });

  test('dessins reçus : une lettre avec le dessin en grand, marqués lus', async ({ page }) => {
    const serveur = new FauxCopains({
      emojis: [{ id: 6, dePseudo: 'Lulu', emoji: 'waouh', creeLe: QUAND, lu: false }],
    });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await expect(c.getByRole('listitem', { name: 'Lulu t’envoie Waouh' })).toBeVisible();
    await expect(c.getByText('Lulu t’envoie un dessin !')).toBeVisible();
    await expect
      .poll(() => serveur.appelsDe('POST', /^\/amis\/emojis\/lus$/).map((a) => a.corps))
      .toEqual([{ ids: [6] }]);
  });

  test('« Vider » range les dessins déjà vus', async ({ page }) => {
    const serveur = new FauxCopains({
      emojis: [{ id: 8, dePseudo: 'Tom', emoji: 'bravo', creeLe: QUAND, lu: true }],
    });
    await monter(page, serveur);
    const c = await ouvrirCourrier(page);
    await c.getByRole('button', { name: 'Vider', exact: true }).click();
    await expect(c.getByText('Dessins déjà vus rangés !')).toBeVisible();
    expect(serveur.appelsDe('POST', /^\/amis\/emojis\/vider$/)).toHaveLength(1);
  });

  test('retirer un ami : confirmation « Oui » / « Non », retour aux lettres', async ({ page }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Tom');
    await c.getByRole('button', { name: 'Retirer', exact: true }).click();
    await expect(c.getByText('Retirer Tom de tes amis ?')).toBeVisible();
    await c.getByRole('button', { name: 'Non', exact: true }).click();
    await expect(c.getByText('Retirer Tom de tes amis ?')).toHaveCount(0);
    expect(serveur.appelsDe('DELETE', /^\/amis\//)).toHaveLength(0);
    await c.getByRole('button', { name: 'Retirer', exact: true }).click();
    await c.getByRole('button', { name: 'Oui', exact: true }).click();
    await expect(c.getByText('Tom n’est plus dans ta liste.')).toBeVisible();
    await expect(c).toHaveAttribute('data-vue', 'lettres');
    await expect(rondAmi(page, 'Tom')).toHaveCount(0);
    await expect(rondAmi(page, 'Lulu')).toBeVisible();
  });

  test('classement : podium (2e à gauche, 1er au milieu, 3e à droite), « Toi », « Niveau » et « Carnet » trient', async ({
    page,
  }) => {
    await monter(page, new FauxCopains());
    const c = await ouvrirClassement(page);
    await expect(c.getByRole('heading', { name: 'Classement', exact: true })).toBeVisible();
    const podium = c.getByRole('list', { name: 'Classement' });
    const places = podium.locator('.podium-place');
    await expect(places).toHaveCount(3);
    // Par niveau : Lulu (4), Zoe (3), Tom (2).
    await expect(places.locator('.podium-pseudo')).toContainText(['Lulu', 'Zoe', 'Tom']);
    const x = async (rang: number) =>
      (await podium.locator(`[data-rang="${rang}"]`).boundingBox())!.x;
    expect(await x(2)).toBeLessThan(await x(1));
    expect(await x(1)).toBeLessThan(await x(3));
    const moi = podium.locator('.podium-place.moi');
    await expect(moi).toHaveCount(1);
    await expect(moi).toContainText('Zoe');
    await expect(moi).toContainText('Toi');
    await expect(moi).toContainText('Niv. 3');
    await expect(c.locator('.top-ligne')).toHaveCount(0);

    // Par carnet : Tom (9 pages), Lulu (7), Zoe (5). Ma place reste marquée.
    await c.getByRole('button', { name: 'Carnet', exact: true }).click();
    await expect(c.getByRole('button', { name: 'Carnet', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(places.locator('.podium-pseudo')).toContainText(['Tom', 'Lulu', 'Zoe']);
    await expect(podium.locator('.podium-place.moi')).toContainText('5 pages');

    // La flèche revient aux lettres.
    await c.getByRole('button', { name: 'Retour', exact: true }).click();
    await expect(c).toHaveAttribute('data-vue', 'lettres');
  });

  test('classement à 5 : 3 marches, puis les lignes 4 et 5', async ({ page }) => {
    await monter(
      page,
      new FauxCopains({
        amis: [
          { id: LULU, pseudo: 'Lulu', niveau: 4, carnet: 7 },
          { id: TOM, pseudo: 'Tom', niveau: 2, carnet: 9 },
          { id: MILA, pseudo: 'Mila', niveau: 1, carnet: 2 },
          { id: SACHA, pseudo: 'Sacha', niveau: 5, carnet: 1 },
        ],
      }),
    );
    const c = await ouvrirClassement(page);
    await expect(c.locator('.podium-place .podium-pseudo')).toContainText(['Sacha', 'Lulu', 'Zoe']);
    const lignes = c.locator('.top-ligne');
    await expect(lignes).toHaveCount(2);
    await expect(lignes.locator('.top-rang')).toHaveText(['4', '5']);
    await expect(lignes.locator('.top-pseudo')).toContainText(['Tom', 'Mila']);
  });

  test('classement sans ami : « Ajoute des copains », ma seule marche', async ({ page }) => {
    await monter(page, new FauxCopains({ amis: [] }));
    const c = await ouvrirClassement(page);
    await expect(c.getByText('Ajoute des copains pour lancer le classement !')).toBeVisible();
    await expect(c.locator('.podium-place.moi')).toHaveCount(1);
  });

  test('Courrier : aucune violation axe (lettres, ajout, fiche, dessins, classement)', async ({
    page,
  }) => {
    await monter(
      page,
      new FauxCopains({
        cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
        demandesRecues: [{ id: MILA, pseudo: 'Mila' }],
        demandesEnvoyees: [{ id: SACHA, pseudo: 'Sacha' }],
        emojis: [{ id: 5, dePseudo: 'Tom', emoji: 'coeur', creeLe: QUAND, lu: false }],
      }),
    );
    const violations = async () =>
      (await new AxeBuilder({ page }).include('.ecran-courrier').analyze()).violations.map(
        (v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
      );
    const c = await ouvrirCourrier(page);
    expect(await violations()).toEqual([]);
    await c
      .getByRole('list', { name: 'Tes amis' })
      .getByRole('button', { name: 'Ajouter' })
      .click();
    expect(await violations()).toEqual([]);
    await rondAmi(page, 'Lulu').click();
    await c.getByRole('button', { name: 'Dessin', exact: true }).click();
    expect(await violations()).toEqual([]);
    await c.getByRole('button', { name: 'Retour', exact: true }).click();
    await c.getByRole('button', { name: 'Classement', exact: true }).click();
    await expect(c.locator('.podium-place')).toHaveCount(3);
    expect(await violations()).toEqual([]);
  });

  test('séance enfant : tape très vite, deux fois « Oui », « Ouvrir » en rafale', async ({
    page,
  }) => {
    const serveur = new FauxCopains({
      cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
    });
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await monter(page, serveur);

    // « Ouvrir » tapé trois fois d'affilée : un seul appel, un seul Noisette.
    await ouvrirCourrier(page);
    const ouvrir = carte(page, 'Courrier').getByRole('button', { name: 'Ouvrir', exact: true });
    await Promise.all([
      ouvrir.dispatchEvent('click'),
      ouvrir.dispatchEvent('click').catch(() => undefined),
      ouvrir.dispatchEvent('click').catch(() => undefined),
    ]);
    await expect(cactus(page)).toContainText('Noisette arrive dans ta cabane !');
    await page.waitForTimeout(500);
    expect(serveur.appelsDe('POST', /^\/cadeaux\/12\/ouvrir$/)).toHaveLength(1);
    expect(serveur.ferme.cochons.filter((c: { nom: string }) => c.nom === 'Noisette')).toHaveLength(
      1,
    );

    // « Oui » tapé deux fois : un seul cadeau part.
    let c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Offrir', exact: true }).click();
    await carte(page, 'Offrir à Lulu').locator('.offrir-choix', { hasText: 'Biscotte' }).click();
    const oui = carte(page, 'Offrir Biscotte à Lulu ?').getByRole('button', {
      name: 'Oui',
      exact: true,
    });
    await Promise.all([
      oui.dispatchEvent('click'),
      oui.dispatchEvent('click').catch(() => undefined),
    ]);
    // Les annonces de Piquou passent une par une : celle de Noisette (et sa page du carnet)
    // peut encore être à l'écran, la nôtre suit.
    await expect(cactus(page)).toContainText('Biscotte part chez Lulu !', { timeout: 20_000 });
    await page.waitForTimeout(500);
    expect(serveur.appelsDe('POST', /cadeau$/)).toHaveLength(1);

    // Quitte en pleine visite par Échap, rouvre le courrier aussitôt : rien ne casse.
    c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    await page.keyboard.press('Escape');
    await ouvrirBoite(page);
    await expect(carte(page, 'Courrier')).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test('séance enfant : rechargement en pleine visite, retour plus tard, ma ferme intacte', async ({
    page,
  }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    const c = await ouvrirFiche(page, 'Lulu');
    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toBeVisible();
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toHaveCount(0);
    await expect(bouton(page, 'Biscotte')).toBeAttached();
    expect(ids(await lireFermeLocale(page))).toEqual(ids(serveur.ferme));
  });

  test('séance enfant : le jeu en veille puis de retour relève la boîte', async ({ page }) => {
    const serveur = new FauxCopains();
    await monter(page, serveur);
    await expect(boite(page)).toHaveText('La boîte aux lettres');
    // Pendant la veille, un copain envoie un cadeau.
    serveur.cadeaux.push({ id: 14, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(boite(page)).toHaveText('Du nouveau dans la boîte aux lettres !');
  });
});

/* ---------- CSP (vercel.json) ---------- */

/** La politique envoyée par Vercel, lue dans vercel.json (jamais recopiée ici). */
function lireCsp(): string {
  const conf = JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    headers?: { headers: { key: string; value: string }[] }[];
  };
  for (const h of conf.headers ?? []) {
    const csp = h.headers.find((x) => x.key.toLowerCase() === 'content-security-policy');
    if (csp) return csp.value;
  }
  throw new Error('Pas de Content-Security-Policy dans vercel.json');
}

/** Sert le build avec l'en-tête CSP de vercel.json sur chaque réponse du jeu. */
async function servirAvecCsp(page: Page) {
  const csp = lireCsp();
  await page.route(
    (url) => !url.pathname.startsWith('/api/'),
    async (route) => {
      const reponse = await route.fetch();
      await route.fulfill({
        response: reponse,
        headers: { ...reponse.headers(), 'content-security-policy': csp },
      });
    },
  );
  const violations: string[] = [];
  const erreurs: string[] = [];
  await page.exposeFunction('signalerViolation', (v: string) => violations.push(v));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      (window as any).signalerViolation(`${e.violatedDirective} ${e.blockedURI}`); // eslint-disable-line @typescript-eslint/no-explicit-any
    });
  });
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(m.text());
  });
  page.on('pageerror', (e) => erreurs.push(e.message));
  return { violations, erreurs };
}

test.describe('CSP de vercel.json', () => {
  test('CSP : l’écran de jeu se lance sans violation ni erreur console', async ({ page }) => {
    const { violations, erreurs } = await servirAvecCsp(page);
    const reponses: string[] = [];
    page.on('response', (r) => {
      if (r.request().resourceType() === 'document')
        reponses.push(r.headers()['content-security-policy'] ?? '');
    });
    await page.goto('/farm/');
    await expect(page.locator('canvas')).toBeVisible();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    // On joue un peu : un câlin, la boîte aux lettres.
    const popcorn = bouton(page, 'Popcorn');
    await popcorn.focus();
    await popcorn.press('Enter');
    await expect(bouton(page, 'Câlin')).toBeVisible();
    await page.keyboard.press('Escape');
    await ouvrirBoite(page);
    await expect(carte(page, 'La boîte aux lettres')).toBeVisible();
    await page.waitForTimeout(1500);
    expect(reponses.some((c) => c.includes("default-src 'self'"))).toBe(true);
    expect(violations).toEqual([]);
    expect(erreurs).toEqual([]);
  });

  test('CSP : connecté, le Courrier, la visite et le classement passent sans violation', async ({
    page,
  }) => {
    const { violations, erreurs } = await servirAvecCsp(page);
    const serveur = new FauxCopains({
      cadeaux: [{ id: 12, dePseudo: 'Lulu', cadeau: CADEAU_NOISETTE, creeLe: QUAND }],
      emojis: [{ id: 5, dePseudo: 'Tom', emoji: 'coeur', creeLe: QUAND, lu: false }],
    });
    await monter(page, serveur);
    const c = await ouvrirClassement(page);
    await expect(c.locator('.podium-place.moi')).toBeVisible();
    await c.getByRole('button', { name: 'Retour', exact: true }).click();
    await rondAmi(page, 'Lulu').click();
    await c.getByRole('button', { name: 'Visiter', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Chez Lulu' })).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Retour', exact: true }).click();
    await ouvrirCourrier(page);
    await carte(page, 'Courrier').getByRole('button', { name: 'Ouvrir', exact: true }).click();
    await expect(bouton(page, 'Noisette')).toBeAttached();
    await page.waitForTimeout(1000);
    expect(violations).toEqual([]);
    expect(erreurs).toEqual([]);
  });
});
