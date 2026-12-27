import { expect, test, type Page } from '@playwright/test';

/**
 * Page des jeux Foliii : connexion obligatoire (décision de Fabio, 12 décembre 2026), puis choix
 * du jeu (25 décembre 2026). Sans compte, on ne joue pas ; créer un compte demande un code
 * d'invitation. Ce fichier retire la clé qui saute la connexion (playwright.config.ts). L'API est simulée : aucun réseau réel.
 */
test.use({ storageState: { cookies: [], origins: [] } });

/**
 * Le tutoriel (carte de proposition d'une ferme ancienne) masquerait la bulle du cactus que ces
 * parcours lisent : on pose la clé qui le coupe (`CLE_ESSAI_SANS_TUTO`), sans toucher au compte.
 * Le tutoriel a son propre parcours : `tuto.spec.ts`.
 */
const CLE_SANS_TUTO = 'foliii.essai.sans-tuto';

const INVITATION = 'BIENVENUE';
const SECRET = 'carotte42';
const CLE_COMPTE = 'foliii.compte.v1';
const CLE_FERME = 'foliii.ferme.v1';

/** Faux serveur minimal : un compte « Trobim » existe déjà, sans ferme. */
async function fauxServeur(page: Page) {
  const joueurs = new Map([
    ['trobim', { id: crypto.randomUUID(), pseudo: 'Trobim', avatar: undefined as unknown }],
  ]);
  const fermes = new Map<string, { ferme: unknown; revision: number }>();
  const appels: string[] = [];
  let profil = {
    ...{ id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Trobim', admin: false },
    avatar: undefined as unknown,
  };
  const avis: unknown[] = [];
  await page.addInitScript((cle) => localStorage.setItem(cle, '1'), CLE_SANS_TUTO);
  const session = (id: string) => ({
    accessToken: `acces-${id}`,
    refreshToken: `refresh-${id}`,
    expireLe: Date.now() + 3_600_000,
  });
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const chemin = new URL(req.url()).pathname.replace(/^\/api/, '');
    const corps = req.postData() ? JSON.parse(req.postData()!) : {};
    appels.push(`${req.method()} ${chemin}`);
    const repondre = (status: number, json: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(json) });
    if (chemin === '/compte/entrer') {
      const j = joueurs.get(String(corps.pseudo).toLowerCase());
      if (!j || corps.codeSecret !== SECRET) return repondre(401, { erreur: 'identifiantsFaux' });
      return repondre(200, { session: session(j.id), joueur: { ...j, admin: false } });
    }
    if (chemin === '/compte/creer') {
      if (corps.invitation !== INVITATION) return repondre(400, { erreur: 'invitationInvalide' });
      const j = { id: crypto.randomUUID(), pseudo: corps.pseudo, avatar: corps.avatar };
      joueurs.set(corps.pseudo.toLowerCase(), j);
      fermes.set(j.id, { ferme: corps.ferme, revision: 1 });
      return repondre(201, {
        session: session(j.id),
        joueur: { ...j, admin: false },
        ferme: corps.ferme,
        revision: 1,
      });
    }
    if (chemin === '/compte/avatar' || chemin === '/compte/pseudo') {
      profil = { ...profil, ...corps };
      return repondre(200, { joueur: profil });
    }
    const id = (req.headers().authorization ?? '').replace(/^Bearer acces-/, '');
    const etat = fermes.get(id) ?? { ferme: null, revision: 0 };
    if (chemin === '/ferme' && req.method() === 'GET') return repondre(200, etat);
    if (chemin === '/ferme' && req.method() === 'PUT') {
      fermes.set(id, { ferme: corps.ferme, revision: etat.revision + 1 });
      return repondre(200, { revision: etat.revision + 1 });
    }
    if (chemin === '/amis') {
      return repondre(200, { amis: [], demandesRecues: [], demandesEnvoyees: [] });
    }
    if (chemin === '/avis') {
      avis.push(corps);
      return repondre(200, { ok: true });
    }
    if (chemin === '/champions') {
      const moi = [...joueurs.values()].find((j) => j.id === id) ?? profil;
      return repondre(200, {
        lignes: [
          {
            pseudo: moi.pseudo,
            avatar: moi.avatar,
            moi: true,
            niveaux: { farm: 10, metal: 4, pop: 46 },
          },
          {
            pseudo: 'Mila',
            avatar: 'peinture-reine',
            moi: false,
            niveaux: { farm: 8, metal: 5, pop: 95 },
          },
          {
            pseudo: 'Tom',
            avatar: 'dessin-pirate',
            moi: false,
            niveaux: { farm: 5, metal: 7, pop: 30 },
          },
          {
            pseudo: 'Lulu',
            avatar: 'dessin-magie',
            moi: false,
            niveaux: { farm: 6, metal: 1, pop: 62 },
          },
          { pseudo: 'Capucine', avatar: 'peinture-cactus', moi: false, niveaux: {} },
        ],
      });
    }
    return repondre(404, { erreur: 'interne' });
  });
  return { appels, avis };
}

const connexion = (page: Page) => page.getByRole('dialog', { name: 'Connexion' });
const choix = (page: Page) => page.getByTestId('choix-jeu');
const jouerFerme = (page: Page) => page.getByRole('link', { name: /^Jouer : Popcorn Farm/ });

/** Page des jeux : l'avatar du joueur, puis « Se déconnecter ». */
async function seDeconnecter(page: Page) {
  await page.getByRole('button', { name: 'Compte de Trobim', exact: true }).click();
  await expect(page.getByTestId('pseudo-connecte')).toHaveText('Trobim');
  await page.screenshot({ path: 'test-results/se-deconnecter.png' });
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click();
}

/** Note dans la page (`window.dits`) chaque phrase de Piquou, même si sa bulle s'en va vite. */
async function ecouterPiquou(page: Page) {
  await page.addInitScript(() => {
    const dits: string[] = [];
    (window as unknown as { dits: string[] }).dits = dits;
    new MutationObserver(() => {
      const texte = document.querySelector('[role=status][aria-label="Le cactus"]')?.textContent;
      if (texte && dits.at(-1) !== texte) dits.push(texte);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

/** Choisit la ferme et attend la fin de son chargement (elle s'ouvre toute seule). */
async function entrerDansLaFerme(page: Page, bienvenue?: string) {
  await jouerFerme(page).click();
  await expect(page).toHaveURL(/\/farm\/$/);
  // Le jeu est monté (sinon l'accueil « absent » voudrait dire « pas encore là »), puis chargé.
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached({
    timeout: 30_000,
  });
  await expect(page.getByTestId('accueil')).toBeHidden({ timeout: 30_000 });
  if (bienvenue) {
    // Sa bulle se replie après quelques secondes, vite passées sur une machine lente : on relit
    // tout ce que Piquou a dit depuis l'ouverture (voir `ecouterPiquou`).
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { dits: string[] }).dits.join(' | ')))
      .toContain(bienvenue);
  }
}

/** Un compte déjà ouvert sur l'appareil (une seule fois : « Se déconnecter » l'efface pour de bon). */
async function dejaConnecte(page: Page, admin = false) {
  await page.addInitScript(
    ([cle, admin]) => {
      if (sessionStorage.getItem('deja')) return;
      sessionStorage.setItem('deja', '1');
      localStorage.setItem(
        cle,
        JSON.stringify({
          session: {
            accessToken: 'acces-x',
            refreshToken: 'refresh-x',
            expireLe: Date.now() + 3e6,
          },
          joueur: { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Trobim', admin },
          revision: 0,
          enAttente: false,
        }),
      );
    },
    [CLE_COMPTE, admin] as const,
  );
}

test('@fumee connexion obligatoire, puis choix du jeu, puis la ferme', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const demandes: string[] = [];
  page.on('request', (r) => demandes.push(r.url()));
  await fauxServeur(page);
  await ecouterPiquou(page);
  await page.goto('/');

  await expect(connexion(page)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Foliii' })).toBeVisible();
  // Aucun bouton pour fermer ni pour jouer sans compte.
  await expect(connexion(page).getByRole('button', { name: /Fermer|Invité/ })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Entrer' })).toHaveAttribute('aria-selected', 'true');
  // Échap ne fait pas passer la connexion.
  await page.keyboard.press('Escape');
  await expect(connexion(page)).toBeVisible();
  await page.screenshot({ path: 'test-results/connexion.png' });

  // Mauvais code secret : message court, on reste sur la page.
  const f = page.getByTestId('compte-entrer');
  await f.getByLabel('Pseudo', { exact: true }).fill('Trobim');
  await f.getByLabel('Code secret', { exact: true }).fill('pasbon99');
  await f.locator('button[type=submit]').click();
  await expect(connexion(page)).toContainText('Pseudo ou code secret faux.');

  await f.getByLabel('Code secret', { exact: true }).fill(SECRET);
  await f.locator('button[type=submit]').click();
  await expect(connexion(page)).toBeHidden();
  await expect(choix(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Foliii' })).toBeVisible();
  await page.screenshot({ path: 'test-results/choix-jeu.png' });
  // Page légère : aucun modèle 3D n'est demandé avant de choisir la ferme.
  expect(demandes.filter((u) => u.includes('/modeles/'))).toEqual([]);

  await entrerDansLaFerme(page, 'Trobim');
  expect(erreurs).toEqual([]);
});

test('créer un compte demande un code d’invitation valable', async ({ page }) => {
  await fauxServeur(page);
  await ecouterPiquou(page);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Créer', exact: true }).click();
  const f = page.getByTestId('compte-creer');
  await f.getByLabel('Pseudo', { exact: true }).fill('Zozo-12');
  await f.getByLabel('Code secret', { exact: true }).fill(SECRET);
  await f.getByLabel('Encore une fois', { exact: true }).fill(SECRET);
  await f.getByLabel('Code d’invitation', { exact: true }).fill('FAUX');
  await f.locator('button[type=submit]').click();
  await expect(connexion(page)).toContainText('Ce code d’invitation ne marche pas.');

  await f.getByLabel('Code d’invitation', { exact: true }).fill(INVITATION);
  await f.locator('button[type=submit]').click();
  await page.getByRole('button', { name: 'Non, je suis Zozo-12' }).click();
  await expect(choix(page)).toBeVisible();
  await entrerDansLaFerme(page, 'Zozo-12');
});

test('le lien d’une invitation : compte sans taper le code, puis Foliii sur le téléphone @fumee', async ({
  page,
}) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const verifier = async (zone: string) => {
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const axe = await new AxeBuilder({ page }).include(zone).analyze();
    expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);
  };
  await fauxServeur(page);
  await page.goto(`/#i=${INVITATION}&l=fr`);
  await expect(page.getByTestId('connexion')).toContainText('Tu as une invitation !');
  await expect(page.getByRole('tab')).toHaveCount(0);
  const f = page.getByTestId('compte-creer');
  await expect(f.getByLabel('Code d’invitation')).toHaveCount(0);
  await verifier('[data-testid=connexion]');
  await page.screenshot({ path: 'test-results/invitation.png' });
  await f.getByLabel('Pseudo', { exact: true }).fill('Zozo-12');
  await f.getByLabel('Code secret', { exact: true }).fill(SECRET);
  await f.getByLabel('Encore une fois', { exact: true }).fill(SECRET);
  await f.locator('button[type=submit]').click();
  // D'abord la question au parent, qui a peut-être créé le compte.
  await page.getByRole('button', { name: 'Non, je suis Zozo-12' }).click();
  const installer = page.getByRole('dialog', { name: /^Mets Foliii sur ton/ });
  await expect(installer.getByRole('listitem')).toHaveCount(3);
  await verifier('.fenetre-installer');
  await page.screenshot({ path: 'test-results/installer.png' });
  expect(new URL(page.url()).hash).toBe('');

  // Le navigateur propose l'installation : un seul bouton remplace les gestes.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(e, {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(e);
  });
  await page.screenshot({ path: 'test-results/installer-bouton.png' });
  await installer.getByRole('button', { name: 'Installer' }).click();
  await expect(installer).toBeHidden();
  await expect(choix(page)).toBeVisible();
});

test('un joueur connecté ouvre une invitation : on lui dit de se déconnecter', async ({ page }) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  await expect(choix(page)).toBeVisible();
  // Collé dans la page déjà ouverte.
  await page.evaluate((code) => (location.hash = `i=${code}&l=tr`), INVITATION);
  const fenetre = page.getByRole('dialog', { name: 'Tu as une invitation !' });
  await expect(fenetre).toContainText('déconnecte-toi dans le menu');
  // Sur la fenêtre elle-même : elle n'a pas toujours déjà pris le focus.
  await fenetre.press('Escape');
  await expect(fenetre).toBeHidden();
});

test('une invitation qui ne marche plus : le champ revient ; « J’ai déjà un compte » mène à Entrer', async ({
  page,
}) => {
  await fauxServeur(page);
  await page.goto('/#i=VIEUX-CODE');
  const f = page.getByTestId('compte-creer');
  await f.getByLabel('Pseudo', { exact: true }).fill('Zozo-12');
  await f.getByLabel('Code secret', { exact: true }).fill(SECRET);
  await f.getByLabel('Encore une fois', { exact: true }).fill(SECRET);
  await f.locator('button[type=submit]').click();
  await expect(page.getByTestId('connexion')).toContainText('Ce code d’invitation ne marche pas.');
  await expect(f.getByLabel('Code d’invitation')).toHaveValue('VIEUX-CODE');
  await page.getByRole('button', { name: 'J’ai déjà un compte' }).click();
  await expect(page.getByTestId('compte-entrer')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
});

test('déjà connecté : droit au choix du jeu ; « Changer de jeu » y ramène depuis la ferme, « Se déconnecter » de là', async ({
  page,
}) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  await expect(choix(page)).toBeVisible();
  await entrerDansLaFerme(page);

  // Un câlin à Popcorn : la ferme de l'appareil garde sa trace.
  const popcorn = page.getByRole('button', { name: 'Popcorn', exact: true });
  await popcorn.focus();
  await popcorn.press('Enter');
  await page.getByRole('button', { name: 'Câlin', exact: true }).click();
  const calin = () =>
    page.evaluate(
      (c) => JSON.parse(localStorage.getItem(c) ?? 'null')?.cochons?.[0]?.dernierCalinLe ?? 0,
      CLE_FERME,
    );
  await expect.poll(calin).toBeGreaterThan(0);
  await page.keyboard.press('Escape');

  // « Changer de jeu », la seule sortie : retour au choix, toujours connecté, la ferme intacte.
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.getByRole('button', { name: /Sortir|déconnecter/ })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/changer-de-jeu.png' });
  await page.getByRole('link', { name: 'Changer de jeu', exact: true }).click();
  await expect(choix(page)).toBeVisible();
  expect(await calin()).toBeGreaterThan(0);
  await entrerDansLaFerme(page);
  expect(await calin()).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('link', { name: 'Changer de jeu', exact: true }).click();
  await seDeconnecter(page);
  await expect(connexion(page)).toBeVisible();
  // L'appareil repart d'une ferme neuve pour le joueur suivant (la sienne est dans son compte).
  expect(await calin()).toBe(0);
});

test('l’avatar et le pseudo : à la création, puis depuis le menu @fumee', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const verifier = async (zone: string) => {
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const axe = await new AxeBuilder({ page }).include(zone).analyze();
    expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);
  };
  const { appels } = await fauxServeur(page);
  await page.goto('/');
  await page.getByRole('tab', { name: 'Créer', exact: true }).click();
  const f = page.getByTestId('compte-creer');
  await f.getByRole('button', { name: 'Choisir ton avatar' }).click();
  await f.getByRole('button', { name: 'Peinture', exact: true }).click();
  await verifier('[data-testid=connexion]');
  await page.screenshot({ path: 'test-results/avatar-creation.png' });
  await f.getByRole('button', { name: 'Couronne', exact: true }).click();
  await expect(f.locator('.compte-avatar img')).toHaveAttribute('src', /peinture-reine/);

  await dejaConnecte(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Compte de Trobim', exact: true }).click();
  await page.getByRole('button', { name: /^Trobim/ }).click();
  const profil = page.getByRole('dialog', { name: 'Profil' });
  await profil.getByRole('button', { name: 'Dessin', exact: true }).click();
  await verifier('.fenetre-profil');
  await page.screenshot({ path: 'test-results/avatar-profil.png' });
  await profil.getByRole('button', { name: 'Star du rock', exact: true }).click();
  await expect(profil.locator('.ligne-joueur img')).toHaveAttribute('src', /dessin-rock/);
  await expect.poll(() => appels).toContain('PUT /compte/avatar');

  await profil.getByRole('button', { name: /^Trobim/ }).click();
  const pseudo = page.getByRole('dialog', { name: 'Pseudo' });
  await pseudo.getByLabel('Pseudo', { exact: true }).fill('Etoile-12');
  await page.screenshot({ path: 'test-results/pseudo.png' });
  await pseudo.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(profil.getByTestId('pseudo-connecte')).toHaveText('Etoile-12');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pseudo-connecte')).toHaveText('Etoile-12');
  // L'appareil s'en souvient.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Compte de Etoile-12' })).toBeVisible();
});

test('la ferme sans compte renvoie à la connexion ; « Se déconnecter » derrière l’avatar du joueur', async ({
  page,
}) => {
  await fauxServeur(page);
  // Le chargement de la ferme n'est jamais montré à qui n'a pas de compte, même un instant.
  const montres: string[] = [];
  page.on('console', (m) => m.text() === 'chargement-ferme' && montres.push(m.text()));
  await page.addInitScript(() => {
    const regarder = () => {
      const image = document.querySelector('#accueil-statique, .accueil-fond');
      if (image && getComputedStyle(image).visibility !== 'hidden') console.log('chargement-ferme');
      requestAnimationFrame(regarder);
    };
    regarder();
  });
  await page.goto('/farm/');
  await expect(connexion(page)).toBeVisible();
  expect(montres).toEqual([]);
  await dejaConnecte(page);
  await page.goto('/');
  await expect(choix(page)).toBeVisible();
  await seDeconnecter(page);
  await expect(connexion(page)).toBeVisible();
});

test('Popcorn Metal s’ouvre depuis le choix du jeu', async ({ page }) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Jouer : Popcorn Metal' }).click();
  await expect(page).toHaveURL(/\/metal\/$/);
  await expect(page).toHaveTitle(/Popcorn Metal/);
});

test('« Se déconnecter » avec une session expirée : ce qui attendait reste sur l’appareil', async ({
  page,
}) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  await entrerDansLaFerme(page);
  await page.goto('/');
  // Une action jouée sans réseau attend encore, et le serveur ne reconnaît plus la session.
  await page.evaluate(
    ([compte, ferme]) => {
      const c = JSON.parse(localStorage.getItem(compte!)!);
      localStorage.setItem(compte!, JSON.stringify({ ...c, revision: 1, enAttente: true }));
      const f = JSON.parse(localStorage.getItem(ferme!)!);
      localStorage.setItem(ferme!, JSON.stringify({ ...f, pieces: 777 }));
    },
    [CLE_COMPTE, CLE_FERME],
  );
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 401, json: { erreur: 'nonConnecte' } }),
  );
  await page.reload();
  await seDeconnecter(page);
  await expect(connexion(page)).toBeVisible();
  const pieces = await page.evaluate((c) => JSON.parse(localStorage.getItem(c)!).pieces, CLE_FERME);
  expect(pieces).toBe(777);
});

test('connexion et choix du jeu : pas de problème d’accessibilité grave', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const graves = async (zone: string) => {
    // Contrastes mesurés une fois l'apparition (fondu) terminée.
    await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
    const r = await new AxeBuilder({ page }).include(zone).analyze();
    return r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  };
  await fauxServeur(page);
  await page.goto('/');
  await expect(connexion(page)).toBeVisible();
  expect(await graves('[data-testid=connexion]')).toEqual([]);
  await dejaConnecte(page);
  await page.goto('/');
  await expect(choix(page)).toBeVisible();
  expect(await graves('[data-testid=choix-jeu]')).toEqual([]);
  await page.getByRole('button', { name: 'Champions', exact: true }).click();
  await expect(page.getByRole('listitem').first()).toBeVisible();
  expect(await graves('[data-testid=champions]')).toEqual([]);
});

test('ton avis depuis la page des jeux : humeur, jeu, texte, puis merci @fumee', async ({
  page,
}) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const serveur = await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  const bouton = page.getByRole('button', { name: 'Messages', exact: true });
  await page.screenshot({ path: 'test-results/avis-bouton.png' });
  await bouton.click();
  const donner = page.getByRole('button', { name: 'Donner ton avis' });
  await donner.click();
  const carte = page.getByRole('dialog', { name: 'Ton avis' });
  await carte.getByRole('radio', { name: 'J’adore' }).click();
  await carte.getByRole('button', { name: 'Popcorn Pop' }).click();
  await carte.getByLabel('Raconte-nous').fill('Encore plus de niveaux !');
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.screenshot({ path: 'test-results/avis-carte.png' });
  const axe = await new AxeBuilder({ page }).include('.carte-avis').analyze();
  expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);

  // Sans réseau : un mot dans la carte, et rien de ce qui est écrit n'est perdu.
  await page.route('**/api/avis', (r) => r.abort());
  await carte.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(carte.getByRole('alert')).toContainText('Pas de réseau');
  await expect(carte.getByLabel('Raconte-nous')).toHaveValue('Encore plus de niveaux !');
  await page.unroute('**/api/avis');
  await carte.getByRole('button', { name: 'Envoyer', exact: true }).click();

  const merci = page.getByRole('dialog', { name: 'Merci !' });
  await expect(merci).toBeVisible();
  await page.screenshot({ path: 'test-results/avis-merci.png' });
  await merci.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(merci).toBeHidden();
  await expect(bouton).toBeFocused();
  expect(serveur.avis).toEqual([
    { humeur: 'adore', texte: 'Encore plus de niveaux !', ecran: 'pop' },
  ]);

  // Le jeu est facultatif : un second appui l'enlève, et l'avis vaut pour tout Foliii.
  await bouton.click();
  await donner.click();
  await carte.getByRole('radio', { name: 'Bug' }).click();
  const metal = carte.getByRole('button', { name: 'Popcorn Metal' });
  await metal.click();
  await metal.click();
  await carte.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await merci.getByRole('button', { name: 'OK', exact: true }).click();
  expect(serveur.avis[1]).toEqual({ humeur: 'bug', texte: '', ecran: 'accueil' });

  // Échap revient au menu, puis le referme.
  await bouton.click();
  await donner.click();
  await expect(carte).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(carte).toBeHidden();
  await expect(donner).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(donner).toBeHidden();
  await expect(bouton).toBeFocused();
});

test('messages : la réponse et le cadeau de l’admin, puis le cadeau arrive à la ferme @fumee', async ({
  page,
}) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await fauxServeur(page);
  const creeLe = new Date().toISOString();
  const lettre = { de: 'Trobim', creeLe, lue: false, avis: null, cadeau: null };
  const lues: string[] = [];
  await page.route('**/api/lettres**', (r) =>
    r.fulfill({
      json: {
        lettres: [
          { ...lettre, id: 3, texte: 'Bravo !', cadeau: { quoi: 'pieces', nombre: 200 } },
          {
            ...lettre,
            id: 2,
            texte: 'Réparé !',
            avis: { humeur: 'bug', texte: 'Le nid clignote' },
          },
          { ...lettre, id: 1, texte: '', lue: true, cadeau: { quoi: 'indices', nombre: 2 } },
        ],
      },
    }),
  );
  await page.route('**/api/lettres/indices', (r) => r.fulfill({ json: { indices: [[1, 2]] } }));
  await page.route('**/api/lettres/*/lue', (r) => {
    lues.push(new URL(r.request().url()).pathname);
    return r.fulfill({ json: { ok: true } });
  });
  await dejaConnecte(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Messages, 2 nouveaux' }).click();
  const fenetre = page.getByRole('dialog');
  await expect(fenetre.getByRole('listitem')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.screenshot({ path: 'test-results/messages.png' });
  const axe = await new AxeBuilder({ page }).include('.fenetre-messages').analyze();
  expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);

  await fenetre.getByRole('button', { name: /^Réponse/ }).click();
  await expect(fenetre).toContainText('Le nid clignote');
  await expect(fenetre).toContainText('Réparé !');
  await page.screenshot({ path: 'test-results/messages-reponse.png' });
  await fenetre.getByRole('button', { name: 'OK' }).click();
  await fenetre.getByRole('button', { name: /^Cadeau.*Nouveau/ }).click();
  await expect(fenetre).toContainText('200 pièces');
  await page.screenshot({ path: 'test-results/messages-cadeau.png' });
  await fenetre.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.getByRole('button', { name: 'Messages', exact: true })).toBeFocused();
  expect(lues).toEqual(['/api/lettres/2/lue', '/api/lettres/3/lue']);
  // Les indices sont notés pour Popcorn Machine.
  const notes = await page.evaluate(() => localStorage.getItem('foliii.lettres.v1'));
  expect(JSON.parse(notes!).indices).toEqual([[1, 2]]);

  await entrerDansLaFerme(page);
  await expect(page.getByText('Un cadeau pour toi : 200 pièces !')).toBeVisible();
});

test('admin : ses outils sont dans le menu de la page des jeux, pour lui seul @fumee', async ({
  page,
}) => {
  await fauxServeur(page);
  const LINA = '0b9f5a52-2f0e-4a55-9d0c-3f4b8a1c2d3e';
  const NOAH = '1c8e6b63-3f1f-4b66-8e1d-4f5c9b2d3e4f';
  const cadeaux: unknown[] = [];
  const reglages: string[] = [];
  const dans = (jours: number) => new Date(Date.now() + jours * 864e5).toISOString();
  const invitation = { etat: 'libre', creeLe: dans(-4), expireLe: dans(26) };
  let demandee: unknown = null;
  let invitations: { id: number }[] = [
    { ...invitation, id: 1, apercu: 'AAAA', nom: 'Copain du judo', code: 'AAAA-BBBB-CCCC' },
    // Créée avant qu'on garde les codes : elle ne se renvoie pas.
    { ...invitation, id: 2, apercu: 'DDDD', nom: '' },
    { ...invitation, id: 3, apercu: 'EEEE', nom: 'École', etat: 'expiree', expireLe: dans(-1) },
    {
      ...invitation,
      id: 4,
      apercu: 'FFFF',
      nom: 'Cousins',
      etat: 'utilisee',
      utiliseePar: 'Maximiliane-2015',
      utiliseeLe: dans(-2),
    },
  ];
  let annonce: { id: number; texte: string } | null = null;
  let fermes = {};
  let amis = false;
  await page.route('**/api/accueil', (r) => r.fulfill({ json: { annonce, fermes } }));
  let lu = false;
  await page.addInitScript(() => {
    navigator.share = (d) => {
      Object.assign(window, { partage: d?.text });
      return Promise.resolve();
    };
  });
  await page.route('**/api/admin/**', (r) => {
    const chemin = new URL(r.request().url()).pathname;
    if (chemin.endsWith('/joueurs/Lina/code-secret'))
      return r.fulfill({ json: { codeTemporaire: 'ABCD2345' } });
    if (chemin.endsWith('/plantages')) return r.fulfill({ json: { plantages: [] } });
    if (chemin.endsWith('/statistiques')) {
      const venus = new URL(r.request().url()).searchParams.get('jours') === '30' ? 9 : 4;
      const bloque = { jeu: 'metal', niveau: 'pirates', joueurs: 6, bloques: 5, pasGagne: 1 };
      return r.fulfill({
        json: { joueurs: venus, gagnes: 64, jeux: { metal: 3 }, bloques: [bloque] },
      });
    }
    if (chemin.includes('/avis/')) {
      lu = true;
      return r.fulfill({ json: { ok: true } });
    }
    const methode = r.request().method();
    if (chemin.endsWith('/annonce')) {
      const corps = methode === 'POST' ? r.request().postDataJSON() : null;
      const finitLe = new Date(Date.now() + 864e5).toISOString();
      if (corps) annonce = { id: 7, texte: corps.texte };
      return r.fulfill({ json: { annonce: corps && { ...annonce, finitLe } } });
    }
    if (chemin.endsWith('/admin/jeux')) return r.fulfill({ json: { acces: {} } });
    if (chemin.endsWith('/sauvegardes')) {
      const jours = [{ id: 3, faiteLe: new Date(Date.now() - 864e5).toISOString(), niveau: 13 }];
      return r.fulfill({ json: { ferme: { niveau: 12, jours }, metal: [] } });
    }
    if (chemin.endsWith('/groupes')) return r.fulfill({ json: { groupes: [] } });
    if (chemin.includes('/invitations')) {
      if (methode === 'DELETE') {
        invitations = invitations.filter((i) => !chemin.endsWith(`/${i.id}`));
        return r.fulfill({ json: { ok: true } });
      }
      if (methode === 'GET') return r.fulfill({ json: { invitations } });
      demandee = r.request().postDataJSON();
      const { nom, places } = demandee as { nom: string; places: number };
      const code = 'FOLIII-AB12-CD34-EF56';
      invitations = [{ ...invitation, id: 9, apercu: 'FOLI', nom, code, places }, ...invitations];
      return r.fulfill({ status: 201, json: { code, expireLe: dans(30) } });
    }
    if (methode === 'PUT' || methode === 'DELETE' || chemin.includes('/sauvegardes/')) {
      reglages.push(
        `${methode} ${chemin.replace('/api/admin', '')} ${r.request().postData() ?? ''}`,
      );
      if (chemin.endsWith('/amis/' + NOAH)) amis = methode === 'PUT';
      if (chemin.endsWith('/jeux/pop')) fermes = { pop: 'travaux' };
      return r.fulfill({ json: { ok: true } });
    }
    if (chemin.endsWith('/amis'))
      return r.fulfill({
        json: { amis: amis ? [{ id: NOAH, pseudo: 'Noah', accepte: true }] : [] },
      });
    if (chemin.endsWith('/cadeaux')) {
      cadeaux.push(r.request().postDataJSON());
      return r.fulfill({ status: 201, json: { joueurs: 1 } });
    }
    const maintenant = new Date().toISOString();
    const joueur = {
      creeLe: maintenant,
      vuLe: maintenant,
      niveaux: { machine: 8 },
      testeur: false,
      pause: false,
    };
    return r.fulfill({
      json: {
        joueurs: [
          { ...joueur, id: LINA, pseudo: 'Lina', admin: false },
          { ...joueur, id: NOAH, pseudo: 'Noah', admin: false },
        ],
        avis: [
          {
            id: 1,
            pseudo: 'Lina',
            humeur: 'adore',
            texte: 'Trop bien',
            ecran: 'machine',
            version: null,
            lu,
            fait: lu,
            reponse: null,
            creeLe: maintenant,
          },
        ],
      },
    });
  });
  await dejaConnecte(page, true);
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Compte de Trobim', exact: true });
  // Un avis attend : le chiffre se voit sur l'engrenage, puis sur la ligne « Admin ».
  const attend = page.getByRole('button', { name: 'Compte de Trobim, Avis : 1' });
  await expect(attend).toHaveText('1');
  await attend.click();
  await page.screenshot({ path: 'test-results/admin-chiffre.png' });
  await page.getByRole('button', { name: /^Admin.*1$/ }).click();
  const outils = page.getByTestId('admin');
  // Tablette : la liste des joueurs est déjà là, à droite des tuiles.
  await expect(outils.getByTestId('admin-joueurs')).toBeVisible({
    visible: page.viewportSize()!.width >= 720,
  });

  // Un joueur : son niveau, puis un nouveau code secret.
  await outils.getByRole('button', { name: 'Joueurs' }).click();
  await outils.getByRole('searchbox', { name: 'Chercher' }).fill('lin');
  await expect(outils.getByRole('button', { name: /^Noah/ })).toHaveCount(0);
  await outils.getByRole('button', { name: /^Lina/ }).click();
  const fiche = outils.getByTestId('admin-fiche');
  await expect(fiche).toContainText('Dernière partie : aujourd’hui');
  await expect(fiche.getByRole('listitem').filter({ hasText: '9' })).toHaveCount(1);
  await fiche.getByRole('button', { name: 'Nouveau code' }).click();
  // L'ancien code ne marchera plus : on confirme.
  await fiche.getByRole('button', { name: 'Sûr ?' }).click();
  await expect(outils.getByTestId('admin-code-temporaire')).toContainText('ABCD2345');
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  const axe = await new AxeBuilder({ page }).include('[data-testid=admin]').analyze();
  expect(axe.violations.filter((v) => /critical|serious/.test(v.impact ?? ''))).toEqual([]);

  // Lui offrir 200 pièces.
  await fiche.getByRole('button', { name: 'Cadeau' }).click();
  await outils.getByRole('button', { name: '200' }).click();
  await outils.getByRole('textbox', { name: 'Un petit mot' }).fill('Bon anniversaire !');
  await outils.getByRole('button', { name: 'Envoyer à Lina' }).click();
  await expect(outils.getByText('C’est parti ! 1 joueur.')).toBeVisible();
  expect(cadeaux).toEqual([
    {
      envoi: expect.any(String),
      joueurId: LINA,
      texte: 'Bon anniversaire !',
      cadeau: { quoi: 'pieces', nombre: 200 },
    },
  ]);
  await outils.getByRole('button', { name: 'Retour' }).click();

  // Testeur, puis ami avec Noah, puis plus.
  await fiche.getByRole('switch', { name: /^Testeur/ }).click();
  await expect(fiche.getByRole('switch', { name: /^Testeur/ })).toBeChecked();
  await page.screenshot({ path: 'test-results/admin-fiche.png' });
  await fiche.getByRole('button', { name: 'Amis' }).click();
  await outils.getByRole('combobox').selectOption('Noah');
  await outils.getByRole('button', { name: 'Relier' }).click();
  await outils.getByRole('button', { name: 'Séparer Noah' }).click();
  await page.screenshot({ path: 'test-results/admin-amis.png' });
  await outils.getByRole('button', { name: 'Sûr ? Noah' }).click();
  await expect(outils.getByText('Pas encore d’ami.')).toBeVisible();
  expect(reglages).toEqual([
    `PUT /joueurs/${LINA}/testeur {"testeur":true}`,
    `PUT /joueurs/${LINA}/amis/${NOAH} `,
    `DELETE /joueurs/${LINA}/amis/${NOAH} `,
  ]);
  await outils.getByRole('button', { name: 'Retour' }).click();

  // Sa ferme d'hier, une pause, puis effacer Noah en recopiant son pseudo.
  await fiche.getByRole('button', { name: 'Revenir' }).click();
  await expect(outils.getByText('Maintenant : niveau 12')).toBeVisible();
  await outils.getByRole('button', { name: 'Rendre' }).click();
  await page.screenshot({ path: 'test-results/admin-revenir.png' });
  await outils.getByRole('button', { name: 'Sûr ?' }).click();
  await expect(outils.getByText('C’est fait !')).toBeVisible();
  await outils.getByRole('button', { name: 'Retour' }).click();
  await fiche.getByRole('button', { name: 'Pause' }).click();
  await fiche.getByRole('button', { name: 'Sûr ?' }).click();
  await expect(fiche.getByRole('button', { name: 'Reprendre' })).toBeVisible();
  await outils.getByRole('button', { name: 'Retour' }).click();
  await outils.getByRole('searchbox', { name: 'Chercher' }).fill('noah');
  await outils.getByRole('button', { name: /^Noah/ }).click();
  await fiche.getByRole('button', { name: 'Effacer' }).click();
  const pourDeBon = outils.getByRole('button', { name: 'Effacer pour de bon' });
  await outils.getByRole('textbox').fill('Lina');
  await expect(pourDeBon).toBeDisabled();
  await outils.getByRole('textbox').fill('noah');
  await page.screenshot({ path: 'test-results/admin-effacer.png' });
  await pourDeBon.click();
  await expect(outils.getByRole('button', { name: /^Lina/ })).toBeVisible();
  await expect(outils.getByRole('button', { name: /^Noah/ })).toHaveCount(0);
  expect(reglages.slice(3)).toEqual([
    `POST /joueurs/${LINA}/sauvegardes/3 `,
    `PUT /joueurs/${LINA}/pause {"pause":true}`,
    `DELETE /joueurs/${NOAH} {"pseudo":"noah"}`,
  ]);

  // Inviter : effacer celle dont personne ne s'est servi (effacer un joueur a ramené à la liste).
  await outils.getByRole('button', { name: 'Inviter' }).click();
  const liste = outils.getByTestId('admin-invitations');
  await expect(liste.getByRole('region', { name: 'En attente' })).toContainText('Encore 26 jours');
  await expect(liste.getByRole('button', { name: 'Renvoyer' })).toHaveCount(1);
  await expect(liste.getByRole('button', { name: 'Effacer' })).toHaveCount(3);
  await liste.getByRole('button', { name: 'Effacer École' }).click();
  await page.screenshot({ path: 'test-results/admin-invitations.png' });
  await liste.getByRole('button', { name: 'Sûr ?' }).click();
  await expect(liste.getByRole('region', { name: 'Expirées' })).toHaveCount(0);
  await expect(liste).toContainText('Maximiliane-2015');
  // Renvoyer celle du judo, puis en créer une avec un nom.
  await liste.getByRole('button', { name: 'Renvoyer Copain du judo' }).click();
  await expect(outils.getByTestId('admin-code-nouveau')).toContainText('AAAA-BBBB-CCCC');
  await outils.getByRole('button', { name: 'Retour' }).click();
  await liste.getByRole('button', { name: 'Nouvelle invitation' }).click();
  await outils.getByRole('textbox', { name: 'Pour qui ?' }).fill('Cousines');
  await page.screenshot({ path: 'test-results/admin-invitation-nouvelle.png' });
  await outils.getByRole('group', { name: 'Combien de personnes ?' }).getByText('5').click();
  await outils.getByRole('button', { name: '7 jours' }).click();
  await outils.getByRole('button', { name: '100 pièces' }).click();
  await outils.getByRole('button', { name: 'Lina', exact: true }).click();
  await page.screenshot({ path: 'test-results/admin-invitation-choix.png' });
  await outils.getByRole('button', { name: 'Créer' }).click();
  await expect(outils.getByTestId('admin-code-nouveau')).toContainText('Pour 5 personnes');
  expect(demandee).toEqual({
    nom: 'Cousines',
    places: 5,
    jours: 7,
    pieces: 100,
    amis: [LINA],
    groupe: null,
  });
  await expect(outils.getByTestId('admin-code-nouveau')).toContainText('FOLIII-AB12-CD34-EF56');
  // Le message se partage, dans la langue de l'invité, avec le lien qui porte le code.
  await expect(outils.getByRole('img', { name: 'Code à scanner' })).toBeVisible();
  await outils.getByRole('button', { name: 'Türkçe' }).click();
  await expect(outils.getByText('Davetini aç')).toContainText('/#i=FOLIII-AB12-CD34-EF56&l=tr');
  await outils.getByRole('button', { name: 'Partager' }).click();
  expect(await page.evaluate(() => (window as unknown as { partage: string }).partage)).toContain(
    'Davetini aç',
  );
  await page.screenshot({ path: 'test-results/admin-inviter.png', fullPage: true });

  await outils.getByRole('button', { name: 'Retour' }).click();
  await expect(liste).toContainText('Cousines');
  await expect(liste).toContainText('0 sur 5 sont là');

  // Les avis.
  await outils.getByRole('button', { name: 'Retour' }).click();
  // Téléphone : encore un retour jusqu'aux tuiles ; tablette : elles restent à gauche.
  const avis = outils.getByRole('button', { name: /^Avis.*1$/ });
  if (!(await avis.isVisible())) await outils.getByRole('button', { name: 'Retour' }).click();
  await avis.click();
  await expect(outils.getByText('Trop bien')).toBeVisible();
  await outils.getByRole('button', { name: 'Répondre' }).click();
  await outils.getByRole('textbox', { name: 'Ta réponse' }).fill('Merci Lina !');
  await outils.getByRole('button', { name: 'Envoyer' }).click();
  await expect(outils.getByTestId('admin-avis')).toContainText('Ta réponse');
  await outils.getByRole('button', { name: 'Fait', exact: true }).click();
  await expect(outils.getByText('Aucun avis ici.')).toBeVisible();

  // Les statistiques.
  const stats = outils.getByRole('button', { name: 'Statistiques' });
  if (!(await stats.isVisible())) await outils.getByRole('button', { name: 'Retour' }).click();
  await stats.click();
  await expect(outils.getByText('joueurs venus')).toBeVisible();
  await expect(outils.getByText('Monde 2, niveau 2')).toBeVisible();
  await expect(outils.getByText('5 sur 6 l’ont raté 3 fois ou plus')).toBeVisible();
  await outils.getByRole('button', { name: '30 jours' }).click();
  await expect(outils.getByRole('definition').first()).toHaveText('9');
  await page.screenshot({ path: 'test-results/admin-statistiques.png' });

  // Une nouvelle pour tous, et un jeu fermé un moment.
  const tuile = async (name: string) => {
    const t = outils.getByRole('button', { name, exact: true });
    if (!(await t.isVisible())) await outils.getByRole('button', { name: 'Retour' }).click();
    await t.click();
  };
  await tuile('Nouvelles');
  await outils.getByRole('textbox', { name: 'Ton message' }).fill('Six nouveaux casse-têtes !');
  await page.screenshot({ path: 'test-results/admin-nouvelles.png' });
  await outils.getByRole('button', { name: 'Publier pour tous' }).click();
  await expect(outils.getByText(/^En ligne jusqu’au/)).toBeVisible();
  await tuile('Jeux');
  await outils
    .getByRole('group', { name: 'Popcorn Pop' })
    .getByRole('button', { name: 'Fermé' })
    .click();
  await expect.poll(() => reglages.at(-1)).toBe('PUT /jeux/pop {"acces":"ferme"}');
  await page.screenshot({ path: 'test-results/admin-jeux.png' });
  await page.keyboard.press('Escape');
  await expect(outils).toBeHidden();
  await expect(page.getByTestId('annonce')).toContainText('Six nouveaux casse-têtes !');
  await expect(page.getByRole('img', { name: 'Popcorn Pop : En travaux' })).toBeVisible();
  await page.screenshot({ path: 'test-results/annonce.png' });
  // Même par son adresse, le jeu fermé renvoie ici ; la nouvelle rangée ne revient pas.
  await page.getByTestId('annonce').getByRole('button', { name: 'OK' }).click();
  await page.goto('/pop/');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('img', { name: 'Popcorn Pop : En travaux' })).toBeVisible();
  await expect(page.getByTestId('annonce')).toHaveCount(0);
  // Serveur injoignable : fermé la dernière fois, il le reste.
  await page.route('**/api/accueil', (r) => r.abort());
  await page.reload();
  await expect(page.getByRole('img', { name: 'Popcorn Pop : En travaux' })).toBeVisible();
  await attend.or(menu).click();
  await page.getByRole('button', { name: 'Admin' }).click();
  await page.keyboard.press('Escape');
  // Plus rien n'attend : le chiffre est parti.
  await expect(menu).toBeFocused();

  // Ils ont quitté le menu de la ferme.
  await entrerDansLaFerme(page);
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.getByTestId('pseudo-connecte')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0);
});

test('compte en pause : un mot gentil, et les jeux attendent', async ({ page }) => {
  await fauxServeur(page);
  let pause = true;
  await page.route('**/api/accueil', (r) =>
    pause
      ? r.fulfill({ status: 403, json: { erreur: 'enPause' } })
      : r.fulfill({ json: { annonce: null, fermes: {} } }),
  );
  await dejaConnecte(page);
  await page.goto('/');
  const mot = page.getByRole('dialog', { name: 'Petite pause' });
  await expect(mot).toContainText('Tout est bien gardé');
  await page.keyboard.press('Escape');
  await expect(mot).toBeVisible();
  await page.screenshot({ path: 'test-results/pause.png' });
  await page.goto('/pop/');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('img', { name: 'Popcorn Pop : En pause' })).toBeAttached();
  // La pause est finie : tout se rouvre.
  pause = false;
  await page.reload();
  await expect(page.getByTestId('choix-jeu')).toBeVisible();
  await expect(mot).toHaveCount(0);
  // Un nouveau code pendant une pause : session refusée, le mot ne reste pas collé.
  pause = true;
  await page.reload();
  await expect(mot).toBeVisible();
  await page.route(/api\/(accueil|compte\/rafraichir)$/, (r) =>
    r.fulfill({ status: 401, json: { erreur: 'nonConnecte' } }),
  );
  await page.reload();
  await expect(mot).toHaveCount(0);
});

test('un joueur qui n’est pas admin ne voit pas les outils', async ({ page }) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Compte de Trobim', exact: true }).click();
  await expect(page.getByTestId('pseudo-connecte')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Admin', exact: true })).toHaveCount(0);
});

test('page des jeux : niveaux, « Nouveau ! », et la page qui défile sous le logo @fumee', async ({
  page,
}) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.route('**/api/champions', (r) =>
    r.fulfill({
      json: {
        lignes: [
          {
            pseudo: 'Trobim',
            avatar: 'feutrine-popcorn',
            moi: true,
            niveaux: { farm: 22, metal: 4, pop: 0 },
          },
        ],
      },
    }),
  );
  await page.goto('/?saison=hiver&moment=jour');

  // Dans le coin de la carte : le niveau où l'on en est, rien pour un jeu pas commencé.
  await expect(page.getByRole('link', { name: 'Jouer : Popcorn Farm, niveau 23' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Jouer : Popcorn Pop, Nouveau !', exact: true }),
  ).toBeVisible();
  // Tout en haut, la première carte est bien sous la ligne du logo, qui ne bouge pas ensuite.
  const mesure = () =>
    page.evaluate(() => {
      const boite = (q: string) => document.querySelector(q)!.getBoundingClientRect();
      const defile = document.querySelector('.portail-defile')!;
      return {
        logo: boite('.portail-logo').top,
        sousLeLogo: boite('.portail-jeux').top - boite('.portail-haut').bottom,
        large: defile.scrollWidth <= defile.clientWidth,
        cochonsSousLesJeux: boite('.cochon-popcorn').top >= boite('.portail-jeux').bottom,
        defile: defile.scrollTop,
        reste: Math.round(window.innerHeight - boite('.cochon-popcorn').bottom),
      };
    });
  const haut = await mesure();
  expect(haut.sousLeLogo).toBeGreaterThan(0);
  expect(haut).toMatchObject({ large: true, cochonsSousLesJeux: true });
  await page.screenshot({ path: 'test-results/page-des-jeux.png' });
  // En bas de la page : Popcorn et Chocolat, en entier.
  await page.getByRole('button', { name: 'Caresser Chocolat' }).click();
  await page.locator('.portail-defile').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  const bas = await mesure();
  expect(bas.logo).toBe(haut.logo);
  // Sur téléphone, les cartes passent sous la ligne du haut : effacées, elles ne se touchent plus.
  if (page.viewportSize()!.width < 600) {
    expect(bas.defile).toBeGreaterThan(0);
    const touche = await page.evaluate(
      () => document.elementFromPoint(window.innerWidth / 4, 4)?.closest('a') ?? null,
    );
    expect(touche).toBeNull();
  }
  expect(bas.reste).toBeGreaterThanOrEqual(0);
  await page.screenshot({ path: 'test-results/page-des-jeux-bas.png' });

  // « Nouveau ! » s'en va dès qu'on est entré dans le jeu.
  const metal = page.getByRole('link', { name: /^Jouer : Popcorn Metal/ });
  await expect(metal).toHaveAccessibleName(/Nouveau/);
  await metal.click();
  await expect(page).toHaveURL(/\/metal\//);
  await page.goto('/');
  await expect(metal).not.toHaveAccessibleName(/Nouveau/);
});

test('champions : tous les jeux, puis un onglet par jeu', async ({ page }) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  await page.goto('/');
  const tuile = page.getByRole('button', { name: 'Champions', exact: true });
  await tuile.click();
  const course = page.getByRole('dialog', { name: 'Champions' });
  // 8 × 20 + 5 × 30 + 95 × 2 = 500 : Mila passe devant Trobim (412).
  await expect(course.getByRole('listitem').nth(0)).toContainText(/1Mila.*500/);
  await expect(course.getByRole('listitem').nth(1)).toContainText(/2TrobimToi.*412/);
  await expect(course.getByRole('listitem').nth(4)).toContainText(/5Capucine.*0/);
  // Rien ne dépasse de l'écran sur le côté.
  expect(
    await course.evaluate((e) => e.querySelector('.courrier-defile')!.scrollWidth <= e.clientWidth),
  ).toBe(true);
  await page.screenshot({ path: 'test-results/champions.png' });
  // L'onglet d'un jeu : ce que rapporte un niveau, et le classement de ce jeu seulement.
  await course.getByRole('button', { name: 'Farm', exact: true }).click();
  await expect(course.getByRole('status')).toHaveText('1 niveau gagné = 20 points');
  await expect(course.getByRole('listitem').nth(0)).toContainText(/1TrobimToi200/);
  await expect(course.getByRole('listitem')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/champions-farm.png' });
  await course.getByRole('button', { name: 'Metal', exact: true }).click();
  await expect(course.getByRole('status')).toContainText('= 20 à 45 points');
  await course.getByRole('button', { name: 'Machine', exact: true }).click();
  await expect(course.getByRole('status')).toContainText('Personne n’a encore gagné de niveau ici');
  await page.keyboard.press('Escape');
  await expect(course).toBeHidden();
  await expect(tuile).toBeFocused();
});

test('champions : panne puis « Réessayer », et joueur sans copain', async ({ page }) => {
  await fauxServeur(page);
  await dejaConnecte(page);
  // La page le demande aussi pour ses pastilles : la panne dure jusqu'à « Réessayer ».
  let panne = true;
  await page.route('**/api/champions', (r) => {
    if (panne) return r.fulfill({ status: 500, json: { erreur: 'interne' } });
    const moi = {
      pseudo: 'Trobim',
      avatar: 'feutrine-popcorn',
      moi: true,
      niveaux: { farm: 1, metal: 0, pop: 0 },
    };
    return r.fulfill({ json: { lignes: [moi] } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Champions', exact: true }).click();
  const course = page.getByRole('dialog', { name: 'Champions' });
  await expect(course.getByRole('alert')).toBeVisible();
  panne = false;
  await course.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(course).toContainText('Ajoute des copains dans le menu');
  await expect(course.getByRole('alert')).toHaveCount(0);
  await expect(course.getByRole('listitem')).toContainText(/1TrobimToi20/);
  await page.screenshot({ path: 'test-results/champions-seul.png' });
  await course.getByRole('button', { name: 'Fermer', exact: true }).click();
  await expect(course).toBeHidden();
});
