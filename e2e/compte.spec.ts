import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

/**
 * Parcours J4 « Ma ferme partout » : compte, ferme sauvée sur le serveur, deuxième appareil,
 * conflit, avis, erreurs. L'API est simulée par un petit faux serveur en mémoire (formes de
 * packages/protocol/src/compte.ts, codes HTTP de apps/api/README.md) partagé par tous les
 * contextes d'un test : un contexte = un appareil. Aucun réseau réel.
 */

const CLE_FERME = 'foliii.ferme.v1';
const CLE_SECOURS = 'foliii.ferme.v1.secours-compte';
const INVITATION = 'BIENVENUE';
const SECRET = 'carotte42';

/** Corps JSON d'une requête (déjà vérifié par le vrai serveur dans ses propres tests). */
type Corps = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

type Ferme = Record<string, unknown> & { pieces: number; cochons: { id: string }[] };

interface Joueur {
  id: string;
  pseudo: string;
  codeSecret: string;
}

/** Faux serveur : comptes, une ferme par compte avec sa révision, avis reçus, journal des appels. */
class FauxServeur {
  joueurs = new Map<string, Joueur>(); // clé : pseudo en minuscules
  jetons = new Map<string, Joueur>(); // accessToken -> joueur
  fermes = new Map<string, { ferme: Ferme | null; revision: number }>();
  invitations = new Set([INVITATION]);
  appels: { methode: string; chemin: string; corps: Corps }[] = [];
  avis: Corps[] = [];

  appelsDe(methode: string, chemin: string) {
    return this.appels.filter((a) => a.methode === methode && a.chemin === chemin);
  }

  /** Un compte déjà existant, avec sa ferme (ou `null`). */
  ajouterCompte(pseudo: string, ferme: Ferme | null, revision = 1): Joueur {
    const j = { id: crypto.randomUUID(), pseudo, codeSecret: SECRET };
    this.joueurs.set(pseudo.toLowerCase(), j);
    this.fermes.set(j.id, { ferme, revision });
    return j;
  }

  private session(j: Joueur) {
    const accessToken = `acces-${crypto.randomUUID()}`;
    this.jetons.set(accessToken, j);
    return { accessToken, refreshToken: `refresh-${j.id}`, expireLe: Date.now() + 3_600_000 };
  }

  private static infos = (j: Joueur) => ({ id: j.id, pseudo: j.pseudo, admin: false });

  async installer(contexte: BrowserContext) {
    await contexte.route('**/api/**', async (route) => {
      const req = route.request();
      const chemin = new URL(req.url()).pathname.replace(/^\/api/, '');
      const corps = req.postData() ? JSON.parse(req.postData()!) : null;
      this.appels.push({ methode: req.method(), chemin, corps });
      const r = this.repondre(req.method(), chemin, corps, req.headers().authorization);
      await route.fulfill({
        status: r.statut,
        contentType: 'application/json',
        headers: { 'cache-control': 'no-store' },
        body: JSON.stringify(r.json),
      });
    });
  }

  private repondre(methode: string, chemin: string, corps: Corps, autorisation?: string) {
    const rep = (statut: number, json: unknown) => ({ statut, json });
    const erreur = (statut: number, code: string) => rep(statut, { erreur: code });

    if (chemin === '/compte/creer' && methode === 'POST') {
      if (!this.invitations.has(String(corps.invitation))) return erreur(400, 'invitationInvalide');
      if (this.joueurs.has(String(corps.pseudo).toLowerCase())) return erreur(409, 'pseudoPris');
      this.invitations.delete(corps.invitation);
      const j = this.ajouterCompte(corps.pseudo, corps.ferme ?? null, 1);
      j.codeSecret = corps.codeSecret;
      return rep(201, {
        session: this.session(j),
        joueur: FauxServeur.infos(j),
        ferme: corps.ferme,
        revision: 1,
      });
    }
    if (chemin === '/compte/entrer' && methode === 'POST') {
      const j = this.joueurs.get(String(corps.pseudo).toLowerCase());
      if (!j || j.codeSecret !== corps.codeSecret) return erreur(401, 'identifiantsFaux');
      return rep(200, { session: this.session(j), joueur: FauxServeur.infos(j) });
    }
    if (chemin === '/compte/rafraichir' && methode === 'POST') {
      const j = [...this.joueurs.values()].find((x) => `refresh-${x.id}` === corps.refreshToken);
      return j ? rep(200, { session: this.session(j) }) : erreur(401, 'nonConnecte');
    }

    // Routes avec jeton.
    const j = this.jetons.get((autorisation ?? '').replace(/^Bearer /, ''));
    if (!j) return erreur(401, 'nonConnecte');
    const etat = this.fermes.get(j.id)!;
    if (chemin === '/compte/moi' && methode === 'GET')
      return rep(200, { joueur: FauxServeur.infos(j) });
    if (chemin === '/ferme' && methode === 'GET') return rep(200, etat);
    if (chemin === '/ferme' && methode === 'PUT') {
      if (corps.revision !== etat.revision) {
        return rep(409, { erreur: 'conflit', ferme: etat.ferme, revision: etat.revision });
      }
      etat.ferme = corps.ferme;
      etat.revision += 1;
      return rep(200, { revision: etat.revision });
    }
    if (chemin === '/avis' && methode === 'POST') {
      this.avis.push({ ...corps, pseudo: j.pseudo });
      return rep(200, { ok: true });
    }
    return erreur(404, 'interne');
  }
}

/* ---------- Gestes et lectures ---------- */

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
const cactus = (page: Page) => page.getByRole('status', { name: 'Le cactus' });
const carte = (page: Page, nom: string) => page.getByRole('dialog', { name: nom });

const lireFerme = async (page: Page, cle = CLE_FERME): Promise<Ferme | null> =>
  page.evaluate((c) => {
    const brut = localStorage.getItem(c);
    return brut ? JSON.parse(brut) : null;
  }, cle);

async function ouvrirJeu(page: Page) {
  await page.goto('/farm/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
}

/** Réglages du format du projet (tablette ou téléphone) pour chaque contexte neuf. */
function formatProjet() {
  const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL, storageState } =
    test.info().project.use;
  // storageState : la clé qui saute l'accueil et la connexion (playwright.config.ts).
  return { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch, baseURL, storageState };
}

/** Un appareil : un contexte neuf branché sur le faux serveur, avec une ferme locale facultative. */
async function appareil(browser: Browser, serveur: FauxServeur, ferme?: Ferme) {
  const contexte = await browser.newContext(formatProjet());
  await serveur.installer(contexte);
  if (ferme) {
    await contexte.addInitScript(
      ([c, f]) => {
        // Une seule fois : un rechargement ne doit pas écraser la progression de la partie.
        if (!localStorage.getItem(c)) localStorage.setItem(c, f);
      },
      [CLE_FERME, JSON.stringify(ferme)],
    );
  }
  return { contexte, page: await contexte.newPage() };
}

/** Joue une action (un câlin à Popcorn) : le jeu écrit alors sa ferme sur l'appareil. */
async function faireUnCalin(page: Page) {
  const popcorn = bouton(page, 'Popcorn');
  await popcorn.focus();
  await popcorn.press('Enter');
  await bouton(page, 'Câlin').click();
  await expect(page.getByRole('status', { name: 'Réaction' })).toContainText(/ronronner/);
  await expect.poll(() => lireFerme(page)).not.toBeNull();
  await page.keyboard.press('Escape'); // referme le menu (mode concentration) : Réglages revient
}

/** Une ferme valide, produite par le jeu lui-même, avec de la progression (pièces, expérience). */
async function fermeAvecProgression(browser: Browser, pieces: number): Promise<Ferme> {
  const contexte = await browser.newContext(formatProjet());
  const page = await contexte.newPage();
  await ouvrirJeu(page);
  await faireUnCalin(page);
  const ferme = (await lireFerme(page))!;
  await contexte.close();
  return { ...ferme, pieces, xp: 40 } as Ferme;
}

/** Réglages, puis un bouton du panneau. */
async function reglages(page: Page, nom?: string) {
  const panneau = page.getByRole('dialog', { name: 'Menu', exact: true });
  if (!(await panneau.isVisible())) await bouton(page, 'Menu').click();
  await expect(panneau).toBeVisible();
  if (nom) await bouton(page, nom).click();
}

async function remplir(page: Page, form: string, champs: Record<string, string>) {
  const f = page.locator(`[data-testid=${form}]`);
  for (const [libelle, valeur] of Object.entries(champs)) {
    await f.getByLabel(libelle, { exact: true }).fill(valeur);
  }
  return f;
}

/** Réglages → Compte → Créer. */
async function creerCompte(page: Page, pseudo: string, invitation = INVITATION) {
  await reglages(page, 'Compte');
  await expect(carte(page, 'Ton compte')).toBeVisible();
  const f = await remplir(page, 'compte-creer', {
    Pseudo: pseudo,
    'Code secret': SECRET,
    'Encore une fois': SECRET,
    'Code d’invitation': invitation,
  });
  await f.locator('button[type=submit]').click();
}

/** Réglages → Compte → Entrer. */
async function entrerCompte(page: Page, pseudo: string, codeSecret = SECRET) {
  await reglages(page, 'Compte');
  await expect(carte(page, 'Ton compte')).toBeVisible();
  await page.getByRole('tab', { name: 'Entrer', exact: true }).click();
  const f = await remplir(page, 'compte-entrer', { Pseudo: pseudo, 'Code secret': codeSecret });
  await f.locator('button[type=submit]').click();
}

const ids = (f: Ferme | null) => (f?.cochons ?? []).map((c) => c.id).sort();

test.describe('Compte et ferme sur le serveur', () => {
  test('@fumee jouer sans compte, créer un compte : la ferme locale part, pastille « Sauvé »', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    // Sans compte, le jeu ne parle jamais au serveur.
    await faireUnCalin(page);
    expect(serveur.appels).toEqual([]);
    const locale = (await lireFerme(page))!;

    await creerCompte(page, 'Zozo-12');

    await expect(carte(page, 'Ton compte')).toBeHidden();
    await expect(cactus(page)).toContainText('Zozo-12');
    expect(serveur.appelsDe('POST', '/compte/creer')).toHaveLength(1);
    const recue = serveur.appelsDe('POST', '/compte/creer')[0]!.corps;
    expect(recue).toMatchObject({ pseudo: 'Zozo-12', codeSecret: SECRET, invitation: INVITATION });
    expect(ids(recue.ferme)).toEqual(ids(locale));
    expect(recue.ferme.pieces).toBe(locale.pieces);

    await reglages(page);
    await expect(page.getByTestId('pseudo-connecte')).toContainText('Zozo-12');
    await expect(page.getByTestId('pastille-sauvegarde')).toHaveAttribute('data-etat', 'sauve');
    await expect(page.getByTestId('pastille-sauvegarde')).toContainText('Sauvé');
    // Les mêmes cochons sont toujours sur l'appareil.
    expect(ids(await lireFerme(page))).toEqual(ids(locale));
    await contexte.close();
  });

  test('une action en étant connecté : « En attente » puis « Sauvé » après l’envoi', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    await creerCompte(page, 'Lulu-7');
    await expect(cactus(page)).toContainText('Lulu-7');
    expect(serveur.appelsDe('PUT', '/ferme')).toHaveLength(0);

    await faireUnCalin(page);
    await reglages(page);
    // Le PUT part environ 3 s après l'action.
    await expect.poll(() => serveur.appelsDe('PUT', '/ferme').length, { timeout: 10_000 }).toBe(1);
    expect(serveur.appelsDe('PUT', '/ferme')[0]!.corps.revision).toBe(1);
    await expect(page.getByTestId('pastille-sauvegarde')).toHaveAttribute('data-etat', 'sauve');
    await contexte.close();
  });

  test('deuxième appareil : Entrer adopte la ferme du compte (mêmes cochons, mêmes pièces)', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const progression = await fermeAvecProgression(browser, 180);
    const a = await appareil(browser, serveur, progression);
    await ouvrirJeu(a.page);
    await creerCompte(a.page, 'Nana-3');
    await expect(cactus(a.page)).toContainText('Nana-3');
    await a.contexte.close();

    // Ferme neuve sur le deuxième appareil.
    const b = await appareil(browser, serveur);
    await ouvrirJeu(b.page);
    expect((await lireFerme(b.page))?.pieces ?? 0).toBe(0);
    await entrerCompte(b.page, 'Nana-3');

    await expect(carte(b.page, 'Ton compte')).toBeHidden();
    await expect(b.page.getByTestId('choix-ferme')).toHaveCount(0);
    await expect.poll(async () => (await lireFerme(b.page))?.pieces).toBe(180);
    expect(ids(await lireFerme(b.page))).toEqual(ids(progression));
    await reglages(b.page);
    await expect(b.page.getByTestId('pseudo-connecte')).toContainText('Nana-3');
    await expect(b.page.getByTestId('pastille-sauvegarde')).toHaveAttribute('data-etat', 'sauve');
    // Rien n'est renvoyé : on n'a fait qu'adopter.
    expect(serveur.appelsDe('PUT', '/ferme')).toHaveLength(0);
    await b.contexte.close();
  });

  test('conflit : une ferme locale avec de la progression → « Quelle ferme garder ? » → Appareil', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const duCompte = await fermeAvecProgression(browser, 180);
    serveur.ajouterCompte('Mimi-9', duCompte, 4);
    const locale = { ...(await fermeAvecProgression(browser, 55)) };

    const { contexte, page } = await appareil(browser, serveur, locale);
    await ouvrirJeu(page);
    await entrerCompte(page, 'Mimi-9');

    const choix = page.getByTestId('choix-ferme');
    await expect(choix).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Quelle ferme garder ?' })).toBeVisible();
    await expect(choix).toContainText('180');
    await expect(choix).toContainText('55');
    // Pas de croix, Échap ne choisit rien : la carte reste.
    await page.keyboard.press('Escape');
    await expect(choix).toBeVisible();
    // Rien n'est parti avant le choix.
    expect(serveur.appelsDe('PUT', '/ferme')).toHaveLength(0);

    await choix.getByRole('button', { name: 'Appareil', exact: true }).click();
    await expect(choix).toBeHidden();
    await expect.poll(() => serveur.appelsDe('PUT', '/ferme').length).toBe(1);
    const put = serveur.appelsDe('PUT', '/ferme')[0]!.corps;
    expect(put.ferme.pieces).toBe(55);
    expect(put.revision).toBe(4); // la révision lue au moment du choix
    // La ferme du compte est gardée en copie de secours sur l'appareil.
    const secours = await lireFerme(page, CLE_SECOURS);
    expect(secours).not.toBeNull();
    expect(secours!.pieces).toBe(180);
    expect((await lireFerme(page))!.pieces).toBe(55);
    await expect
      .poll(() => serveur.fermes.get(serveur.joueurs.get('mimi-9')!.id)!.revision)
      .toBe(5);
    await contexte.close();
  });

  test('conflit : garder la ferme du Compte adopte celle du serveur, la locale est en secours', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const duCompte = await fermeAvecProgression(browser, 180);
    serveur.ajouterCompte('Kiki-5', duCompte, 2);
    const locale = await fermeAvecProgression(browser, 55);

    const { contexte, page } = await appareil(browser, serveur, locale);
    await ouvrirJeu(page);
    await entrerCompte(page, 'Kiki-5');
    const choix = page.getByTestId('choix-ferme');
    await choix.getByRole('button', { name: 'Compte', exact: true }).click();
    await expect(choix).toBeHidden();
    await expect.poll(async () => (await lireFerme(page))?.pieces).toBe(180);
    expect((await lireFerme(page, CLE_SECOURS))?.pieces).toBe(55);
    expect(serveur.appelsDe('PUT', '/ferme')).toHaveLength(0);
    await contexte.close();
  });
});

test.describe('Avis', () => {
  test('humeur + texte envoyés, Piquou dit merci', async ({ browser }) => {
    const serveur = new FauxServeur();
    serveur.ajouterCompte('Avi-2', await fermeAvecProgression(browser, 10), 1);
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    await entrerCompte(page, 'Avi-2');
    await expect(page.getByTestId('choix-ferme')).toHaveCount(0);
    await expect(cactus(page)).toContainText('Avi-2');

    await reglages(page, 'Avis');
    const dialogue = carte(page, 'Ton avis');
    await expect(dialogue).toBeVisible();
    const envoyer = dialogue.getByRole('button', { name: 'Envoyer', exact: true });
    // Sans humeur, on ne peut pas envoyer.
    await expect(envoyer).toBeDisabled();
    const humeurs = dialogue.getByRole('radiogroup', { name: 'Ton humeur' });
    for (const nom of ['J’adore', 'Bof', 'Bug']) {
      await expect(humeurs.getByRole('radio', { name: nom })).toBeVisible();
    }
    await humeurs.getByRole('radio', { name: 'J’adore' }).click();
    await expect(humeurs.getByRole('radio', { name: 'J’adore' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await dialogue.getByLabel('Raconte-nous').fill('Les câlins sont trop mignons !');
    await envoyer.click();

    await expect(dialogue).toBeHidden();
    await expect(cactus(page)).toContainText(/Merci ! Piquou a glissé ton avis/);
    expect(serveur.avis).toHaveLength(1);
    expect(serveur.avis[0]).toMatchObject({
      humeur: 'adore',
      texte: 'Les câlins sont trop mignons !',
    });
    await contexte.close();
  });

  test('« Déjà 5 avis aujourd’hui » : le message reste dans la carte, rien ne se ferme', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    serveur.ajouterCompte('Avi-3', await fermeAvecProgression(browser, 10), 1);
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    await entrerCompte(page, 'Avi-3');
    await expect(cactus(page)).toContainText('Avi-3');
    await contexte.route('**/api/avis', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ erreur: 'tropDAvis' }),
      }),
    );
    await reglages(page, 'Avis');
    const dialogue = carte(page, 'Ton avis');
    await dialogue.getByRole('radio', { name: 'Bug' }).click();
    await dialogue.getByRole('button', { name: 'Envoyer', exact: true }).click();
    await expect(dialogue.getByRole('alert')).toContainText('Déjà 5 avis aujourd’hui');
    await expect(dialogue).toBeVisible();
    await contexte.close();
  });
});

test.describe('Erreurs du compte', () => {
  test('invitation invalide : message d’erreur (role=alert), la carte reste ouverte', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    await creerCompte(page, 'Zaza-1', 'MAUVAIS-CODE');
    const dialogue = carte(page, 'Ton compte');
    await expect(dialogue.getByRole('alert')).toContainText('Ce code d’invitation ne marche pas.');
    await expect(dialogue).toBeVisible();
    expect(serveur.appelsDe('POST', '/compte/creer')).toHaveLength(1);
    // Toujours pas de compte : Réglages propose encore « Compte ».
    await dialogue.getByRole('button', { name: 'Fermer', exact: true }).click();
    await reglages(page);
    await expect(page.getByTestId('pseudo-connecte')).toHaveCount(0);
    await expect(bouton(page, 'Compte')).toBeVisible();
    await contexte.close();
  });

  test('pseudo déjà pris, codes différents, code secret faux : messages courts', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    serveur.ajouterCompte('Pris-1', null, 0);
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    const dialogue = carte(page, 'Ton compte');

    await creerCompte(page, 'pris-1');
    await expect(dialogue.getByRole('alert')).toContainText('Ce pseudo est déjà pris');

    // Deux codes différents : refusé sur l'appareil, sans appel au serveur.
    const appelsAvant = serveur.appels.length;
    const f = await remplir(page, 'compte-creer', {
      Pseudo: 'Libre-1',
      'Encore une fois': 'autre-chose',
    });
    await f.locator('button[type=submit]').click();
    await expect(dialogue.getByRole('alert')).toContainText(
      'Les deux codes secrets ne sont pas pareils',
    );
    expect(serveur.appels.length).toBe(appelsAvant);

    // Entrer avec un mauvais code.
    await page.getByRole('tab', { name: 'Entrer', exact: true }).click();
    const e = await remplir(page, 'compte-entrer', {
      Pseudo: 'Pris-1',
      'Code secret': 'pas-le-bon',
    });
    await e.locator('button[type=submit]').click();
    await expect(dialogue.getByRole('alert')).toContainText('Pseudo ou code secret faux.');
    await expect(page.getByTestId('pseudo-connecte')).toHaveCount(0);
    await contexte.close();
  });

  test('séance « enfant » : deux appuis rapides sur Créer ne créent qu’un seul compte', async ({
    browser,
  }) => {
    const serveur = new FauxServeur();
    const { contexte, page } = await appareil(browser, serveur);
    await ouvrirJeu(page);
    await reglages(page, 'Compte');
    const f = await remplir(page, 'compte-creer', {
      Pseudo: 'Vite-1',
      'Code secret': SECRET,
      'Encore une fois': SECRET,
      'Code d’invitation': INVITATION,
    });
    const envoyer = f.locator('button[type=submit]');
    await envoyer.dblclick();
    await expect(carte(page, 'Ton compte')).toBeHidden();
    expect(serveur.appelsDe('POST', '/compte/creer')).toHaveLength(1);
    await expect(cactus(page)).toContainText('Vite-1');
    await contexte.close();
  });
});
