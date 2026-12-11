import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Parcours de soins de J1 (issue #6), écrits à partir du contrat d'écran :
 * noms accessibles, rôles ARIA et clé localStorage `foliii.ferme.v1`.
 */

const DEPART = new Date('2030-01-01T10:00:00');
const CLE = 'foliii.ferme.v1';

async function ouvrir(page: Page) {
  await page.clock.install({ time: DEPART });
  await page.goto('/');
  await expect(page.getByRole('meter', { name: 'Satiété de Mimou' })).toBeVisible();
}

const jauge = (page: Page, nom: string) => page.getByRole('meter', { name: nom });
const valeur = async (page: Page, nom: string) =>
  Number(await jauge(page, nom).getAttribute('aria-valuenow'));
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom });
const cactus = (page: Page) => page.getByRole('status', { name: 'Le cactus' });
const reaction = (page: Page) => page.getByRole('status', { name: 'Réaction' });

/** Fait passer le temps. fastForward déclenche l'horloge de l'écran (toutes les 5 s) une fois ;
 * on évite runFor(long) car il rejoue des centaines d'images WebGL logicielles. */
async function passerLeTemps(page: Page, heures: number) {
  await page.clock.fastForward(heures * 3_600_000);
  await page.clock.runFor(200);
}

test.describe('Première visite et retour', () => {
  test('le cactus dit bonjour, puis re-bonjour après rechargement, jauges gardées', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(cactus(page)).toContainText(/Bonjour ! Je suis Piquou le cactus/);
    await expect(cactus(page)).toContainText('Mimou et Poupi');

    await bouton(page, 'Foin').click();
    await bouton(page, 'Eau').click();
    const satiete = await valeur(page, 'Satiété de Mimou');
    const eau = await valeur(page, 'Eau de Mimou');
    expect(satiete).toBeGreaterThan(80);
    expect(await page.evaluate((c) => localStorage.getItem(c), CLE)).not.toBeNull();

    await page.reload();
    // Juste après le rechargement, avant toute action.
    await expect(cactus(page)).toContainText(/Re-bonjour ! Mimou et Poupi t.attendaient/);
    await expect(cactus(page)).not.toContainText('Je suis Piquou');
    expect(await valeur(page, 'Satiété de Mimou')).toBe(satiete);
    expect(await valeur(page, 'Eau de Mimou')).toBe(eau);
  });

  test('une sauvegarde invalide donne une nouvelle ferme, sans plantage', async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem(c, '{"n_importe":"quoi"}'), CLE);
    await ouvrir(page);
    await expect(cactus(page)).toContainText(/Bonjour ! Je suis Piquou/);
    expect(await valeur(page, 'Satiété de Mimou')).toBe(80);
  });
});

test.describe('Soins de base', () => {
  test('le foin fait monter la satiété de Mimou, pas celle de Poupi', async ({ page }) => {
    await ouvrir(page);
    expect(await valeur(page, 'Satiété de Mimou')).toBe(80);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    expect(await valeur(page, 'Satiété de Mimou')).toBeGreaterThan(80);
    await bouton(page, /^Poupi/).click();
    expect(await valeur(page, 'Satiété de Poupi')).toBe(80);
  });

  test("l'eau fait monter l'eau", async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 2);
    const avant = await valeur(page, 'Eau de Mimou');
    expect(avant).toBeLessThan(80);
    await bouton(page, 'Eau').click();
    expect(await valeur(page, 'Eau de Mimou')).toBeGreaterThan(avant);
  });

  test('nettoyer remet la propreté à 100', async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    expect(await valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    await bouton(page, 'Nettoyer').click();
    expect(await valeur(page, 'Propreté de la cabane')).toBe(100);
    await expect(reaction(page)).toContainText(/propre/i);
  });

  test('nettoyer une cabane déjà propre est refusé gentiment', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Nettoyer').click();
    await expect(reaction(page)).toContainText(/déjà toute propre/);
    expect(await valeur(page, 'Propreté de la cabane')).toBe(100);
  });

  test('un cochon rassasié refuse gentiment à manger', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/ventre plein/);
    expect(await valeur(page, 'Satiété de Mimou')).toBe(100);
  });
});

test.describe('Câlins', () => {
  test('deux câlins de suite : le second est refusé gentiment', async ({ page }) => {
    await ouvrir(page);
    const avant = await valeur(page, 'Bonheur de Mimou');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/\S/);
    const apres = await valeur(page, 'Bonheur de Mimou');
    expect(apres).toBeGreaterThan(avant);

    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/a adoré ce câlin.*Encore un dans un petit moment/);
    expect(await valeur(page, 'Bonheur de Mimou')).toBe(apres);
  });

  test('un câlin redevient possible après 15 secondes', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Câlin').click();
    await page.clock.fastForward(20_000);
    const avant = await valeur(page, 'Bonheur de Mimou');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).not.toContainText(/Encore un dans un petit moment/);
    expect(await valeur(page, 'Bonheur de Mimou')).toBeGreaterThanOrEqual(avant);
  });
});

test.describe('Champignons exotiques', () => {
  test('3 champignons acceptés, le 4e est refusé', async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3); // satiété ~35 : de la place pour 3 x 15
    const champi = bouton(page, /^Champignons exotiques/);
    for (let i = 0; i < 3; i++) {
      const avant = await valeur(page, 'Satiété de Mimou');
      await champi.click();
      await expect.poll(() => valeur(page, 'Satiété de Mimou')).toBeGreaterThan(avant);
    }
    await champi.click();
    await expect(reaction(page)).toContainText(/Plus de champignons/);
  });

  test('en alternant Mimou et Poupi, 3 acceptés puis le 4e refusé', async ({ page }) => {
    await ouvrir(page);
    const champi = bouton(page, /^Champignons exotiques/);
    const manger = async (cochon: string, reste: string) => {
      await bouton(page, new RegExp(`^${cochon}`)).click();
      await champi.click();
      await expect(champi).toContainText(`${reste} en stock`);
    };
    await manger('Mimou', '2');
    await manger('Poupi', '1');
    await manger('Mimou', '0');
    await bouton(page, /^Poupi/).click();
    await champi.click();
    await expect(reaction(page)).toContainText(/Plus de champignons/);
  });
});

test.describe('Le temps qui passe', () => {
  test('3 heures : les jauges baissent et le visage change', async ({ page }) => {
    await ouvrir(page);
    const mimou = bouton(page, /^Mimou/);
    await expect(mimou).toContainText('😊');
    await passerLeTemps(page, 3);
    expect(await valeur(page, 'Satiété de Mimou')).toBeLessThan(80);
    expect(await valeur(page, 'Eau de Mimou')).toBeLessThan(80);
    expect(await valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    await expect(mimou).not.toContainText('😊');
    await expect(cactus(page)).toContainText(/soif|petit creux/);
  });

  test('3 jours : aucune jauge ne descend sous le plancher de 40', async ({ page }) => {
    await ouvrir(page);
    for (let i = 0; i < 9; i++) await passerLeTemps(page, 8);
    for (const cochon of ['Mimou', 'Poupi']) {
      await bouton(page, new RegExp(`^${cochon}`)).click();
      for (const nom of ['Satiété', 'Eau', 'Bonheur']) {
        expect(await valeur(page, `${nom} de ${cochon}`)).toBeGreaterThanOrEqual(40);
      }
    }
    expect(await valeur(page, 'Propreté de la cabane')).toBeGreaterThanOrEqual(40);
    // Jamais de punition dure : pas de visage triste rien qu'avec le temps.
    await expect(bouton(page, /^Mimou/)).not.toContainText('😟');
  });
});

test.describe('Séance enfant', () => {
  test('tape très vite, en double, dans le désordre', async ({ page }) => {
    await ouvrir(page);
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    for (const nom of ['Foin', 'Foin', 'Eau', 'Eau', 'Câlin', 'Câlin', 'Nettoyer', 'Nettoyer']) {
      await bouton(page, nom).dispatchEvent('click');
    }
    await bouton(page, /^Poupi/).dispatchEvent('click');
    await bouton(page, 'Câlin').dispatchEvent('click');
    await bouton(page, 'Câlin').dispatchEvent('click');
    await bouton(page, /^Champignons exotiques/).dispatchEvent('click');
    await bouton(page, /^Champignons exotiques/).dispatchEvent('click');
    for (const cochon of ['Mimou', 'Poupi']) {
      await bouton(page, new RegExp(`^${cochon}`)).click();
      for (const nom of ['Satiété', 'Eau', 'Bonheur']) {
        const v = await valeur(page, `${nom} de ${cochon}`);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
        expect(Number.isInteger(v)).toBe(true);
      }
    }
    expect(erreurs).toEqual([]);
  });

  test('quitte en plein milieu, revient plus tard, met en veille', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Foin').click();
    await bouton(page, /^Poupi/).click();
    // « Quitte » : on recharge en pleine action, puis le temps passe (veille, 5 h).
    await page.reload();
    await expect(cactus(page)).toContainText(/Re-bonjour/);
    await page.clock.fastForward(5 * 3_600_000);
    await page.clock.runFor(200);
    await bouton(page, /^Poupi/).click();
    expect(await valeur(page, 'Satiété de Poupi')).toBeLessThan(80);
    expect(await valeur(page, 'Satiété de Poupi')).toBeGreaterThanOrEqual(40);
    // La ferme est toujours jouable.
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
  });

  test('une sauvegarde cassée en cours de route ne plante pas le jeu', async ({ page }) => {
    await ouvrir(page);
    await page.evaluate((c) => localStorage.setItem(c, 'pas du json'), CLE);
    await page.reload();
    await expect(page.getByRole('meter', { name: 'Satiété de Mimou' })).toBeVisible();
    await expect(cactus(page)).toContainText(/Bonjour/);
  });
});

test.describe('Accessibilité et capture', () => {
  test("l'écran de soin n'a aucune violation axe grave", async ({ page }) => {
    await ouvrir(page);
    await expect(page.locator('canvas')).toBeVisible();
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual(
      [],
    );
  });

  test("capture de l'écran de soin", async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    await bouton(page, 'Foin').click();
    await page.screenshot({ path: 'test-results/soins.png' });
  });

  test('les boutons de soin sont assez grands pour des doigts', async ({ page }) => {
    await ouvrir(page);
    for (const nom of ['Foin', 'Eau', 'Câlin', 'Nettoyer']) {
      const boite = await bouton(page, nom).boundingBox();
      expect(boite?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(boite?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});
