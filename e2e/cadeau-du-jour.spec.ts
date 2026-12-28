import { nouveauDe } from '../packages/content/src/jeux';
import { expect, test, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/**
 * Le cadeau du jour : ouvert une fois sur la page des jeux, il donne sa part dans chaque jeu.
 * L'API est simulée ; elle compte les cadeaux comme la vraie (un par jour).
 */
test.use({ storageState: { cookies: [], origins: [] } });

const JOUEUR = '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f';

/** `numero` : cadeaux déjà ouverts les jours d'avant. */
async function fauxServeur(page: Page, numero: number) {
  const cadeau = { numero, aOuvrir: true };
  let ferme: unknown = null;
  let revision = 0;
  await page.route('**/api/**', (route) => {
    const chemin = new URL(route.request().url()).pathname;
    const methode = route.request().method();
    if (chemin === '/api/cadeau-jour') return route.fulfill({ json: cadeau });
    if (chemin === '/api/cadeau-jour/ouvrir') {
      if (cadeau.aOuvrir) cadeau.numero += 1;
      cadeau.aOuvrir = false;
      return route.fulfill({ json: cadeau });
    }
    if (chemin === '/api/ferme' && methode === 'GET')
      return route.fulfill({ json: { ferme, revision } });
    if (chemin === '/api/ferme') {
      ferme = (route.request().postDataJSON() as { ferme: unknown }).ferme;
      revision += 1;
      return route.fulfill({ json: { revision } });
    }
    return route.fulfill({ status: 404, json: { erreur: 'interne' } });
  });
  await page.addInitScript((id) => {
    if (localStorage.getItem('foliii.compte.v1')) return;
    localStorage.setItem('foliii.essai.sans-tuto', '1');
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 3e6 },
        joueur: { id, pseudo: 'Zoe', admin: false },
        revision: 0,
        enAttente: false,
      }),
    );
  }, JOUEUR);
  return { ferme: () => ferme as { pieces: number; cadeauJour?: number } | null };
}

const aOuvrir = (page: Page) => page.getByRole('button', { name: 'Cadeau du jour à ouvrir' });

test('Cadeau du jour : ouvert une fois, il sert dans tous les jeux', async ({ page }) => {
  const serveur = await fauxServeur(page, 0);
  await page.goto('/');
  await page.screenshot({ path: 'test-results/cadeau-attend.png' });
  await aOuvrir(page).click();
  const fenetre = page.getByRole('dialog', { name: 'Cadeau du jour' });
  await expect(fenetre.getByRole('listitem')).toHaveText([
    /Popcorn Farm.*20 pièces/,
    /Popcorn Metal.*Triple pois/,
    /Popcorn Pop.*Botte de foin/,
    /Popcorn Guard.*2 popcorns de plus/,
    /Popcorn Tricycle.*4 popcorns de plus/,
    /Popcorn Machine.*1 indice de plus/,
    /Popcorn Steam.*5 rouages en poche/,
    /Popcorn Cannon.*20 pièces/,
  ]);
  await page.screenshot({ path: 'test-results/cadeau-ouvert.png' });
  await fenetre.getByRole('button', { name: 'OK' }).click();
  // Ouvert, le paquet s'en va jusqu'au lendemain.
  await expect(fenetre).toBeHidden();
  await expect(aOuvrir(page)).toHaveCount(0);
  const relu = page.waitForResponse('**/api/cadeau-jour');
  await page.reload();
  await relu;
  await expect(page.getByRole('button', { name: 'Champions', exact: true })).toBeVisible();
  await expect(aOuvrir(page)).toHaveCount(0);

  await page.goto('/pop/?niveau=3');
  const cadeauPop = page.getByText('Ton cadeau du jour');
  await expect(page.getByRole('dialog').or(page.locator('canvas')).first()).toBeVisible();
  // Un essai de niveau ne dépense pas le cadeau ; le premier vrai niveau, si.
  await expect(cadeauPop).toBeHidden();
  await page.goto('/pop/');
  await page.getByRole('button', { name: 'Jouer' }).click();
  await expect(cadeauPop).toBeVisible();
  await page.screenshot({ path: 'test-results/cadeau-pop.png' });

  await page.goto('/farm/');
  await expect(page.getByTestId('accueil')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => serveur.ferme()?.cadeauJour, { timeout: 20_000 }).toBe(1);
});

test('Cadeau du jour : refermé pendant le ruban, il montre quand même son contenu', async ({
  page,
}) => {
  await fauxServeur(page, 0);
  await page.goto('/');
  await aOuvrir(page).click();
  const fenetre = page.getByRole('dialog', { name: 'Cadeau du jour' });
  await expect(fenetre).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fenetre.getByRole('listitem')).toHaveCount(8);
});

test('Popcorn Metal : l’arme du cadeau et la mission du jour sont sur la carte', async ({
  page,
}) => {
  await page.setViewportSize({ width: 860, height: 400 });
  await fauxServeur(page, 7);
  await page.addInitScript((id) => {
    const cle = `popcorn-metal.parties.${id}`;
    if (localStorage.getItem(cle)) return;
    const partie = {
      id: '11111111-1111-4111-8111-111111111111',
      heros: 'popcorn',
      joue: 90,
      niveaux: { potager: { medailles: ['fini'], score: 9000 } },
      enCours: null,
    };
    const place = { revision: 0, majLe: 1, aEnvoyer: false, idServeur: null, partie };
    localStorage.setItem(cle, JSON.stringify({ places: [place, null, null] }));
  }, JOUEUR);
  // La fenêtre « Du nouveau ! » est déjà vue (`e2e/metal.spec.ts` la vérifie).
  await page.addInitScript(
    (vu) => localStorage.setItem('foliii.nouveautes-vues.v1.metal', vu),
    nouveauDe('metal') ?? '',
  );
  await page.goto('/metal/');
  await page.getByRole('button', { name: 'CONTINUER' }).click();
  await rangerAutocollants(page, 'metal-1');
  const arme = page.getByRole('img', { name: /^Au départ/ });
  await expect(arme).toHaveAccessibleName('Au départ : Oignons-bombes, 35 s');
  await expect(arme).toContainText('x3');
  await expect(page.getByRole('button', { name: /^MISSION POTAGER/ })).toBeVisible();
  await page.screenshot({ path: 'test-results/metal-mission.png' });

  await page.getByRole('button', { name: /^MISSION/ }).click();
  await page.getByRole('button', { name: 'JOUER' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'jeu');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/metal-arme.png' });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'CARTE', exact: true }).click();
  await expect(arme).toContainText('x2');
});
