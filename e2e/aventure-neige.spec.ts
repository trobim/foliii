import { expect, test, type Locator, type Page } from '@playwright/test';
import { sansPeindre } from './images';

/**
 * L'aventure du Mont Givre : partir par la porte de glace, toucher un Givre (jeton clavier), suivre
 * les pistes, s'approcher de cachette en cachette, puis gagner sa confiance (deux champignons : pas
 * besoin de viser) ; il vient à la ferme. Et la glissade : toucher Poupi quand sa grotte est ouverte.
 * Les règles et les robots sont testés dans apps/web/src/minigames/aventure/logique.test.ts.
 */

const CLE = 'foliii.ferme.v1';

async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const lire = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);

/** Une ferme de niveau 10 avec deux cochons d'Inde ; `neige` : l'état du Mont Givre. */
async function auMontGivre(page: Page, givreAdoptes = 0) {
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
    xp: 1900,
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
  const porte = page.locator('.jeton-porte button');
  await expect(porte).toHaveCount(1, { timeout: 30_000 });
  if (givreAdoptes > 0) {
    // La sauvegarde, remise à la dernière version par le jeu, avec des Givre déjà adoptés.
    await expect
      .poll(async () => (await lire(page))?.neige?.givreAdoptes, { timeout: 20_000 })
      .toBe(0);
    const f = await lire(page);
    f.neige.givreAdoptes = givreAdoptes;
    await page.addInitScript(
      ([cle, brut]) => {
        if (sessionStorage.getItem('e2e.givre')) return;
        sessionStorage.setItem('e2e.givre', '1');
        localStorage.setItem(cle as string, brut as string);
      },
      [CLE, JSON.stringify(f)],
    );
    await page.reload();
    await expect(porte).toHaveCount(1, { timeout: 30_000 });
  }
  await appuyer(porte);
  await page.getByRole('button', { name: 'Partir', exact: true }).click();
  await expect(page.locator('.jeton-mont-givre button').first()).toBeAttached({ timeout: 10_000 });
}

test('suivre un Givre dans la forêt et gagner sa confiance', async ({ page }) => {
  test.setTimeout(240_000);
  await auMontGivre(page);
  await appuyer(page.getByRole('button', { name: 'Givre sauvage 1', exact: true }));

  const aventure = page.locator('.aventure');
  await expect(aventure).toHaveAttribute('data-tableau', 'pistes');
  await expect(aventure.getByText('Quelle piste est fraîche ?')).toBeVisible();

  // Une fausse piste ne coûte que du temps : un carton le dit, puis trois nouvelles pistes.
  const barre = aventure.locator('.aventure-clavier');
  const fraiche = async () => Number(await barre.getAttribute('data-libre'));
  await appuyer(barre.getByRole('button').nth(((await fraiche()) + 1) % 3));
  await expect(aventure.locator('.aventure-carton')).toBeVisible({ timeout: 60_000 });
  await expect(barre.getByRole('button').first()).toBeEnabled({ timeout: 15_000 });
  // La fraîche mène à la clairière.
  await appuyer(barre.getByRole('button').nth(await fraiche()));
  await expect(aventure).toHaveAttribute('data-tableau', 'approche', { timeout: 60_000 });

  // De cachette en cachette, quand le Givre regarde ailleurs. Regarder et partir dans la même
  // image : sur une machine lente, un appui venu d'ici arriverait trop tard.
  await page.waitForFunction(
    () => {
      const tableau = document.querySelector('.aventure')?.getAttribute('data-tableau');
      if (tableau !== 'approche') return true;
      const barre = document.querySelector<HTMLElement>('.aventure-clavier');
      barre?.querySelectorAll('button')[Number(barre.dataset.libre ?? -1)]?.click();
      return false;
    },
    undefined,
    { timeout: 100_000 },
  );
  await expect(aventure).toHaveAttribute('data-tableau', 'moment');

  // Offrir compte toujours : un flocon de plus (dans le vert), ou un essai de moins.
  const jauge = aventure.getByRole('meter');
  await expect(async () => {
    await aventure.getByRole('button', { name: 'Offrir', exact: true }).click();
    const flocons = Number(await jauge.getAttribute('aria-valuenow'));
    const deuxEssais = await aventure.getByRole('img', { name: 'Essais : 2' }).count();
    expect(flocons + deuxEssais).toBeGreaterThan(0);
  }).toPass({ timeout: 15_000 });
  // Deux champignons (3 flocons chacun) suffisent ensuite.
  const champignon = aventure.getByRole('button', { name: 'Champignon', exact: true });
  await champignon.click();
  await expect(jauge).toHaveAttribute('aria-valuenow', /^[34]$/);
  await champignon.click();
  await expect(aventure).toHaveCount(0, { timeout: 15_000 });

  await expect
    .poll(async () => (await lire(page))?.neige?.givreAdoptes, { timeout: 10_000 })
    .toBe(1);
});

test('la glissade de Poupi : sans bouger, il gagne ; rien n’est perdu, on peut rejouer', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await auMontGivre(page, 2);
  const poupi = page.locator('.jeton-mont-givre').getByRole('button', { name: 'Poupi' });
  await appuyer(poupi);
  const course = page.locator('.course.glissade');
  await course.getByRole('button', { name: 'Glisser', exact: true }).click();
  await sansPeindre(page, () =>
    expect(course.getByText('Poupi arrive premier !')).toBeVisible({ timeout: 150_000 }),
  );
  await expect(course.getByRole('button', { name: 'Rejouer', exact: true })).toBeVisible();
  await course.getByRole('button', { name: 'Sortir', exact: true }).click();
  await expect(course).toHaveCount(0);
  // Il est toujours dans sa grotte, prêt pour la revanche.
  await expect(poupi).toBeAttached();
  expect((await lire(page)).neige.poupi.retrouve).toBe(false);

  // Le bouton Retour du téléphone sort de la glissade sans quitter le jeu.
  await appuyer(poupi);
  await expect(course).toHaveCount(1);
  await page.goBack();
  await expect(course).toHaveCount(0);
  await expect(poupi).toBeAttached();
});
