import { expect, test, type Page } from '@playwright/test';

/**
 * Écran d'accueil et connexion obligatoire (décision de Fabio, 12 décembre 2026) : sans compte,
 * on ne joue pas ; créer un compte demande un code d'invitation. Ce fichier retire la clé qui
 * saute l'accueil (playwright.config.ts). L'API est simulée : aucun réseau réel.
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
  const joueurs = new Map([['trobim', { id: crypto.randomUUID(), pseudo: 'Trobim' }]]);
  const fermes = new Map<string, { ferme: unknown; revision: number }>();
  const appels: string[] = [];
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
      const j = { id: crypto.randomUUID(), pseudo: corps.pseudo };
      joueurs.set(corps.pseudo.toLowerCase(), j);
      fermes.set(j.id, { ferme: corps.ferme, revision: 1 });
      return repondre(201, {
        session: session(j.id),
        joueur: { ...j, admin: false },
        ferme: corps.ferme,
        revision: 1,
      });
    }
    const id = (req.headers().authorization ?? '').replace(/^Bearer acces-/, '');
    const etat = fermes.get(id) ?? { ferme: null, revision: 0 };
    if (chemin === '/ferme' && req.method() === 'GET') return repondre(200, etat);
    if (chemin === '/ferme' && req.method() === 'PUT') {
      fermes.set(id, { ferme: corps.ferme, revision: etat.revision + 1 });
      return repondre(200, { revision: etat.revision + 1 });
    }
    return repondre(404, { erreur: 'interne' });
  });
  return { appels };
}

const accueil = (page: Page) => page.getByTestId('accueil');
const connexion = (page: Page) => page.getByRole('dialog', { name: 'Connexion' });
const jouer = (page: Page) => page.getByRole('button', { name: 'Jouer', exact: true });

async function passerAccueil(page: Page) {
  await page.goto('/');
  await expect(accueil(page)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Guinea Pig Foliii' }).first()).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Chargement de la ferme' })).toBeVisible();
  // La ferme se charge derrière : « Jouer » arrive à la fin du chargement.
  await expect(jouer(page)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
}

test('@fumee accueil puis connexion obligatoire : pas de jeu sans compte', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await fauxServeur(page);
  await passerAccueil(page);
  await page.screenshot({ path: 'test-results/accueil-pret.png' });
  await jouer(page).click();

  await expect(accueil(page)).toBeHidden();
  await expect(connexion(page)).toBeVisible();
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
  await expect(page.getByRole('status', { name: 'Le cactus' })).toContainText('Trobim');
  await expect(page.getByRole('button', { name: 'Popcorn', exact: true })).toBeAttached();
  expect(erreurs).toEqual([]);
});

test('créer un compte demande un code d’invitation valable', async ({ page }) => {
  await fauxServeur(page);
  await passerAccueil(page);
  await jouer(page).click();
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
  await expect(connexion(page)).toBeHidden();
  await expect(page.getByRole('status', { name: 'Le cactus' })).toContainText('Zozo-12');
});

test('déjà connecté sur l’appareil : « Jouer » mène droit à la ferme ; Sortir ramène à la connexion', async ({
  page,
}) => {
  await fauxServeur(page);
  await page.addInitScript(
    ([cle]) => {
      if (localStorage.getItem(cle)) return;
      localStorage.setItem(
        cle,
        JSON.stringify({
          session: {
            accessToken: 'acces-x',
            refreshToken: 'refresh-x',
            expireLe: Date.now() + 3e6,
          },
          joueur: { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Trobim', admin: false },
          revision: 0,
          enAttente: false,
        }),
      );
    },
    [CLE_COMPTE],
  );
  await passerAccueil(page);
  await jouer(page).click();
  await expect(accueil(page)).toBeHidden();
  await expect(connexion(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Réglages' })).toBeVisible();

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

  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Sortir', exact: true }).click();
  await expect(connexion(page)).toBeVisible();
  // L'appareil repart d'une ferme neuve pour le joueur suivant (la sienne est dans son compte).
  expect(await calin()).toBe(0);
});

test('accueil et connexion : pas de problème d’accessibilité grave', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  await fauxServeur(page);
  await passerAccueil(page);
  let r = await new AxeBuilder({ page }).include('[data-testid=accueil]').analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  await jouer(page).click();
  await expect(connexion(page)).toBeVisible();
  // Contrastes mesurés une fois l'apparition (fondu) terminée.
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
  r = await new AxeBuilder({ page }).include('[data-testid=connexion]').analyze();
  expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
});
