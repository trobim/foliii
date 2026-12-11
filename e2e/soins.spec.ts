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
/** Attend (avec nouvelle tentative) qu'une jauge ait exactement cette valeur. */
const attendreValeur = (page: Page, nom: string, v: number) =>
  expect(jauge(page, nom)).toHaveAttribute('aria-valuenow', String(v));
/** Bouton par son nom accessible exact (contrat d'écran). */
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
const champignons = (page: Page) => bouton(page, 'Champignons exotiques');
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
    await expect.poll(() => valeur(page, 'Satiété de Mimou')).toBeGreaterThan(80);
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeGreaterThanOrEqual(80);
    const satiete = await valeur(page, 'Satiété de Mimou');
    const eau = await valeur(page, 'Eau de Mimou');
    expect(await page.evaluate((c) => localStorage.getItem(c), CLE)).not.toBeNull();

    await page.reload();
    // Juste après le rechargement, avant toute action.
    await expect(cactus(page)).toContainText(/Re-bonjour ! Mimou et Poupi t.attendaient/);
    await expect(cactus(page)).not.toContainText('Je suis Piquou');
    await attendreValeur(page, 'Satiété de Mimou', satiete);
    await attendreValeur(page, 'Eau de Mimou', eau);
  });

  test('une sauvegarde invalide donne une nouvelle ferme, sans plantage', async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem(c, '{"n_importe":"quoi"}'), CLE);
    await ouvrir(page);
    await expect(cactus(page)).toContainText(/Bonjour ! Je suis Piquou/);
    await attendreValeur(page, 'Satiété de Mimou', 80);
  });
});

test.describe("Choix du cochon d'Inde", () => {
  test('Mimou est choisi au départ, la bascule vers Poupi change les jauges', async ({ page }) => {
    await ouvrir(page);
    await expect(page.getByRole('group', { name: 'Choisis un cochon d’Inde' })).toBeVisible();
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'true');
    await expect(bouton(page, 'Poupi')).toHaveAttribute('aria-pressed', 'false');

    await bouton(page, 'Poupi').click();
    await expect(bouton(page, 'Poupi')).toHaveAttribute('aria-pressed', 'true');
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'false');
    await expect(jauge(page, 'Satiété de Poupi')).toBeVisible();
    await expect(jauge(page, 'Satiété de Mimou')).toHaveCount(0);

    await bouton(page, 'Mimou').click();
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'true');
    await expect(bouton(page, 'Poupi')).toHaveAttribute('aria-pressed', 'false');
  });

  test("l'écran porte les groupes, statuts et l'image du contrat", async ({ page }) => {
    await ouvrir(page);
    await expect(page.getByRole('group', { name: 'À manger' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Soigner' })).toBeVisible();
    await expect(cactus(page)).toBeVisible();
    await expect(reaction(page)).toBeAttached();
    await expect(page.getByRole('img', { name: 'La prairie de Mimou et Poupi' })).toBeVisible();
    await expect(page.getByText('Ventre')).toBeVisible();
    for (const nom of ['Foin', 'Légumes', 'Granulés', 'Eau', 'Câlin', 'Nettoyer']) {
      await expect(bouton(page, nom)).toBeVisible();
    }
  });
});

test.describe('Soins de base', () => {
  test('le foin fait monter la satiété de Mimou, pas celle de Poupi', async ({ page }) => {
    await ouvrir(page);
    await attendreValeur(page, 'Satiété de Mimou', 80);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await expect.poll(() => valeur(page, 'Satiété de Mimou')).toBeGreaterThan(80);
    await bouton(page, 'Poupi').click();
    await attendreValeur(page, 'Satiété de Poupi', 80);
  });

  test("l'eau fait monter l'eau", async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 2);
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeLessThan(80);
    const avant = await valeur(page, 'Eau de Mimou');
    await bouton(page, 'Eau').click();
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeGreaterThan(avant);
  });

  test('nettoyer remet la propreté à 100', async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    await bouton(page, 'Nettoyer').click();
    await attendreValeur(page, 'Propreté de la cabane', 100);
    await expect(reaction(page)).toContainText(/propre/i);
  });

  test('nettoyer une cabane déjà propre est refusé gentiment', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Nettoyer').click();
    await expect(reaction(page)).toContainText(/déjà toute propre/);
    await attendreValeur(page, 'Propreté de la cabane', 100);
  });

  test('un cochon rassasié refuse gentiment à manger', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/ventre plein/);
    await attendreValeur(page, 'Satiété de Mimou', 100);
  });
});

test.describe('Câlins', () => {
  test('deux câlins de suite : le second est refusé gentiment', async ({ page }) => {
    await ouvrir(page);
    const avant = await valeur(page, 'Bonheur de Mimou');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/couic couic/);
    await expect.poll(() => valeur(page, 'Bonheur de Mimou')).toBeGreaterThan(avant);
    const apres = await valeur(page, 'Bonheur de Mimou');

    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/a adoré ce câlin.*Encore un dans un petit moment/);
    await attendreValeur(page, 'Bonheur de Mimou', apres);
  });

  test('un câlin redevient possible après 15 secondes', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/couic couic/);
    await page.clock.fastForward(20_000);
    await page.clock.runFor(200);
    const avant = await valeur(page, 'Bonheur de Mimou');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/couic couic/);
    await expect(reaction(page)).not.toContainText(/Encore un dans un petit moment/);
    await expect.poll(() => valeur(page, 'Bonheur de Mimou')).toBeGreaterThan(avant);
  });
});

test.describe('Champignons exotiques', () => {
  test('3 champignons acceptés, le 4e est refusé', async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3); // satiété ~35 : de la place pour 3 x 15
    const champi = champignons(page);
    await expect(champi).toHaveAccessibleDescription('3 en stock');
    for (let i = 0; i < 3; i++) {
      const avant = await valeur(page, 'Satiété de Mimou');
      await champi.click();
      await expect.poll(() => valeur(page, 'Satiété de Mimou')).toBeGreaterThan(avant);
    }
    await champi.click();
    await expect(reaction(page)).toContainText(/Plus de champignons/);
  });

  test('en alternant Mimou et Poupi, 3 acceptés puis le 4e refusé', async ({ page }) => {
    // Beaucoup d'appuis sur une scène WebGL logicielle : lent sur les machines de CI.
    test.slow();
    await ouvrir(page);
    const champi = champignons(page);
    const manger = async (cochon: string, reste: string) => {
      await bouton(page, cochon).click();
      await champi.click();
      await expect(champi).toHaveAccessibleDescription(`${reste} en stock`);
    };
    await manger('Mimou', '2');
    await manger('Poupi', '1');
    await manger('Mimou', '0');
    await bouton(page, 'Poupi').click();
    await champi.click();
    await expect(reaction(page)).toContainText(/Plus de champignons/);
  });
});

test.describe('Le temps qui passe', () => {
  test('3 heures : les jauges baissent et le visage change', async ({ page }) => {
    await ouvrir(page);
    const mimou = bouton(page, 'Mimou');
    await expect(mimou).toContainText('😊');
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Satiété de Mimou')).toBeLessThan(80);
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeLessThan(80);
    await expect.poll(() => valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    await expect(mimou).not.toContainText('😊');
    await expect(cactus(page)).toContainText(/soif|petit creux/);
  });

  test('3 jours par paliers : le temps a bien avancé, rien ne passe sous le plancher de 40', async ({
    page,
  }) => {
    // 9 sauts d'horloge, chacun rejoue quelques images WebGL : lent sur les machines de CI.
    test.slow();
    await ouvrir(page);
    for (let i = 0; i < 9; i++) await passerLeTemps(page, 8);
    await verifierPlancher(page);
  });

  test("72 heures d'un coup : les jauges s\u2019arrêtent au plancher de 40", async ({ page }) => {
    await ouvrir(page);
    await attendreValeur(page, 'Satiété de Mimou', 80);
    await passerLeTemps(page, 72);
    await verifierPlancher(page);
  });
});

/** Après beaucoup de temps : les jauges ont baissé (preuve), la satiété est au plancher, jamais plus bas. */
async function verifierPlancher(page: Page) {
  for (const cochon of ['Mimou', 'Poupi']) {
    await bouton(page, cochon).click();
    await expect(bouton(page, cochon)).toHaveAttribute('aria-pressed', 'true');
    await attendreValeur(page, `Satiété de ${cochon}`, 40);
    for (const nom of ['Eau', 'Bonheur']) {
      const v = await valeur(page, `${nom} de ${cochon}`);
      expect(v).toBeLessThan(80);
      expect(v).toBeGreaterThanOrEqual(40);
    }
  }
  const p = await valeur(page, 'Propreté de la cabane');
  expect(p).toBeLessThan(100);
  expect(p).toBeGreaterThanOrEqual(40);
  // Jamais de punition dure : pas de visage triste rien qu'avec le temps.
  await expect(bouton(page, 'Mimou')).not.toContainText('😟');
}

test.describe('Le conseil de Piquou', () => {
  test('après 3 h, Eau est mise en avant ; quand Mimou a bu, le conseil change', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(page.locator('.conseille')).toHaveCount(0);
    await passerLeTemps(page, 3);
    const eau = bouton(page, 'Eau');
    await expect(eau).toHaveClass(/conseille/);
    await expect(bouton(page, 'Foin')).not.toHaveClass(/conseille/);

    for (let i = 0; i < 5 && /conseille/.test((await eau.getAttribute('class')) ?? ''); i++) {
      await eau.click();
      await page.clock.fastForward(1_000);
    }
    await expect(eau).not.toHaveClass(/conseille/);
    // Le conseil a changé : ce n'est plus le bouton Eau de Mimou (Poupi a soif, ou Foin).
    await expect(page.locator('.conseille').first()).toBeVisible();
  });

  test('le conseil de nourrir : Foin est mis en avant tant que le ventre est vide', async ({
    page,
  }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    // On abreuve les deux cochons d'Inde : il reste la faim.
    for (const cochon of ['Mimou', 'Poupi']) {
      await bouton(page, cochon).click();
      await bouton(page, 'Eau').click();
      await page.clock.fastForward(1_000);
    }
    await bouton(page, 'Mimou').click();
    const foin = bouton(page, 'Foin');
    await expect(foin).toHaveClass(/conseille/);
    for (let i = 0; i < 6 && /conseille/.test((await foin.getAttribute('class')) ?? ''); i++) {
      await foin.click();
      await page.clock.fastForward(1_000);
    }
    await expect(foin).not.toHaveClass(/conseille/);
  });
});

test.describe('Mouvement réduit', () => {
  test('avec reduced-motion, un soin fonctionne et la page ne signale aucune erreur', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page);
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeLessThan(80);
    const avant = await valeur(page, 'Eau de Mimou');
    await bouton(page, 'Eau').click();
    await expect(reaction(page)).toContainText(/\S/);
    await expect.poll(() => valeur(page, 'Eau de Mimou')).toBeGreaterThan(avant);
    expect(erreurs).toEqual([]);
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
    await bouton(page, 'Poupi').dispatchEvent('click');
    await bouton(page, 'Câlin').dispatchEvent('click');
    await bouton(page, 'Câlin').dispatchEvent('click');
    await champignons(page).dispatchEvent('click');
    await champignons(page).dispatchEvent('click');
    for (const cochon of ['Mimou', 'Poupi']) {
      await bouton(page, cochon).click();
      for (const nom of ['Satiété', 'Eau', 'Bonheur']) {
        await expect(jauge(page, `${nom} de ${cochon}`)).toBeVisible();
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
    await bouton(page, 'Poupi').click();
    // « Quitte » : on recharge en pleine action, puis le temps passe (veille, 5 h).
    await page.reload();
    await expect(cactus(page)).toContainText(/Re-bonjour/);
    await page.clock.fastForward(5 * 3_600_000);
    await page.clock.runFor(200);
    await bouton(page, 'Poupi').click();
    await expect.poll(() => valeur(page, 'Satiété de Poupi')).toBeLessThan(80);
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
    const noms = ['Foin', 'Légumes', 'Granulés', 'Eau', 'Câlin', 'Nettoyer', 'Mimou', 'Poupi'];
    for (const nom of [...noms, 'Champignons exotiques']) {
      const boite = await bouton(page, nom).boundingBox();
      expect(boite, nom).not.toBeNull();
      expect(boite?.width ?? 0, `${nom} largeur`).toBeGreaterThanOrEqual(48);
      expect(boite?.height ?? 0, `${nom} hauteur`).toBeGreaterThanOrEqual(48);
    }
  });
});
