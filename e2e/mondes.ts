import { expect, type Locator, type Page } from '@playwright/test';

/** Départ vers les mondes d'aventure (Volcan, Jungle) par les jetons clavier de la scène. */

const CLE = 'foliii.ferme.v1';

export async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
export const lire = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);

/**
 * Une ferme avec deux cochons d'Inde et `xp`, puis chaque portail de `portails`, l'un après l'autre.
 * `mondes` : ce qui est déjà fait dans les mondes (adoptions, héros).
 */
export async function partirVers(
  page: Page,
  { xp, portails, mondes }: { xp: number; portails: readonly string[]; mondes?: object },
) {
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
    xp,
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
  const portail = (name: string) =>
    page.locator('.jeton-portail, .jeton-monde').getByRole('button', { name, exact: true });
  const premier = portail(portails[0]!);
  await expect(premier).toHaveCount(1, { timeout: 30_000 });
  if (mondes) {
    // La sauvegarde, remise à la dernière version par le jeu, avec ce qui est déjà fait.
    await expect.poll(async () => (await lire(page))?.version).toBeGreaterThan(5);
    const f = { ...(await lire(page)), mondes };
    await page.addInitScript(
      ([cle, brut]) => {
        if (sessionStorage.getItem('e2e.mondes')) return;
        sessionStorage.setItem('e2e.mondes', '1');
        localStorage.setItem(cle as string, brut as string);
      },
      [CLE, JSON.stringify(f)],
    );
    await page.reload();
    await expect(premier).toHaveCount(1, { timeout: 30_000 });
  }
  for (const nom of portails) {
    await expect(portail(nom)).toHaveCount(1, { timeout: 15_000 });
    await appuyer(portail(nom));
    await page.getByRole('button', { name: 'Partir', exact: true }).click();
  }
  await expect(page.locator('.jeton-monde button').first()).toBeAttached({ timeout: 10_000 });
}
