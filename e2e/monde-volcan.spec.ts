import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Le Mont Braise : partir par le portail du Volcan, toucher une Braise (jeton clavier), traverser
 * la rivière de pierre en pierre, puis gagner sa confiance (deux champignons) ; elle vient à la
 * ferme. Et la grimpe de Mimou : sans bouger, la mousse gagne ; rien n'est perdu, on peut rejouer.
 * Les règles et les robots sont testés dans apps/web/src/minigames/volcan/logique.test.ts.
 */

const CLE = 'foliii.ferme.v1';

async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const lire = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);

/** Une ferme de niveau 12 avec deux cochons d'Inde, déjà au Mont Braise. */
async function auMontBraise(page: Page, adoptes = 0) {
  const T0 = Date.now();
  const cochon = (id: string, nom: string, sexe: string) => ({
    id,
    nom,
    type: id,
    sexe,
    satiete: 90,
    hydratation: 90,
    bonheur: 90,
    dernierCalinLe: 0,
    neLe: T0 - 3_600_000,
  });
  const ferme = {
    version: 5,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: [cochon('popcorn', 'Popcorn', 'male'), cochon('chocolat', 'Chocolat', 'femelle')],
    carnet: { types: { popcorn: 1, chocolat: 1, americain: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 2,
    voyages: [],
    pieces: 100,
    xp: 2900,
    achats: [],
    villageois: [],
    envie: null,
    quete: { index: 0, progres: 0 },
    marche: {
      graine: 12345,
      arrivees: 1,
      envies: 1,
      prochaineArriveeLe: T0 + 3_600_000,
      prochaineEnvieLe: T0 + 3_600_000,
    },
  };
  await page.addInitScript(
    ([cle, brut]) => {
      if (sessionStorage.getItem('e2e.injecte')) return;
      sessionStorage.setItem('e2e.injecte', '1');
      localStorage.setItem(cle as string, brut as string);
    },
    [CLE, JSON.stringify(ferme)],
  );
  await page.goto('/farm/');
  const portail = page
    .locator('.jeton-portail')
    .getByRole('button', { name: 'Portail du Volcan', exact: true });
  await expect(portail).toHaveCount(1, { timeout: 30_000 });
  if (adoptes > 0) {
    // La sauvegarde, remise à la dernière version par le jeu, avec des Braise déjà adoptées.
    await expect.poll(async () => (await lire(page))?.version).toBeGreaterThan(5);
    const f = { ...(await lire(page)), mondes: { volcan: { adoptes } } };
    await page.addInitScript(
      ([cle, brut]) => {
        if (sessionStorage.getItem('e2e.braise')) return;
        sessionStorage.setItem('e2e.braise', '1');
        localStorage.setItem(cle as string, brut as string);
      },
      [CLE, JSON.stringify(f)],
    );
    await page.reload();
    await expect(portail).toHaveCount(1, { timeout: 30_000 });
  }
  await appuyer(portail);
  await page.getByRole('button', { name: 'Partir', exact: true }).click();
  await expect(page.locator('.jeton-monde button').first()).toBeAttached({ timeout: 10_000 });
}

test('suivre une Braise sur les pierres chaudes et gagner sa confiance', async ({ page }) => {
  test.setTimeout(240_000);
  await auMontBraise(page);
  await appuyer(page.getByRole('button', { name: 'Braise sauvage 1', exact: true }));
  const jeu = page.locator('.aventure.volcan');
  await expect(jeu).toHaveAttribute('data-tableau', 'pierres');
  await expect(jeu.getByText('Saute de pierre en pierre !')).toBeVisible();

  // Un plouf ne coûte que du temps : on recommence jusqu'à l'autre rive.
  let saut = 0;
  await expect(async () => {
    if ((await jeu.getAttribute('data-tableau')) === 'pierres') {
      const choix = jeu.locator('.aventure-clavier button');
      const n = await choix.count();
      if (n > 0) await choix.nth(saut++ % n).press('Enter', { timeout: 1_000 });
    }
    await expect(jeu).toHaveAttribute('data-tableau', 'souffle', { timeout: 300 });
  }).toPass({ timeout: 200_000, intervals: [50] });

  const jauge = jeu.getByRole('meter');
  await expect(jauge).toHaveAttribute('aria-valuenow', '0');
  const champignon = jeu.getByRole('button', { name: 'Champignon', exact: true });
  await champignon.click();
  await expect(jauge).toHaveAttribute('aria-valuenow', '3');
  await champignon.click();
  await expect(jeu).toHaveCount(0, { timeout: 15_000 });
  await expect
    .poll(async () => (await lire(page))?.mondes?.volcan?.adoptes, { timeout: 10_000 })
    .toBe(1);
});

test('la grimpe de Mimou : sans bouger, la mousse gagne ; on peut rejouer', async ({ page }) => {
  test.setTimeout(240_000);
  await auMontBraise(page, 2);
  const mimou = page.locator('.jeton-monde').getByRole('button', { name: 'Mimou', exact: true });
  await appuyer(mimou);
  const jeu = page.locator('.aventure.volcan');
  await jeu.getByRole('button', { name: 'Grimper', exact: true }).click();
  await expect(jeu.getByText('La mousse chaude te ramène en bas !')).toBeVisible({
    timeout: 200_000,
  });
  await expect(jeu.getByRole('button', { name: 'Rejouer', exact: true })).toBeVisible();
  // Le bouton Retour du téléphone sort de la grimpe sans quitter le jeu ; Mimou attend toujours.
  await page.goBack();
  await expect(jeu).toHaveCount(0);
  await expect(mimou).toBeAttached();
  expect((await lire(page)).mondes?.volcan?.heros?.retrouve ?? false).toBe(false);
});
