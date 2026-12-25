import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Parcours de soins de J1 (issue #6), adaptés à la refonte d'écran (issue #17) : aucun cochon
 * choisi au départ, jetons Popcorn / Chocolat (duo de départ de J2), menu en cercle autour du cochon (jauges et soins
 * n'existent que menu ouvert). Écrits à partir du contrat d'écran : noms accessibles, rôles ARIA
 * et clé localStorage `foliii.ferme.v1`.
 */

const DEPART = new Date('2030-01-01T10:00:00');
const CLE = 'foliii.ferme.v1';

async function ouvrir(page: Page) {
  await page.clock.install({ time: DEPART });
  await page.goto('/farm/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
}

/** Ouvre le menu d'un cochon d'Inde par son jeton (sans refermer s'il est déjà ouvert). */
async function choisir(page: Page, cochon: string) {
  const jeton = bouton(page, cochon);
  if ((await jeton.getAttribute('aria-pressed')) !== 'true') await appuyer(jeton);
  await expect(jeton).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('group', { name: `Soins de ${cochon}` })).toBeAttached();
}

/** Ouvre la page puis le menu de Popcorn. */
async function ouvrirMenu(page: Page, cochon = 'Popcorn') {
  await ouvrir(page);
  await choisir(page, cochon);
}

const jauge = (page: Page, nom: string) => page.getByRole('meter', { name: nom });
const valeur = async (page: Page, nom: string) =>
  Number(await jauge(page, nom).getAttribute('aria-valuenow'));
/** Attend (avec nouvelle tentative) qu'une jauge ait exactement cette valeur. */
const attendreValeur = (page: Page, nom: string, v: number) =>
  expect(jauge(page, nom)).toHaveAttribute('aria-valuenow', String(v));
/** Bouton par son nom accessible exact (contrat d'écran). */
const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });

/** Choisit un cochon d'Inde sans viser la 3D : son bouton caché (clavier, lecteur d'écran), focus puis Entrée. */
async function appuyer(loc: import('@playwright/test').Locator) {
  await loc.focus();
  await loc.press('Enter');
}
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
    await expect(cactus(page)).toContainText('Popcorn et Chocolat');

    await choisir(page, 'Popcorn');
    await bouton(page, 'Foin').click();
    await bouton(page, 'Eau').click();
    await expect.poll(() => valeur(page, 'Satiété de Popcorn')).toBeGreaterThan(80);
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeGreaterThanOrEqual(80);
    const satiete = await valeur(page, 'Satiété de Popcorn');
    const eau = await valeur(page, 'Eau de Popcorn');
    expect(await page.evaluate((c) => localStorage.getItem(c), CLE)).not.toBeNull();

    await page.reload();
    // Juste après le rechargement, avant toute action.
    await expect(cactus(page)).toContainText(/Re-bonjour ! Popcorn et Chocolat t.attendaient/);
    await expect(cactus(page)).not.toContainText('Je suis Piquou');
    // Le menu est refermé après le rechargement : on le rouvre, les jauges sont gardées.
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
    await choisir(page, 'Popcorn');
    await attendreValeur(page, 'Satiété de Popcorn', satiete);
    await attendreValeur(page, 'Eau de Popcorn', eau);
  });

  test('une sauvegarde invalide donne une nouvelle ferme, sans plantage', async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem(c, '{"n_importe":"quoi"}'), CLE);
    await ouvrirMenu(page);
    await expect(cactus(page)).toContainText(/Bonjour ! Je suis Piquou/);
    await attendreValeur(page, 'Satiété de Popcorn', 80);
  });
});

test.describe("Choix du cochon d'Inde", () => {
  test('aucun cochon choisi au départ ; un jeton ouvre son menu, les jauges changent avec lui', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(page.getByRole('group', { name: 'Choisis un cochon d’Inde' })).toBeVisible();
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
    await expect(bouton(page, 'Chocolat')).toHaveAttribute('aria-pressed', 'false');
    // Pas de menu ouvert : ni soins, ni jauges de soin.
    await expect(page.getByRole('group', { name: /^Soins de/ })).toHaveCount(0);
    await expect(jauge(page, 'Satiété de Popcorn')).toHaveCount(0);

    await appuyer(bouton(page, 'Chocolat'));
    await expect(bouton(page, 'Chocolat')).toHaveAttribute('aria-pressed', 'true');
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('group', { name: 'Soins de Chocolat' })).toBeAttached();
    await expect(jauge(page, 'Satiété de Chocolat')).toBeVisible();
    await expect(jauge(page, 'Satiété de Popcorn')).toHaveCount(0);

    await appuyer(bouton(page, 'Popcorn'));
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'true');
    await expect(bouton(page, 'Chocolat')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('group', { name: 'Soins de Popcorn' })).toBeAttached();
    await expect(page.getByRole('group', { name: /^Soins de/ })).toHaveCount(1);
  });

  test("l'écran porte les groupes, statuts, jauges et l'image du contrat", async ({ page }) => {
    await ouvrirMenu(page);
    await expect(page.getByRole('group', { name: 'Soins de Popcorn' })).toBeAttached();
    await expect(cactus(page)).toBeVisible();
    await expect(reaction(page)).toBeAttached();
    await expect(page.getByRole('img', { name: 'Prairie de Popcorn et Chocolat' })).toBeVisible();
    for (const nom of ['Satiété', 'Eau', 'Bonheur']) {
      await expect(jauge(page, `${nom} de Popcorn`)).toBeVisible();
    }
    for (const nom of ['Santé de Popcorn', 'Santé de Chocolat', 'Propreté de la cabane']) {
      await expect(jauge(page, nom)).toBeVisible();
    }
    for (const nom of [
      'Foin',
      'Donner : carotte',
      'Granulés',
      'Champignons exotiques',
      'Eau',
      'Câlin',
      'Nettoyer',
    ]) {
      await expect(bouton(page, nom)).toBeVisible();
    }
    // Mode concentration : menu ouvert, les coins s'effacent ; ils reviennent à la fermeture.
    for (const nom of ['Recentrer', 'Courrier']) {
      await expect(bouton(page, nom)).toBeHidden();
    }
    await page.keyboard.press('Escape');
    for (const nom of ['Recentrer', 'Courrier']) {
      await expect(bouton(page, nom)).toBeVisible();
    }
  });
});

test.describe('Soins de base', () => {
  test('le foin fait monter la satiété de Popcorn, pas celle de Chocolat', async ({ page }) => {
    await ouvrirMenu(page);
    await attendreValeur(page, 'Satiété de Popcorn', 80);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await expect.poll(() => valeur(page, 'Satiété de Popcorn')).toBeGreaterThan(80);
    await choisir(page, 'Chocolat');
    await attendreValeur(page, 'Satiété de Chocolat', 80);
  });

  test("l'eau fait monter l'eau", async ({ page }) => {
    await ouvrirMenu(page);
    await passerLeTemps(page, 2);
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeLessThan(80);
    const avant = await valeur(page, 'Eau de Popcorn');
    await bouton(page, 'Eau').click();
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeGreaterThan(avant);
  });

  test('nettoyer remet la propreté à 100', async ({ page }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    // On nettoie en touchant la cabane ; au clavier, Nettoyer (caché, visible au focus).
    await appuyer(bouton(page, 'Nettoyer'));
    await attendreValeur(page, 'Propreté de la cabane', 100);
    await expect(reaction(page)).toContainText(/propre/i);
  });

  test('nettoyer une cabane déjà propre est refusé gentiment', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Nettoyer'));
    await expect(reaction(page)).toContainText(/déjà toute propre/);
    await attendreValeur(page, 'Propreté de la cabane', 100);
  });

  test('un cochon rassasié refuse gentiment à manger', async ({ page }) => {
    await ouvrirMenu(page);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/plus faim/);
    await attendreValeur(page, 'Satiété de Popcorn', 100);
  });
});

test.describe('Câlins', () => {
  test('deux câlins de suite : le second est refusé gentiment', async ({ page }) => {
    await ouvrirMenu(page);
    const avant = await valeur(page, 'Bonheur de Popcorn');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/ronronner/);
    await expect.poll(() => valeur(page, 'Bonheur de Popcorn')).toBeGreaterThan(avant);
    const apres = await valeur(page, 'Bonheur de Popcorn');

    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/sort d.un câlin/);
    await attendreValeur(page, 'Bonheur de Popcorn', apres);
  });

  test('un câlin redevient possible après 15 secondes', async ({ page }) => {
    await ouvrirMenu(page);
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/ronronner/);
    await page.clock.fastForward(20_000);
    await page.clock.runFor(200);
    const avant = await valeur(page, 'Bonheur de Popcorn');
    await bouton(page, 'Câlin').click();
    await expect(reaction(page)).toContainText(/ronronner/);
    await expect(reaction(page)).not.toContainText(/sort d.un câlin/);
    await expect.poll(() => valeur(page, 'Bonheur de Popcorn')).toBeGreaterThan(avant);
  });
});

test.describe('Champignons exotiques', () => {
  test('3 champignons acceptés, le 4e est refusé', async ({ page }) => {
    await ouvrirMenu(page);
    await passerLeTemps(page, 3); // satiété ~35 : de la place pour 3 x 15
    const champi = champignons(page);
    await expect(champi).toHaveAccessibleDescription('3 en stock');
    for (let i = 0; i < 3; i++) {
      const avant = await valeur(page, 'Satiété de Popcorn');
      await champi.click();
      await expect.poll(() => valeur(page, 'Satiété de Popcorn')).toBeGreaterThan(avant);
    }
    // À 0 le bouton est grisé (aria-disabled) mais reste touchable : le toucher dit pourquoi.
    await expect(champi).toHaveAttribute('aria-disabled', 'true');
    await champi.click({ force: true });
    await expect(reaction(page)).toContainText(/Plus de champignons/);
  });

  test('en alternant Popcorn et Chocolat, 3 acceptés, puis plus de bouton (plus de stock)', async ({
    page,
  }) => {
    // Beaucoup d'appuis sur une scène WebGL logicielle : lent sur les machines de CI.
    test.slow();
    await ouvrir(page);
    const champi = champignons(page);
    const manger = async (cochon: string, reste: string) => {
      await choisir(page, cochon);
      await champi.click();
      await expect(champi).toHaveAccessibleDescription(`${reste} en stock`);
    };
    await manger('Popcorn', '2');
    await manger('Chocolat', '1');
    await manger('Popcorn', '0');
    // Le menu ne montre que ce qu'on peut donner (Fabio, 25/12/2026) : ouvert à 0, pas de bouton.
    await choisir(page, 'Chocolat');
    await expect(bouton(page, 'Câlin')).toBeVisible();
    await expect(champi).toHaveCount(0);
  });
});

test.describe('Le temps qui passe', () => {
  test('3 heures : les jauges et la santé baissent', async ({ page }) => {
    // Plus de visage d'humeur (décision de Fabio) : la santé suit la satisfaction.
    await ouvrir(page);
    const santeAvant = await valeur(page, 'Santé de Popcorn');
    await choisir(page, 'Popcorn');
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Satiété de Popcorn')).toBeLessThan(80);
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeLessThan(80);
    await expect.poll(() => valeur(page, 'Propreté de la cabane')).toBeLessThan(100);
    // La santé affichée au-dessus du cochon baisse aussi (elle suit la satisfaction).
    await expect.poll(() => valeur(page, 'Santé de Popcorn')).toBeLessThan(santeAvant);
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
    await ouvrirMenu(page);
    await attendreValeur(page, 'Satiété de Popcorn', 80);
    await passerLeTemps(page, 72);
    await verifierPlancher(page);
  });
});

/** Après beaucoup de temps : les jauges ont baissé (preuve), la satiété est au plancher, jamais plus bas. */
async function verifierPlancher(page: Page) {
  for (const cochon of ['Popcorn', 'Chocolat']) {
    await choisir(page, cochon);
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
  await expect(bouton(page, 'Popcorn')).not.toContainText('😟');
  // La santé affichée sur les jetons reste elle aussi au-dessus de 0 (jamais de punition dure).
  for (const cochon of ['Popcorn', 'Chocolat']) {
    expect(await valeur(page, `Santé de ${cochon}`)).toBeGreaterThan(0);
  }
}

test.describe('Le conseil de Piquou', () => {
  /** Le jeton conseillé (un seul) : le cochon d'Inde à aller voir. */
  const jetonConseille = (page: Page) => page.locator('.jeton-bouton.conseille');

  test('après 3 h, on est envoyé voir un cochon, puis Eau est mis en avant ; quand il a bu, le conseil change', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(page.locator('.conseille')).toHaveCount(0);
    await passerLeTemps(page, 3);
    // 1. Aucun menu ouvert : le conseil désigne un jeton, pas un soin.
    await expect(jetonConseille(page)).toHaveCount(1);
    const nom =
      ((await jetonConseille(page).innerText()) ?? '').match(/Popcorn|Chocolat/)?.[0] ?? '';
    expect(nom).not.toBe('');
    await appuyer(jetonConseille(page));
    // 2. Menu ouvert : c'est le bon soin qui est mis en avant, plus le jeton.
    await expect(page.getByRole('group', { name: `Soins de ${nom}` })).toBeAttached();
    await expect(jetonConseille(page)).toHaveCount(0);
    const eau = bouton(page, 'Eau');
    await expect(eau).toHaveClass(/conseille/);
    await expect(bouton(page, 'Foin')).not.toHaveClass(/conseille/);

    for (let i = 0; i < 5 && /conseille/.test((await eau.getAttribute('class')) ?? ''); i++) {
      await eau.click();
      await page.clock.fastForward(1_000);
    }
    await expect(eau).not.toHaveClass(/conseille/);
    // Le conseil a changé : ce n'est plus le bouton Eau de ce cochon.
    await expect(page.locator('.conseille').first()).toBeVisible();
  });

  test('le conseil de nourrir : Foin est mis en avant tant que le ventre est vide', async ({
    page,
  }) => {
    await ouvrir(page);
    await passerLeTemps(page, 3);
    // On abreuve les deux cochons d'Inde : il reste la faim.
    for (const cochon of ['Popcorn', 'Chocolat']) {
      await choisir(page, cochon);
      await bouton(page, 'Eau').click();
      await page.clock.fastForward(1_000);
    }
    // Va voir le cochon conseillé (son jeton, ou déjà le menu ouvert).
    if ((await jetonConseille(page).count()) === 1) await appuyer(jetonConseille(page));
    const foin = bouton(page, 'Foin');
    await expect(foin).toHaveClass(/conseille/);
    for (let i = 0; i < 6 && /conseille/.test((await foin.getAttribute('class')) ?? ''); i++) {
      await foin.click();
      await page.clock.fastForward(1_000);
    }
    await expect(foin).not.toHaveClass(/conseille/);
  });
});

test.describe('Conseil : cabane sale', () => {
  test('quand les cochons vont bien et que la cabane est sale, Nettoyer est mis en avant', async ({
    page,
  }) => {
    test.slow();
    await ouvrir(page);
    await passerLeTemps(page, 6);
    for (const cochon of ['Popcorn', 'Chocolat']) {
      await choisir(page, cochon);
      for (const soin of ['Eau', 'Foin', 'Foin', 'Câlin']) {
        await bouton(page, soin).click();
        await page.clock.fastForward(16_000);
      }
    }
    await expect.poll(() => valeur(page, 'Propreté de la cabane')).toBeLessThan(50);
    // On referme le menu : le chevauchement menu / Nettoyer est vérifié à part (refonte.spec.ts).
    await page.keyboard.press('Escape');
    await expect(bouton(page, 'Nettoyer')).toHaveClass(/conseille/);
    await appuyer(bouton(page, 'Nettoyer'));
    await attendreValeur(page, 'Propreté de la cabane', 100);
    await expect(bouton(page, 'Nettoyer')).not.toHaveClass(/conseille/);
  });
});

test.describe('Mouvement réduit', () => {
  test('avec reduced-motion, un soin fonctionne et la page ne signale aucune erreur', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrirMenu(page);
    await passerLeTemps(page, 3);
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeLessThan(80);
    const avant = await valeur(page, 'Eau de Popcorn');
    await bouton(page, 'Eau').click();
    await expect(reaction(page)).toContainText(/\S/);
    await expect.poll(() => valeur(page, 'Eau de Popcorn')).toBeGreaterThan(avant);
    expect(erreurs).toEqual([]);
  });
});

test.describe('Séance enfant', () => {
  test('tape très vite, en double, dans le désordre', async ({ page }) => {
    await ouvrirMenu(page);
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    for (const nom of ['Foin', 'Foin', 'Eau', 'Eau', 'Câlin', 'Câlin', 'Nettoyer', 'Nettoyer']) {
      await bouton(page, nom).dispatchEvent('click');
    }
    await bouton(page, 'Chocolat').dispatchEvent('click');
    await expect(page.getByRole('group', { name: 'Soins de Chocolat' })).toBeAttached();
    await bouton(page, 'Câlin').dispatchEvent('click');
    await bouton(page, 'Câlin').dispatchEvent('click');
    await champignons(page).dispatchEvent('click');
    await champignons(page).dispatchEvent('click');
    for (const cochon of ['Popcorn', 'Chocolat']) {
      await choisir(page, cochon);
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

  test('deux appuis très rapides sur un jeton, des jetons dans le désordre, Échap : jamais coincé', async ({
    page,
  }) => {
    await ouvrir(page);
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    const menus = page.getByRole('group', { name: /^Soins de/ });
    // Deux appuis de suite : ouvert puis refermé.
    await bouton(page, 'Popcorn').dispatchEvent('click');
    await bouton(page, 'Popcorn').dispatchEvent('click');
    await expect(menus).toHaveCount(0);
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
    // Trois appuis : ouvert.
    for (let i = 0; i < 3; i++) await bouton(page, 'Popcorn').dispatchEvent('click');
    await expect(menus).toHaveCount(1);
    // Dans le désordre : Chocolat, Popcorn, Chocolat, Échap en plein milieu.
    await bouton(page, 'Chocolat').dispatchEvent('click');
    await bouton(page, 'Popcorn').dispatchEvent('click');
    await bouton(page, 'Chocolat').dispatchEvent('click');
    await page.keyboard.press('Escape');
    await expect(menus).toHaveCount(0);
    for (const cochon of ['Popcorn', 'Chocolat']) {
      await expect(bouton(page, cochon)).toHaveAttribute('aria-pressed', 'false');
    }
    // Le jeu reste jouable.
    await choisir(page, 'Popcorn');
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    expect(erreurs).toEqual([]);
  });

  test('quitte en plein milieu, revient plus tard, met en veille', async ({ page }) => {
    await ouvrirMenu(page);
    await bouton(page, 'Foin').click();
    await choisir(page, 'Chocolat');
    // « Quitte » : on recharge en pleine action, puis le temps passe (veille, 5 h).
    await page.reload();
    await expect(cactus(page)).toContainText(/Re-bonjour/);
    await page.clock.fastForward(5 * 3_600_000);
    await page.clock.runFor(200);
    await choisir(page, 'Chocolat');
    await expect.poll(() => valeur(page, 'Satiété de Chocolat')).toBeLessThan(80);
    expect(await valeur(page, 'Satiété de Chocolat')).toBeGreaterThanOrEqual(40);
    // La ferme est toujours jouable.
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
  });

  test('une sauvegarde cassée en cours de route ne plante pas le jeu', async ({ page }) => {
    await ouvrir(page);
    await page.evaluate((c) => localStorage.setItem(c, 'pas du json'), CLE);
    await page.reload();
    await choisir(page, 'Popcorn');
    await expect(page.getByRole('meter', { name: 'Satiété de Popcorn' })).toBeVisible();
    await expect(cactus(page)).toContainText(/Bonjour/);
  });
});

test.describe('Accessibilité et capture', () => {
  const graves = async (page: Page) =>
    (await new AxeBuilder({ page }).analyze()).violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );

  test("l'écran au repos n'a aucune violation axe grave", async ({ page }) => {
    await ouvrir(page);
    await expect(page.locator('canvas')).toBeVisible();
    expect(await graves(page)).toEqual([]);
  });

  test("l'écran avec le menu ouvert n'a aucune violation axe grave", async ({ page }) => {
    await ouvrirMenu(page);
    await expect(page.locator('canvas')).toBeVisible();
    expect(await graves(page)).toEqual([]);
  });

  test("l'écran avec la carte de Piquou ouverte n'a aucune violation axe grave", async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Aide de Piquou'));
    await expect(page.getByRole('region', { name: 'Carte de Piquou' })).toBeVisible();
    // Contrastes mesurés une fois la carte posée (son apparition passe par la transparence).
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document
              .querySelector('.carte-piquou')
              ?.getAnimations({ subtree: true })
              .filter((a) => a.playState === 'running').length ?? 0,
        ),
      )
      .toBe(0);
    expect(await graves(page)).toEqual([]);
  });

  test("capture de l'écran de soin", async ({ page }) => {
    await ouvrirMenu(page);
    await passerLeTemps(page, 3);
    await bouton(page, 'Foin').click();
    await page.screenshot({ path: 'test-results/soins.png' });
  });

  test('les boutons de soin sont assez grands pour des doigts', async ({ page }) => {
    await ouvrirMenu(page);
    const noms = [
      'Foin',
      'Donner : carotte',
      'Granulés',
      'Eau',
      'Câlin',
      'Nettoyer',
      'Popcorn',
      'Chocolat',
      'Champignons exotiques',
    ];
    // Les coins (effacés pendant que le menu est ouvert) se mesurent menu fermé.
    const coins = ['Recentrer', 'Courrier', 'Réglages', 'Plus d’actions'];
    for (const nom of [...noms, ...coins]) {
      if (nom === coins[0]) await page.keyboard.press('Escape');
      // Taille finale, une fois l'animation d'ouverture du menu terminée.
      const taille = async () => (await bouton(page, nom).boundingBox()) ?? { width: 0, height: 0 };
      await expect
        .poll(async () => (await taille()).width, `${nom} largeur`)
        .toBeGreaterThanOrEqual(48);
      await expect
        .poll(async () => (await taille()).height, `${nom} hauteur`)
        .toBeGreaterThanOrEqual(48);
    }
  });
});
