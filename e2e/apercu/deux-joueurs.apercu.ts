import { mkdirSync } from 'node:fs';
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { devices } from '@playwright/test';
import { sansPeindre } from '../images';
import { avancer, creerDefi, Enregistreur, robot, RIEN } from '../../apps/metal/src/regles';
import { choisirCoup, commencer, creerNiveau, jouer } from '../../apps/pop/src/regles';

/**
 * J5 sur le vrai aperçu : deux comptes de test (codes d'invitation créés par le workflow sur la
 * base test), demande d'ami, cadeau d'un bébé, ouverture, visite, dessin, classement, défi.
 * Captures dans test-results/apercu/captures (artefact du workflow).
 */

const DOSSIER = 'test-results/apercu/captures';
/** Aperçus protégés par la connexion Vercel : jeton « Protection Bypass for Automation ». */
const CONTOURNEMENT = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  ? {
      'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
      'x-vercel-set-bypass-cookie': 'true',
    }
  : undefined;
const CLE_FERME = 'foliii.ferme.v1';
const CLE_COMPTE = 'foliii.compte.v1';
const CLE_COMPTE_FERME = 'foliii.ferme.v1.compte';
const NOM_BEBE = 'Noisette';

type Corps = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const suffixe = Date.now().toString(36).slice(-4);
const A = { pseudo: `Essai-A-${suffixe}`, invitation: process.env.INVITATION_A ?? '' };
const B = { pseudo: `Essai-B-${suffixe}`, invitation: process.env.INVITATION_B ?? '' };
const codeSecret = () => `cs-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;

async function json(r: Awaited<ReturnType<APIRequestContext['get']>>): Promise<Corps> {
  const corps = (await r.json()) as Corps;
  if (!r.ok()) throw new Error(`${r.url()} → ${r.status()} ${JSON.stringify(corps)}`);
  return corps;
}

/** Crée le compte par l'API ; pour A, ajoute un bébé à sa ferme serveur (pour pouvoir l'offrir). */
async function creerCompte(api: APIRequestContext, j: typeof A, avecBebe: boolean) {
  const cree = await json(
    await api.post('/api/compte/creer', {
      data: { pseudo: j.pseudo, codeSecret: codeSecret(), invitation: j.invitation },
    }),
  );
  let ferme = cree.ferme as Corps;
  let revision = cree.revision as number;
  if (avecBebe) {
    const maintenant = Date.now();
    const id = `bebe-${ferme.prochainId}`;
    const papa = ferme.cochons.find((c: Corps) => c.id === 'popcorn') ?? ferme.cochons[0];
    ferme = {
      ...ferme,
      majLe: maintenant,
      prochainId: ferme.prochainId + 1,
      cochons: [
        ...ferme.cochons,
        {
          ...papa,
          id,
          nom: NOM_BEBE,
          type: 'americain',
          sexe: 'femelle',
          neLe: maintenant - 60_000,
          parents: ['popcorn', 'chocolat'],
          nomDonne: true,
          satiete: 90,
          hydratation: 90,
          bonheur: 90,
          dernierCalinLe: 0,
        },
      ],
      carnet: {
        ...ferme.carnet,
        types: { ...ferme.carnet.types, americain: (ferme.carnet.types.americain ?? 0) + 1 },
      },
    };
    const sauve = await json(
      await api.put('/api/ferme', {
        data: { ferme, revision },
        headers: { authorization: `Bearer ${cree.session.accessToken}` },
      }),
    );
    revision = sauve.revision;
  }
  return { session: cree.session, joueur: cree.joueur, ferme, revision };
}

/** Un appareil qui n'existe pas : le service d'envoi le refuse, et le jeu n'en souffre pas. */
async function inscrireAppareil(api: APIRequestContext, compte: Corps, nom: string) {
  const headers = { authorization: `Bearer ${compte.session.accessToken}` };
  const { cle } = await json(await api.get('/api/notifications/cle', { headers }));
  expect(cle).toMatch(/^B[\w-]{86}$/);
  const abonnement = {
    endpoint: `https://fcm.googleapis.com/fcm/send/essai-${nom}`,
    // La clé publique du serveur est aussi un point valable de la courbe.
    keys: { p256dh: cle, auth: 'A'.repeat(22) },
  };
  const choix = ['amis', 'messages', 'nouveau', 'records', 'cadeau'];
  await json(
    await api.put('/api/notifications/appareil', {
      data: { abonnement, choix, langue: 'fr', fuseau: 'Europe/Zurich' },
      headers,
    }),
  );
}

async function ouvrirJeu(browser: Browser, compte: Corps, appareil: 'Pixel 7' | 'iPad (gen 7)') {
  const contexte = await browser.newContext({
    ...devices[appareil],
    // Le jeu suit la langue de l'appareil ; le parcours lit les textes français.
    locale: 'fr-FR',
    baseURL: process.env.E2E_BASE_URL,
    extraHTTPHeaders: CONTOURNEMENT,
  });
  await contexte.addInitScript(
    ([cf, cc, ccf, c]) => {
      if (sessionStorage.getItem('monte')) return;
      sessionStorage.setItem('monte', '1');
      const compte = JSON.parse(c as string);
      localStorage.clear();
      localStorage.setItem(cf as string, JSON.stringify(compte.ferme));
      localStorage.setItem(
        cc as string,
        JSON.stringify({
          session: compte.session,
          joueur: compte.joueur,
          revision: compte.revision,
          enAttente: false,
        }),
      );
      localStorage.setItem(ccf as string, compte.joueur.id);
      // Comptes neufs : pas de premiers pas (comme les autres parcours, voir playwright.config.ts).
      localStorage.setItem('foliii.essai.sans-tuto', '1');
    },
    [CLE_FERME, CLE_COMPTE, CLE_COMPTE_FERME, JSON.stringify(compte)],
  );
  const page = await contexte.newPage();
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => {
    // La barre d'outils vercel.live des aperçus est bloquée par notre CSP : attendu, pas le jeu.
    if (m.type() === 'error' && !m.text().includes('vercel.live')) erreurs.push(m.text());
  });
  await page.goto('/farm/');
  await passerAccueil(page);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
  return { page, erreurs };
}

/** Depuis la connexion obligatoire (PR 69), l'écran d'accueil s'affiche à chaque ouverture, puis s'en va seul. */
async function passerAccueil(page: Page) {
  const accueil = page.getByTestId('accueil');
  await expect(accueil).toHaveCount(0, { timeout: 60_000 });
  // Connecté : jamais la page de connexion.
  await expect(page.locator('.page-connexion')).toHaveCount(0);
}

const boite = (page: Page) => page.locator('.jeton-boite button');
const carte = (page: Page, titre: string) => page.getByRole('dialog', { name: titre });
/** Le rond d'un ami en haut du Courrier (son nom accessible peut dire « Lulu, du neuf ! »). */
const rondAmi = (page: Page, pseudo: string) =>
  carte(page, 'Courrier')
    .getByRole('list', { name: 'Tes amis' })
    .getByRole('button', { name: new RegExp(`^${pseudo}(,|$)`) });

/** Ouvre l'écran Courrier sur ses lettres. */
async function ouvrirCourrier(page: Page) {
  // La relève a lieu à l'ouverture : on recharge pour voir les nouveautés tout de suite.
  await page.reload();
  await passerAccueil(page);
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
  await page.waitForTimeout(2500);
  const b = boite(page).first();
  await b.focus();
  await b.press('Enter');
  const c = carte(page, 'Courrier');
  await expect(c).toBeVisible();
  return c;
}

/** Ouvre le Courrier puis la fiche d'un ami. */
async function ouvrirFiche(page: Page, pseudo: string) {
  const c = await ouvrirCourrier(page);
  await rondAmi(page, pseudo).click();
  await expect(c.getByRole('heading', { name: pseudo, exact: true })).toBeVisible();
  return c;
}

type EssaiGuard = {
  popcornGuard: { vitesse: number; milieuCase(rang: number, col: number): [number, number] };
};
async function toucherJardin(page: Page, rang: number, col: number) {
  const ici = await page.evaluate(
    ([r, c]) => (window as unknown as EssaiGuard).popcornGuard.milieuCase(r!, c!),
    [rang, col],
  );
  await page.mouse.click(...ici);
}
/** Ouvre le défi de l'ami dans Popcorn Guard, pose un maïs, puis laisse faire en accéléré. */
async function defendreAuJardin(page: Page, pseudo: string) {
  await page.goto('/guard/?essai#defis');
  await page.getByRole('button', { name: `Jouer : ${pseudo}`, exact: true }).click();
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await page.getByRole('button', { name: 'Maïs, 2 popcorns', exact: true }).click();
  await toucherJardin(page, 4, 0);
  await page.evaluate(() => void ((window as unknown as EssaiGuard).popcornGuard.vitesse = 8));
}

async function capture(page: Page, nom: string) {
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${DOSSIER}/${nom}.png` });
}

test('deux joueurs sur l’aperçu : ami, cadeau, visite, dessin, classement', async ({
  browser,
  request,
}) => {
  expect(A.invitation, 'INVITATION_A manque').not.toBe('');
  expect(B.invitation, 'INVITATION_B manque').not.toBe('');
  mkdirSync(DOSSIER, { recursive: true });

  const compteA = await creerCompte(request, A, true);
  const compteB = await creerCompte(request, B, false);
  await inscrireAppareil(request, compteA, A.pseudo);
  await inscrireAppareil(request, compteB, B.pseudo);
  const a = await ouvrirJeu(browser, compteA, 'Pixel 7');
  const b = await ouvrirJeu(browser, compteB, 'iPad (gen 7)');
  await capture(a.page, '01-A-ferme-telephone');

  // 1. A demande B en ami.
  let c = await ouvrirCourrier(a.page);
  await c.getByRole('list', { name: 'Tes amis' }).getByRole('button', { name: 'Ajouter' }).click();
  // Les amis s'ajoutent sur la page des jeux.
  await a.page.getByRole('button', { name: 'Ajouter un ami', exact: true }).click();
  await a.page.getByRole('textbox', { name: /Tape le numéro/ }).fill(B.pseudo);
  await a.page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(a.page.getByText(`Demande envoyée à ${B.pseudo} !`)).toBeVisible();
  await capture(a.page, '02-A-demande-envoyee');
  await a.page.goto('/farm/');

  // 2. B accepte.
  c = await ouvrirCourrier(b.page);
  await expect(c.getByText(new RegExp(`${A.pseudo} veut être ton ami`)).first()).toBeVisible();
  await capture(b.page, '03-B-demande-recue-tablette');
  await c.getByRole('button', { name: 'Oui', exact: true }).click();
  await expect(rondAmi(b.page, A.pseudo)).toBeVisible();

  // 3. A offre Noisette à B (Popcorn et Chocolat ne sont jamais proposés).
  c = await ouvrirFiche(a.page, B.pseudo);
  await c.getByRole('button', { name: 'Offrir', exact: true }).click();
  const choix = carte(a.page, `Offrir à ${B.pseudo}`);
  await expect(choix).toBeVisible();
  for (const heros of ['Popcorn', 'Chocolat']) {
    await expect(choix.locator('.offrir-nom').filter({ hasText: heros })).toHaveCount(0);
  }
  await capture(a.page, '04-A-offrir-choix');
  await choix.locator('.offrir-choix', { hasText: NOM_BEBE }).click();
  await carte(a.page, `Offrir ${NOM_BEBE} à ${B.pseudo} ?`)
    .getByRole('button', { name: 'Oui', exact: true })
    .click();
  await expect(a.page.getByText(`${NOM_BEBE} part chez ${B.pseudo} !`).first()).toBeVisible();
  await capture(a.page, '05-A-cadeau-parti');
  await expect(a.page.getByRole('button', { name: NOM_BEBE, exact: true })).toHaveCount(0);

  // 4. B ouvre le cadeau : Noisette arrive dans sa cabane.
  c = await ouvrirCourrier(b.page);
  await expect(c.getByText(`${A.pseudo} t’offre ${NOM_BEBE} !`).first()).toBeVisible();
  await capture(b.page, '06-B-cadeau-recu-tablette');
  await c.getByRole('button', { name: 'Ouvrir', exact: true }).click();
  await expect(b.page.getByText(`${NOM_BEBE} arrive dans ta cabane !`).first()).toBeVisible();
  await expect(b.page.getByRole('button', { name: NOM_BEBE, exact: true })).toBeAttached();
  await capture(b.page, '07-B-cadeau-ouvert-tablette');

  // 5. B visite la ferme de A et lui laisse un dessin.
  c = await ouvrirFiche(b.page, A.pseudo);
  await c.getByRole('button', { name: 'Visiter', exact: true }).click();
  const bandeau = b.page.getByRole('region', { name: `Chez ${A.pseudo}` });
  await expect(bandeau).toBeVisible();
  await b.page.waitForTimeout(3000);
  await capture(b.page, '08-B-visite-chez-A-tablette');
  await bandeau.getByRole('button', { name: 'Waouh', exact: true }).click();
  await expect(
    b.page.getByText(new RegExp(`${A.pseudo} trouvera ton dessin`)).first(),
  ).toBeVisible();
  await bandeau.getByRole('button', { name: 'Retour', exact: true }).click();
  await expect(bandeau).toHaveCount(0);

  // 6. A voit le dessin, puis le classement.
  c = await ouvrirCourrier(a.page);
  await expect(c.getByText(`${B.pseudo} t’envoie un dessin !`).first()).toBeVisible();
  await capture(a.page, '09-A-dessin-recu');
  await c.getByRole('button', { name: 'Classement', exact: true }).click();
  await expect(c.locator('.podium-place')).toHaveCount(2);
  await expect(c.locator('.podium-place.moi')).toContainText(A.pseudo);
  await capture(a.page, '10-A-classement');

  // 7. Le serveur dit la même chose : Noisette est chez B, plus chez A.
  const fermeA = await json(
    await request.get('/api/ferme', {
      headers: { authorization: `Bearer ${compteA.session.accessToken}` },
    }),
  );
  const fermeB = await json(
    await request.get('/api/ferme', {
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  expect(fermeA.ferme.cochons.map((x: Corps) => x.nom)).not.toContain(NOM_BEBE);
  const recue = fermeB.ferme.cochons.find((x: Corps) => x.nom === NOM_BEBE);
  expect(recue?.offertPar).toBe(A.pseudo);

  // 8. Champions : trois niveaux gagnés dans Popcorn Pop font avancer B dans la course.
  await json(
    await request.put('/api/pop/progression', {
      data: {
        progression: {
          version: 1,
          niveau: 4,
          graines: [1, 2, 3],
          scores: [5000, 6000, 7000],
          echecs: 0,
        },
      },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  const { lignes } = await json(
    await request.get('/api/champions', {
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  const niveaux = (pseudo: string) => lignes.find((l: Corps) => l.pseudo === pseudo)?.niveaux;
  expect(niveaux(B.pseudo)).toMatchObject({ metal: 0, pop: 3 });
  expect(niveaux(A.pseudo)).toMatchObject({ metal: 0, pop: 0 });
  await json(await request.get('/api/notifications/tournee'));
  await a.page.goto('/');
  await a.page.getByRole('button', { name: 'Champions', exact: true }).click();
  const course = carte(a.page, 'Champions');
  await expect(course.locator('.champions-ligne')).toHaveCount(2);
  await expect(course.locator('.champions-ligne.moi')).toContainText(A.pseudo);
  await capture(a.page, '11-A-champions');

  // 9. Défis : B défie A dans Popcorn Pop ; A l'apprend sur la page des jeux et répond.
  const coups: number[][] = [];
  for (let p = commencer(creerNiveau(2)); !p.fin;) {
    const coup = choisirCoup(p, null)!;
    coups.push([...coup]);
    p = jouer(p, ...coup, false)!.partie;
  }
  await json(
    await request.post(`/api/defis/pop/${compteA.joueur.id}`, {
      data: { niveau: 2, resultat: coups },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  await a.page.goto('/');
  await expect(a.page.getByTestId('defi-banniere')).toContainText(`${B.pseudo} te défie !`);
  await capture(a.page, '12-A-defi-recu');
  await a.page.goto('/pop/?robot#defis');
  await a.page.getByRole('button', { name: `Jouer : ${B.pseudo}`, exact: true }).click();
  const but = a.page.getByRole('heading', { name: `Fais mieux que ${B.pseudo}` });
  const ok = a.page.getByRole('button', { name: 'OK', exact: true });
  while (!(await but.isVisible())) await ok.click();
  await capture(a.page, '13-A-defi-but');
  await ok.click();
  await expect(a.page.getByText('entre vous')).toBeVisible({ timeout: 90_000 });
  await capture(a.page, '14-A-defi-resultat');
  await b.page.goto('/pop/#defis');
  await b.page.getByRole('button', { name: `Voir : ${A.pseudo}`, exact: true }).click();
  await expect(b.page.getByText('entre vous')).toBeVisible();
  await capture(b.page, '15-B-defi-resultat-tablette');

  // Dans Popcorn Machine, B invente un casse-tête ; A demande la solution : le point est pour B.
  const casseTete = ['>....\\', ...Array<string>(6).fill('......'), '.....j'];
  await json(
    await request.post(`/api/defis/machine/${compteA.joueur.id}`, {
      data: { niveau: 1, resultat: casseTete },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  await a.page.goto('/machine/#defis');
  await a.page.getByRole('button', { name: `Jouer : ${B.pseudo}`, exact: true }).click();
  await capture(a.page, '16-A-casse-tete');
  await a.page.getByRole('button', { name: 'Solution', exact: true }).click();
  await a.page.locator('#fenetre').getByRole('button', { name: 'Solution', exact: true }).click();
  await expect(a.page.getByRole('heading', { name: `${B.pseudo} gagne !` })).toBeVisible();
  await b.page.goto('/machine/#defis');
  await b.page.getByRole('button', { name: `Voir : ${A.pseudo}`, exact: true }).click();
  await expect(b.page.getByRole('heading', { name: `${A.pseudo} n’a pas trouvé !` })).toBeVisible();
  await capture(b.page, '17-B-casse-tete-resultat-tablette');

  // Dans Popcorn Steam, B a tenu 1:15 ; A tient plus longtemps, ou pas : les deux voient le même résultat.
  await json(
    await request.post(`/api/defis/steam/${compteA.joueur.id}`, {
      data: { niveau: 2, resultat: [...Array<number>(75).fill(20), 0] },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  await a.page.goto('/steam/#defis');
  await a.page.getByRole('button', { name: `Jouer : ${B.pseudo}`, exact: true }).click();
  const tiens = a.page.getByRole('heading', { name: `Tiens plus longtemps que ${B.pseudo}` });
  while (!(await tiens.isVisible())) await ok.click();
  await ok.click();
  await expect(a.page.locator('#contre .lui b')).toHaveText('1:15');
  await capture(a.page, '18-A-siege');
  // Sans rien construire, l'usine tombe en une à deux minutes ; un bonus se choisit à la première.
  const bonus = a.page.locator('#fenetre.bonus .choix').first();
  const resultat = a.page.getByText('entre vous');
  await expect(bonus.or(resultat)).toBeVisible({ timeout: 90_000 });
  if (await bonus.isVisible()) await bonus.click();
  await expect(resultat).toBeVisible({ timeout: 90_000 });
  await capture(a.page, '19-A-siege-resultat');
  await b.page.goto('/steam/#defis');
  await b.page.getByRole('button', { name: `Voir : ${A.pseudo}`, exact: true }).click();
  await expect(b.page.getByText('entre vous')).toBeVisible();
  await capture(b.page, '20-B-siege-resultat-tablette');

  // Dans Popcorn Farm, B a couru sans un geste ; A court à côté de lui, sans un geste non plus.
  await json(
    await request.post(`/api/defis/farm/${compteA.joueur.id}`, {
      data: {
        niveau: 3,
        resultat: { coureur: { type: 'chocolat', graine: 'chocolat' }, gestes: [] },
      },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  await a.page.goto('/farm/#defis');
  await a.page.getByRole('button', { name: `Jouer : ${B.pseudo}`, exact: true }).click();
  await expect(a.page.getByText(`Qui court contre ${B.pseudo} ?`)).toBeVisible();
  await capture(a.page, '21-A-course-choix');
  await a.page.getByRole('button', { name: 'Courir', exact: true }).click();
  await expect(a.page.locator('.course-nom')).toHaveText(B.pseudo);
  await sansPeindre(a.page, () =>
    expect(a.page.getByRole('heading', { name: 'Égalité !' })).toBeVisible({ timeout: 120_000 }),
  );
  await capture(a.page, '22-A-course-resultat');

  // Dans Popcorn Guard, B attaque ; A défend puis attaque ; B défend. Le serveur rejoue les deux.
  await json(
    await request.post(`/api/defis/guard/${compteA.joueur.id}`, {
      data: { niveau: 1, resultat: { attaque: [['carotte', 0]] } },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  // Un téléphone s'y joue couché.
  await a.page.setViewportSize({ width: 860, height: 400 });
  await defendreAuJardin(a.page, B.pseudo);
  await expect(a.page.getByRole('heading', { name: 'Tu as gardé 4 bottes !' })).toBeVisible({
    timeout: 90_000,
  });
  await a.page.getByRole('button', { name: 'Attaquer', exact: true }).click();
  await ok.click();
  await a.page.getByRole('button', { name: 'Aspirateur robot, 2 points', exact: true }).click();
  await toucherJardin(a.page, 1, 0);
  await a.page.getByRole('button', { name: 'Carotte zombie, 1 point', exact: true }).click();
  await toucherJardin(a.page, 3, 1);
  await capture(a.page, '23-A-attaque');
  await a.page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(a.page.getByText(`Au tour de ${B.pseudo} de défendre.`)).toBeVisible();
  await defendreAuJardin(b.page, A.pseudo);
  await capture(b.page, '24-B-defense-tablette');
  await expect(
    b.page.getByRole('heading', { name: `${A.pseudo} a gardé plus de foin !` }),
  ).toBeVisible({ timeout: 90_000 });
  await capture(b.page, '25-B-defense-resultat-tablette');

  // Dans Popcorn Metal, B est tombé en route ; le robot de A finit le niveau à côté de lui.
  const m = creerDefi('chocolat', 1);
  const film = new Enregistreur();
  while (m.phase === 'jeu') {
    avancer(m, m.t < 600 ? robot(m) : { ...RIEN, droite: true });
    film.noter(m);
  }
  await json(
    await request.post(`/api/defis/metal/${compteA.joueur.id}`, {
      data: { niveau: 1, resultat: film.conclure(m) },
      headers: { authorization: `Bearer ${compteB.session.accessToken}` },
    }),
  );
  await a.page.goto('/metal/?robot#defis');
  await a.page.getByRole('button', { name: `Jouer : ${B.pseudo}`, exact: true }).click();
  await a.page.getByRole('button', { name: 'JOUER', exact: true }).click();
  await capture(a.page, '26-A-metal');
  await a.page.evaluate(() => {
    (window as unknown as { popcornMetal: { vitesse: number } }).popcornMetal.vitesse = 8;
  });
  await expect(a.page.getByRole('heading', { name: 'Tu gagnes !' })).toBeVisible({
    timeout: 90_000,
  });
  await capture(a.page, '27-A-metal-resultat');
  await b.page.goto('/metal/#defis');
  await b.page.getByRole('button', { name: `Voir : ${A.pseudo}`, exact: true }).click();
  await expect(b.page.getByRole('heading', { name: `${A.pseudo} gagne !` })).toBeVisible();
  await capture(b.page, '28-B-metal-resultat-tablette');

  expect(a.erreurs, 'erreurs console chez A').toEqual([]);
  expect(b.erreurs, 'erreurs console chez B').toEqual([]);
});
