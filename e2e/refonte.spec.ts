import { expect, test, type Page } from '@playwright/test';

/**
 * Parcours de la refonte d'écran (issue #17, direction B + coins D1) : menu en cercle autour du
 * cochon, éventail « + », réglages, santé sur les jetons, écran dégagé, cibles tactiles,
 * caméra libre. Écrits à partir de l'issue et du contrat d'écran (rôles et noms accessibles).
 */

const DEPART = new Date('2030-01-01T10:00:00');
const CLE_REGLAGES = 'foliii.reglages.v1';

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });

/** Choisit un cochon d'Inde sans viser la 3D : son bouton caché (clavier, lecteur d'écran), focus puis Entrée. */
async function appuyer(loc: import('@playwright/test').Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const cactus = (page: Page) => page.getByRole('status', { name: 'Le cactus' });
const reaction = (page: Page) => page.getByRole('status', { name: 'Réaction' });
const menu = (page: Page, cochon: string) =>
  page.getByRole('group', { name: `Soins de ${cochon}` });
const menus = (page: Page) => page.getByRole('group', { name: /^Soins de/ });

async function ouvrir(page: Page) {
  await page.clock.install({ time: DEPART });
  await page.goto('/farm/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
}

test.describe('Menu en cercle autour du cochon', () => {
  test('le bouton du cochon ouvre le menu, un second appui le ferme', async ({ page }) => {
    await ouvrir(page);
    await expect(menus(page)).toHaveCount(0);
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'true');
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
  });

  test('plus de bouton Fermer : Échap referme la fiche', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Chocolat'));
    await expect(menu(page, 'Chocolat')).toBeAttached();
    await expect(bouton(page, 'Fermer')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Chocolat')).toHaveAttribute('aria-pressed', 'false');
  });

  test('Échap ferme le menu', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Popcorn')).toHaveAttribute('aria-pressed', 'false');
  });

  test('le menu contient la fiche (Ventre, Eau, Bonheur, sexe) et les six boutons de soin, stock de champignons dit', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    const m = menu(page, 'Popcorn');
    for (const nom of ['Satiété de Popcorn', 'Eau de Popcorn', 'Bonheur de Popcorn']) {
      await expect(m.getByRole('meter', { name: nom })).toBeVisible();
    }
    for (const nom of [
      'Foin',
      'Donner : carotte',
      'Granulés',
      'Champignons exotiques',
      'Eau',
      'Câlin',
    ]) {
      await expect(m.getByRole('button', { name: nom, exact: true })).toBeVisible();
    }
    // Exactement les six soins du cercle (le nid se prépare en touchant le nid) ; les autres boutons sont dans la fiche.
    await expect(m.locator(':scope > .bouton-rond')).toHaveCount(6);
    // Popcorn est un mâle, Chocolat une femelle : le sexe se lit sur la fiche.
    await expect(m.getByRole('img', { name: 'Mâle' })).toBeVisible();
    await expect(bouton(page, 'Champignons exotiques')).toHaveAccessibleDescription('3 en stock');
    await appuyer(bouton(page, 'Chocolat'));
    await expect(menu(page, 'Chocolat').getByRole('img', { name: 'Femelle' })).toBeVisible();
  });

  test('la fiche compacte fait 240 px de large et le cercle a un rayon de 148 px', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    const m = menu(page, 'Popcorn');
    await expect(m.getByRole('img', { name: 'Mâle' })).toBeVisible();
    // Taille de mise en page (offsetWidth) : la boîte dessinée est réduite pendant le ressort d'ouverture.
    const carte = await m
      .locator('.menu-carte')
      .evaluate((el: HTMLElement) => ({ largeur: el.offsetWidth, hauteur: el.offsetHeight }));
    expect(carte.largeur).toBeGreaterThanOrEqual(230);
    expect(carte.largeur).toBeLessThanOrEqual(250);
    expect(carte.hauteur).toBeGreaterThanOrEqual(130);
    // Avec un bouton (« Garde-manger », « Garder ») : environ 235 de haut.
    expect(carte.hauteur).toBeLessThanOrEqual(240);
    // Rayon : distance du centre du menu au centre de chaque bouton rond (le menu fait 2 x 148).
    const boite = await m.boundingBox();
    expect(boite?.width ?? 0).toBeCloseTo(296, -1);
    const disques = m.locator(':scope > .bouton-rond .rond-disque');
    expect(await disques.count()).toBe(6);
    // Les boutons arrivent en ressort et le menu suit le cochon qui glisse : centre et boutons sont
    // mesurés ensemble, et on attend que le cercle soit posé (une scène chargée ralentit tout).
    const rayons = async () => {
      const b = await m.boundingBox();
      const cx = (b?.x ?? 0) + (b?.width ?? 0) / 2;
      const cy = (b?.y ?? 0) + (b?.height ?? 0) / 2;
      const r: number[] = [];
      for (let i = 0; i < 6; i++) {
        const d = await disques.nth(i).boundingBox();
        r.push(
          Math.hypot(
            (d?.x ?? 0) + (d?.width ?? 0) / 2 - cx,
            (d?.y ?? 0) + (d?.height ?? 0) / 2 - cy,
          ),
        );
      }
      return r;
    };
    await expect.poll(async () => (await rayons()).every((r) => r > 130 && r < 166)).toBe(true);
    for (const [i, r] of (await rayons()).entries()) {
      expect(r, `bouton ${i}`).toBeGreaterThan(130);
      expect(r, `bouton ${i}`).toBeLessThan(166);
    }
  });

  test("le menu reste dans l'écran", async ({ page }) => {
    // Chaque mesure attend une image de la scène : lent sur un WebGL logiciel (CI).
    test.slow();
    await ouvrir(page);
    await appuyer(bouton(page, 'Chocolat'));
    await expect(menu(page, 'Chocolat')).toBeAttached();
    const vue = page.viewportSize();
    const noms = ['Foin', 'Donner : carotte', 'Granulés', 'Champignons exotiques', 'Eau', 'Câlin'];
    // Le menu s'ouvre en ressort et suit le cochon qui glisse au centre : on attend (nouvelle
    // tentative) qu'il se pose, puis tout doit tenir dans l'écran.
    await expect
      .poll(
        async () => {
          const dehors: string[] = [];
          for (const nom of noms) {
            const b = await bouton(page, nom).boundingBox();
            if (!b) {
              dehors.push(`${nom} : invisible`);
              continue;
            }
            if (b.x < 0) dehors.push(`${nom} gauche`);
            if (b.y < 0) dehors.push(`${nom} haut`);
            if (b.x + b.width > (vue?.width ?? 0)) dehors.push(`${nom} droite`);
            if (b.y + b.height > (vue?.height ?? 0)) dehors.push(`${nom} bas`);
          }
          return dehors;
        },
        { timeout: 60_000 },
      )
      .toEqual([]);
  });
});

test.describe('Piquou', () => {
  // Piquou se touche dans la ferme ; son bouton caché (clavier) fait la même chose.
  const aide = (page: Page) => bouton(page, 'Aide de Piquou');
  const carteDePiquou = (page: Page) => page.getByRole('region', { name: 'Carte de Piquou' });

  test('ses messages se montrent seuls puis se replient seuls ; le dernier reste dans la page', async ({
    page,
  }) => {
    await ouvrir(page);
    // Bonjour : montré sans rien toucher.
    await expect(cactus(page)).not.toHaveClass(/masque/);
    await expect(cactus(page)).toContainText(/Bonjour/);
    await page.clock.fastForward(11_000);
    await page.clock.runFor(200);
    // Repliée, elle est toujours dans le DOM (lecteurs d'écran), pas à l'œil.
    await expect(cactus(page)).toHaveClass(/masque/);
    await expect(cactus(page)).toContainText(/\S/);
    // Un nouveau conseil (le temps passe) rouvre la bulle, qui se replie seule ~5 s plus tard.
    await page.clock.fastForward(3 * 3_600_000);
    await page.clock.runFor(200);
    await expect(cactus(page)).toContainText(/soif|petit creux/);
    await expect(cactus(page)).not.toHaveClass(/masque/);
    await page.clock.fastForward(6_000);
    await page.clock.runFor(200);
    await expect(cactus(page)).toHaveClass(/masque/);
    await expect(cactus(page)).toContainText(/soif|petit creux/);
    // Piquou parle peu (Fabio, 12/12/2026) : soigner le cochon d'Inde nommé fait passer le conseil
    // à l'autre pour le même besoin, sans rouvrir la bulle (il ne parle que d'un NOUVEAU besoin).
    const avant = (await cactus(page).textContent()) ?? '';
    const nom = /Popcorn/.test(avant) ? 'Popcorn' : 'Chocolat';
    const autre = nom === 'Popcorn' ? 'Chocolat' : 'Popcorn';
    const besoin = /soif/.test(avant) ? /soif/ : /petit creux/;
    await appuyer(bouton(page, nom));
    await bouton(page, besoin.source === 'soif' ? 'Eau' : 'Foin').click();
    await page.keyboard.press('Escape');
    await page.clock.runFor(200);
    await expect(cactus(page)).toContainText(autre);
    await expect(cactus(page)).toContainText(besoin);
    await expect(cactus(page)).toHaveClass(/masque/);
  });

  test('toucher Piquou ouvre sa carte (« Quoi de neuf ? », Guide, Niveau) ; elle se ferme par sa croix ou Échap', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(carteDePiquou(page)).toHaveCount(0);
    await appuyer(aide(page));
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(carteDePiquou(page)).toBeVisible();
    await expect(carteDePiquou(page).getByTestId('quoi-de-neuf')).toContainText('Quoi de neuf ?');
    await expect(carteDePiquou(page).getByRole('button', { name: 'Guide' })).toBeVisible();
    await expect(carteDePiquou(page).getByTestId('tuile-niveau')).toContainText('Niveau 1');
    // « Comment jouer ? » a quitté la carte (le guide l'explique).
    await expect(page.getByRole('region', { name: 'Comment jouer ?' })).toHaveCount(0);
    // L'aide prend la place de la bulle des messages (qui reste dans la page). Mode concentration :
    // les messages sont en `visibility: hidden`, donc absents de l'arbre d'accessibilité.
    await expect(page.getByRole('status', { name: 'Le cactus', includeHidden: true })).toHaveClass(
      /masque/,
    );
    // Plein écran (demande de Fabio, 12/12/2026) : la carte couvre tout l'écran, avec le conseil
    // du moment en tête.
    const vue = page.viewportSize();
    if (!vue) throw new Error('pas de taille d’écran');
    // (après l'animation d'apparition, en ressort)
    await expect
      .poll(async () => {
        const c = await carteDePiquou(page).boundingBox();
        return (
          !!c && c.x <= 1 && c.y <= 1 && c.width >= vue.width - 1 && c.height >= vue.height - 1
        );
      })
      .toBe(true);
    await expect(carteDePiquou(page).locator('.piquou-entete')).toContainText('Piquou');
    await bouton(page, 'Fermer l’aide').click();
    await expect(carteDePiquou(page)).toHaveCount(0);
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'false');
    await appuyer(aide(page));
    await expect(carteDePiquou(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(carteDePiquou(page)).toHaveCount(0);
  });
});

/** Les boutons visibles de moins de 48 px dans l'une ou l'autre dimension. */
const petitsBoutons = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button')]
      .filter((b) => {
        const s = getComputedStyle(b);
        const r = b.getBoundingClientRect();
        return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0;
      })
      .map((b) => ({
        nom: b.getAttribute('aria-label') ?? b.textContent?.trim() ?? '?',
        l: Math.round(b.getBoundingClientRect().width),
        h: Math.round(b.getBoundingClientRect().height),
      }))
      .filter((b) => b.l < 48 || b.h < 48),
  );

test.describe('Messages en haut', () => {
  test('la bulle de Piquou et la réaction s’affichent en haut, sous les coins, sans se chevaucher', async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(cactus(page)).toBeVisible();
    await appuyer(bouton(page, 'Popcorn'));
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    // Fiche refermée : la pile du haut (bulle puis réaction) reprend sa place sous les coins.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const boites = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '.zone-messages .bulle:not(.masque), .reaction.visible, .barre-progres, .bouton-reglages',
        ),
      ].map((e) => {
        const r = e.getBoundingClientRect();
        return { nom: e.className, g: r.left, d: r.right, h: r.top, b: r.bottom };
      }),
    );
    const vue = page.viewportSize();
    expect(boites.map((b) => b.nom)).toHaveLength(4);
    const coins = boites.filter((b) => /barre-progres|reglages/.test(b.nom));
    const messages = boites.filter((b) => !/barre-progres|reglages/.test(b.nom));
    for (const m of messages) {
      // En haut : sous les coins, dans la moitié haute de l'écran.
      for (const c of coins) expect(m.h, m.nom).toBeGreaterThanOrEqual(c.b);
      expect(m.b, m.nom).toBeLessThan((vue?.height ?? 0) / 2);
      expect(m.g, m.nom).toBeGreaterThanOrEqual(0);
      expect(m.d, m.nom).toBeLessThanOrEqual(vue?.width ?? 0);
    }
    for (const [i, a] of boites.entries()) {
      for (const b of boites.slice(i + 1)) {
        const touche = a.g < b.d && b.g < a.d && a.h < b.b && b.h < a.b;
        expect(touche, `${a.nom} / ${b.nom}`).toBe(false);
      }
    }
  });
});

test.describe('Mode concentration (fiche ouverte)', () => {
  test('fiche ouverte : les coins s’effacent, le message prend le haut sans toucher la fiche', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    for (const nom of ['Plus d’actions', 'Recentrer']) {
      await expect(bouton(page, nom)).toBeHidden();
    }
    await expect(page.locator('.bouton-courrier')).toBeHidden();
    await expect(page.locator('.bouton-reglages')).toBeHidden();
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    await page.waitForTimeout(500);
    const boites = await page.evaluate(() =>
      [
        ...document.querySelectorAll<HTMLElement>(
          '.zone-messages .bulle:not(.masque), .reaction.visible, .menu-carte',
        ),
      ]
        .filter((e) => getComputedStyle(e).display !== 'none')
        .map((e) => {
          const r = e.getBoundingClientRect();
          return { nom: e.className, g: r.left, d: r.right, h: r.top, b: r.bottom };
        }),
    );
    // Un seul message (la réaction) et la fiche.
    expect(boites.map((b) => b.nom).filter((n) => /reaction|bulle/.test(n))).toHaveLength(1);
    expect(boites.length).toBe(2);
    const vue = page.viewportSize();
    const [a, b] = boites;
    if (!a || !b) throw new Error('boîtes manquantes');
    for (const x of boites) {
      expect(x.g, x.nom).toBeGreaterThanOrEqual(0);
      expect(x.d, x.nom).toBeLessThanOrEqual(vue?.width ?? 0);
    }
    const touche = a.g < b.d && b.g < a.d && a.h < b.b && b.h < a.b;
    expect(touche, `${a.nom} / ${b.nom}`).toBe(false);
    // Fiche refermée (Échap) : les coins reviennent.
    await page.keyboard.press('Escape');
    await expect(bouton(page, 'Plus d’actions')).toBeVisible();
    await expect(bouton(page, 'Recentrer')).toBeVisible();
  });
});

test.describe('Éventail « + »', () => {
  test('« + » ouvert : icônes seules, aucun bouton ne se chevauche, tout reste dans l’écran', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await expect(bouton(page, 'Carnet')).toBeVisible();
    // Après l'animation d'ouverture.
    await page.waitForTimeout(600);
    const boites = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#eventail-plus .rond-disque, .plus')].map((e) => {
        const r = e.getBoundingClientRect();
        return {
          nom: e.closest('button')?.getAttribute('aria-label') ?? e.className,
          g: r.left,
          d: r.right,
          h: r.top,
          b: r.bottom,
        };
      }),
    );
    const vue = page.viewportSize();
    // Pas de libellé écrit : les noms restent accessibles (aria-label).
    await expect(page.locator('#eventail-plus .rond-texte')).toHaveCount(0);
    expect(boites.map((b) => b.nom)).toHaveLength(3);
    for (const [i, a] of boites.entries()) {
      expect(a.g, a.nom).toBeGreaterThanOrEqual(0);
      expect(a.h, a.nom).toBeGreaterThanOrEqual(0);
      expect(a.d, a.nom).toBeLessThanOrEqual(vue?.width ?? 0);
      expect(a.b, a.nom).toBeLessThanOrEqual(vue?.height ?? 0);
      for (const b of boites.slice(i + 1)) {
        const touche = a.g < b.d && b.g < a.d && a.h < b.b && b.h < a.b;
        expect(touche, `${a.nom} / ${b.nom}`).toBe(false);
      }
    }
  });

  test('le + ouvre Construire et Carnet ; Échap les referme', async ({ page }) => {
    await ouvrir(page);
    const plus = bouton(page, 'Plus d’actions');
    await expect(plus).toHaveAttribute('aria-expanded', 'false');
    for (const nom of ['Construire', 'Carnet']) {
      await expect(bouton(page, nom)).toHaveCount(0);
    }
    await plus.click();
    await expect(plus).toHaveAttribute('aria-expanded', 'true');
    for (const nom of ['Construire', 'Carnet']) {
      await expect(bouton(page, nom)).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(plus).toHaveAttribute('aria-expanded', 'false');
    await expect(bouton(page, 'Construire')).toHaveCount(0);
    // Un second appui sur le + ferme aussi.
    await plus.click();
    await plus.click();
    await expect(plus).toHaveAttribute('aria-expanded', 'false');
  });

  test('Construire ouvre le catalogue des constructions (J6), Fermer le referme', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Construire').click();
    const catalogue = page.getByRole('dialog', { name: 'Construire' });
    await expect(catalogue).toBeVisible();
    await expect(bouton(page, 'Plus d’actions')).toHaveAttribute('aria-expanded', 'false');
    await catalogue.getByRole('button', { name: 'Fermer' }).click();
    await expect(catalogue).toHaveCount(0);
    // Le jeu reste jouable.
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    expect(erreurs).toEqual([]);
  });

  test('Construire : trois onglets, ce qui s’achète en haut, rien ne déborde', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Construire').click();
    const catalogue = page.getByRole('dialog', { name: 'Construire' });
    for (const [onglet, achat] of [
      ['Jouets', 'cachetteMaison'],
      ['Utile', 'mangeoire'],
      ['Terrain', 'cabane'],
    ] as const) {
      await catalogue.getByRole('tab', { name: onglet }).click();
      await expect(catalogue.getByRole('tab', { name: onglet })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      await expect(catalogue.getByTestId(`construction-${achat}`)).toBeVisible();
      await expect.poll(() => petitsBoutons(page)).toEqual([]);
      // Ça défile sans barre visible (règle de Fabio, 25/12/2026).
      expect(
        await catalogue.getByRole('tabpanel').evaluate((e) => getComputedStyle(e).scrollbarWidth),
      ).toBe('none');
      // Rien ne déborde en largeur.
      expect(
        await catalogue.evaluate((e) =>
          [...e.querySelectorAll('*')].every(
            (x) =>
              x.scrollWidth <= x.clientWidth + 1 ||
              getComputedStyle(x).overflow === 'hidden' ||
              getComputedStyle(x).display === 'inline',
          ),
        ),
      ).toBe(true);
    }
  });
});

test.describe('Carnet depuis le « + »', () => {
  test('Carnet ouvre le vrai carnet (plus de « Bientôt ! »), Échap le referme', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await bouton(page, 'Carnet').click();
    const carnet = page.getByRole('dialog', { name: 'Carnet' });
    await expect(carnet).toBeVisible();
    await expect(bouton(page, 'Plus d’actions')).toHaveAttribute('aria-expanded', 'false');
    // La bulle de Piquou peut être cachée pendant le carnet : on vérifie seulement l'absence de « Bientôt ! ».
    await expect(page.getByText('Bientôt !')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(carnet).toHaveCount(0);
    // Le jeu reste jouable.
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    expect(erreurs).toEqual([]);
  });
});

test.describe('Menu', () => {
  test('Mouvements réduits : se règle, se garde dans localStorage et après rechargement', async ({
    page,
  }) => {
    await ouvrir(page);
    const ecran = page.locator('main.ecran');
    await expect(ecran).not.toHaveClass(/mouvement-reduit/);
    const reglages = bouton(page, 'Menu');
    await expect(reglages).toHaveAttribute('aria-expanded', 'false');
    await reglages.click();
    // Le coin s'efface dès que la fenêtre s'ouvre : on le retrouve par sa classe, pas par son rôle.
    await expect(page.locator('.bouton-reglages')).toHaveAttribute('aria-expanded', 'true');
    const panneau = page.getByRole('dialog', { name: 'Menu', exact: true });
    await expect(panneau).toBeVisible();
    const interrupteur = panneau.getByRole('button', { name: 'Calme' });
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'false');
    await interrupteur.click();
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'true');
    await expect(ecran).toHaveClass(/mouvement-reduit/);
    expect(
      await page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? '{}'), CLE_REGLAGES),
    ).toMatchObject({ mouvementReduit: true });

    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect(page.locator('main.ecran')).toHaveClass(/mouvement-reduit/);
    await bouton(page, 'Menu').click();
    await expect(
      page
        .getByRole('dialog', { name: 'Menu', exact: true })
        .getByRole('button', { name: 'Calme' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Et on peut le défaire.
    await page
      .getByRole('dialog', { name: 'Menu', exact: true })
      .getByRole('button', { name: 'Calme' })
      .click();
    await expect(page.locator('main.ecran')).not.toHaveClass(/mouvement-reduit/);
    expect(
      await page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? '{}'), CLE_REGLAGES),
    ).toMatchObject({ mouvementReduit: false });
  });

  test('Réglages se ferme par Échap et un réglage cassé ne plante rien', async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem(c, 'pas du json'), CLE_REGLAGES);
    await ouvrir(page);
    await bouton(page, 'Menu').click();
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0);
    await expect(page.locator('main.ecran')).not.toHaveClass(/mouvement-reduit/);
  });
});

test.describe('Premier lancement', () => {
  test('les deux santés sont au moins à 65', async ({ page }) => {
    await ouvrir(page);
    for (const cochon of ['Popcorn', 'Chocolat']) {
      const m = page.getByRole('meter', { name: `Santé de ${cochon}` });
      await expect(m).toBeVisible();
      expect(Number(await m.getAttribute('aria-valuenow')), cochon).toBeGreaterThanOrEqual(65);
    }
  });
});

test.describe('Écran dégagé et cibles tactiles', () => {
  /**
   * Somme (approximative) des boîtes des contrôles visibles hors canvas : boutons, jauges,
   * bulles et messages visibles, sans compter deux fois ce qui est imbriqué, rognés à l'écran.
   */
  async function partCouverte(page: Page): Promise<number> {
    return page.evaluate(() => {
      const vue = { l: window.innerWidth, h: window.innerHeight };
      const visibles = [
        ...document.querySelectorAll<HTMLElement>(
          'button, [role="meter"], [role="status"], [role="region"], [role="group"][class*="menu"]',
        ),
      ].filter((el) => {
        if (el.closest('canvas')) return false;
        const s = getComputedStyle(el);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0)
          return false;
        const r = el.getBoundingClientRect();
        return r.width > 1 && r.height > 1;
      });
      let total = 0;
      for (const el of visibles) {
        if (visibles.some((autre) => autre !== el && autre.contains(el))) continue;
        const r = el.getBoundingClientRect();
        const l = Math.max(0, Math.min(r.right, vue.l) - Math.max(r.left, 0));
        const h = Math.max(0, Math.min(r.bottom, vue.h) - Math.max(r.top, 0));
        total += l * h;
      }
      return total / (vue.l * vue.h);
    });
  }

  test('au repos, les contrôles couvrent au plus 20 % de l’écran', async ({ page }) => {
    await ouvrir(page);
    // Au repos : la bulle de salutation s'est repliée et la réaction s'est effacée.
    await page.clock.fastForward(15_000);
    await page.clock.runFor(200);
    await expect(cactus(page)).toHaveClass(/masque/);
    const part = await partCouverte(page);
    test
      .info()
      .annotations.push({ type: 'couverture', description: `${(part * 100).toFixed(1)} %` });
    expect(part).toBeLessThanOrEqual(0.2);
  });

  test('les coins (barre du haut, Réglages, Courrier, +) ont la même hauteur, les mêmes marges et sont alignés ; Recentrer au-dessus du +', async ({
    page,
  }) => {
    await ouvrir(page);
    const vue = page.viewportSize();
    if (!vue) throw new Error('pas de taille d’écran');
    const boite = async (nom: string) => {
      const b = await bouton(page, nom).boundingBox();
      if (!b) throw new Error(`${nom} invisible`);
      return b;
    };
    // Haut : une seule barre fine et longue (niveau, pièces) de la gauche jusqu'à Réglages ;
    // bas gauche : le courrier (rendu COUR-B-icone, 19/12/2026) ; bas droite : le « + », Recentrer juste au-dessus (Fabio, 12/12/2026).
    const barre = await page.getByTestId('barre-progres').boundingBox();
    if (!barre) throw new Error('barre du haut invisible');
    const hg = barre;
    const hd = await boite('Menu');
    const bg = await boite('Courrier');
    const bd = await boite('Plus d’actions');
    const recentrer = await boite('Recentrer');
    // Même taille (au pixel près) pour les boutons ronds.
    for (const b of [bg, bd, recentrer]) {
      expect(Math.abs(b.width - hd.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.height - hd.height)).toBeLessThanOrEqual(1);
    }
    // La barre du haut : une ligne fine et discrète (Fabio), centrée sur la hauteur de Réglages.
    // 33 px au plus : la mesure d'avant, quand les coins faisaient 64 px (56 px depuis la PR 201).
    expect(hg.height).toBeLessThanOrEqual(33);
    expect(Math.abs(hg.y + hg.height / 2 - (hd.y + hd.height / 2))).toBeLessThanOrEqual(1);
    // Alignés deux à deux : même bas en bas, mêmes colonnes.
    expect(Math.abs(bg.y - bd.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(hg.x - bg.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(hd.x - bd.x)).toBeLessThanOrEqual(1);
    // La barre s'étend jusqu'à Réglages (téléphone), sans le toucher.
    expect(hg.x + hg.width).toBeLessThanOrEqual(hd.x - 4);
    // … sans dépasser 420 px de large sur grand écran (Fabio, 12/12/2026).
    expect(hg.width).toBeLessThanOrEqual(421);
    if (hd.x - hg.x < 420) expect(hg.x + hg.width).toBeGreaterThanOrEqual(hd.x - 24);
    // Recentrer : dans la colonne du « + », juste au-dessus, sans le toucher.
    expect(Math.abs(recentrer.x - bd.x)).toBeLessThanOrEqual(1);
    expect(recentrer.y + recentrer.height).toBeLessThanOrEqual(bd.y - 4);
    expect(recentrer.y + recentrer.height).toBeGreaterThanOrEqual(bd.y - 24);
    // Mêmes marges aux quatre bords, et rien de coupé.
    const marges = [hg.x, hd.y, vue.width - (hd.x + hd.width), vue.height - (bd.y + bd.height)];
    for (const m of marges) {
      expect(m).toBeGreaterThanOrEqual(8);
      expect(Math.abs(m - marges[0]!)).toBeLessThanOrEqual(1);
    }
  });

  test('cibles tactiles >= 48 px : au repos', async ({ page }) => {
    await ouvrir(page);
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('cibles tactiles >= 48 px : menu du cochon ouvert', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    await expect(bouton(page, 'Câlin')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('cibles tactiles >= 48 px : éventail « + » ouvert', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await expect(bouton(page, 'Carnet')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('cibles tactiles >= 48 px : réglages ouverts', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Menu').click();
    await expect(bouton(page, 'Calme')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('le texte visible fait au moins 16 px', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    const petits = await page.evaluate(() => {
      const res: string[] = [];
      const parcours = document.createTreeWalker(
        document.querySelector('main') as Node,
        NodeFilter.SHOW_TEXT,
      );
      for (let n = parcours.nextNode(); n; n = parcours.nextNode()) {
        const t = n.textContent?.trim();
        const el = n.parentElement;
        if (!t || !el || el.closest('[aria-hidden="true"]')) continue;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (s.visibility === 'hidden' || s.display === 'none' || r.width < 2 || r.height < 2)
          continue;
        if (parseFloat(s.fontSize) < 16) res.push(`${t} (${s.fontSize})`);
      }
      return res;
    });
    expect(petits).toEqual([]);
  });
});

/** Contrôles fixes dont le centre est recouvert par autre chose (le menu ouvert, par exemple). */
const CONTROLES_FIXES = ['Recentrer', 'Courrier', 'Menu', 'Plus d’actions'];
function recouverts(page: Page, noms: string[] = CONTROLES_FIXES): Promise<string[]> {
  return page.evaluate((noms) => {
    const res: string[] = [];
    for (const nom of noms) {
      const b = [...document.querySelectorAll<HTMLElement>('button')].find((x) =>
        (x.getAttribute('aria-label') ?? x.textContent ?? '').includes(nom),
      );
      if (!b) {
        res.push(`${nom} : introuvable`);
        continue;
      }
      const r = b.getBoundingClientRect();
      const dessus = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!dessus || !b.contains(dessus)) {
        const qui =
          dessus?.closest('[aria-label]')?.getAttribute('aria-label') ?? dessus?.className;
        res.push(`${nom} : recouvert par ${qui}`);
      }
    }
    return res;
  }, noms);
}

test.describe('Mode concentration : un menu ouvert efface le reste', () => {
  const COINS = ['Recentrer', 'Courrier', 'Menu', 'Plus d’actions'];

  for (const cochon of ['Popcorn', 'Chocolat']) {
    test(`le menu de ${cochon} efface les quatre coins, qui reviennent à la fermeture`, async ({
      page,
    }) => {
      // Plusieurs ouvertures de menu sur une scène WebGL logicielle : lent.
      test.slow();
      await ouvrir(page);
      for (let essai = 0; essai < 2; essai++) {
        await appuyer(bouton(page, cochon));
        await expect(bouton(page, 'Câlin')).toBeVisible();
        for (const nom of COINS) await expect(bouton(page, nom), nom).toBeHidden();
        await page.keyboard.press('Escape');
        for (const nom of COINS) await expect(bouton(page, nom), nom).toBeVisible();
        expect(await recouverts(page)).toEqual([]);
        await page.clock.runFor(1000);
      }
    });
  }

  test('Réglages, aide de Piquou et « + » ouverts tour à tour : seul leur coin reste, rien n’est recouvert', async ({
    page,
  }) => {
    await ouvrir(page);
    // Au départ, Piquou salue : sa bulle s'efface avec le reste dès qu'un panneau s'ouvre.
    await expect(cactus(page)).toBeVisible();
    const panneaux: [string, () => Promise<void>][] = [
      ['Menu', () => expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toBeVisible()],
      [
        'Aide de Piquou',
        () => expect(page.getByRole('region', { name: 'Carte de Piquou' })).toBeVisible(),
      ],
      ['Plus d’actions', () => expect(bouton(page, 'Carnet')).toBeVisible()],
    ];
    for (const [nom, ouvert] of panneaux) {
      // Piquou se touche dans la ferme : ici, son bouton caché (clavier).
      if (nom === 'Aide de Piquou') await appuyer(bouton(page, nom));
      else await bouton(page, nom).click();
      await ouvert();
      await expect(page.locator('.zone-messages')).toBeHidden();
      for (const autre of COINS.filter((c) => c !== nom)) {
        await expect(bouton(page, autre), autre).toBeHidden();
      }
      if (nom === 'Aide de Piquou') {
        // La carte de Piquou est en plein écran : elle couvre tout, et se ferme par sa croix.
        await bouton(page, 'Fermer l’aide').click();
      } else {
        if (nom === 'Menu') {
          // Une fenêtre (croix en haut à droite), son coin s'efface avec les autres.
          await bouton(page, 'Fermer').click();
          await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0);
        } else {
          expect(await recouverts(page, [nom])).toEqual([]);
          await bouton(page, nom).click();
        }
      }
      for (const c of COINS) await expect(bouton(page, c), c).toBeVisible();
    }
  });
});

test.describe('Panneaux ouverts : aucun ne recouvre un contrôle', () => {
  test('au clavier, Nettoyer (caché, visible au focus) n’est jamais sous le panneau Réglages', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Menu').click();
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toBeVisible();
    // Fenêtre ouverte : Tab et Maj+Tab restent dedans, jamais sur un bouton caché derrière.
    const dedans = () =>
      page
        .getByRole('dialog', { name: 'Menu', exact: true })
        .evaluate((d) => d !== document.activeElement && d.contains(document.activeElement));
    for (const touche of ['Shift+Tab', 'Tab'])
      for (let i = 0; i < 25; i++) {
        await page.keyboard.press(touche);
        expect(await dedans(), `${touche} ${i + 1}`).toBe(true);
      }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0);
    // Le clavier repart du bouton qui avait ouvert la fenêtre.
    await expect(bouton(page, 'Menu')).toBeFocused();
    const nettoyer = bouton(page, 'Nettoyer');
    for (let i = 0; i < 60; i++) {
      if (await nettoyer.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(nettoyer).toBeFocused();
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0);
    expect(await recouverts(page, ['Nettoyer'])).toEqual([]);
  });
});

test.describe('Caméra libre', () => {
  test('molette sur la scène puis Recentrer : rien ne casse, le jeu reste jouable', async ({
    page,
  }) => {
    test.slow();
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    const boite = await page.locator('canvas').boundingBox();
    expect(boite).not.toBeNull();
    const cx = (boite?.x ?? 0) + (boite?.width ?? 0) / 2;
    const cy = (boite?.y ?? 0) + (boite?.height ?? 0) * 0.7;
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, -600);
    await page.clock.runFor(500);
    await page.mouse.wheel(0, 900);
    await page.clock.runFor(500);
    await bouton(page, 'Recentrer').click();
    await page.clock.runFor(1500);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Prairie de Popcorn et Chocolat' })).toBeVisible();
    await expect(bouton(page, 'Recentrer')).toBeVisible();
    // Après recentrage : le menu s'ouvre encore et un soin marche.
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    expect(erreurs).toEqual([]);
  });

  test('Recentrer appuyé plusieurs fois très vite, puis menu ouvert : rien ne casse', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    // Menu ouvert, Recentrer est effacé (mode concentration) : on le presse juste avant.
    for (let i = 0; i < 5; i++) await bouton(page, 'Recentrer').dispatchEvent('click');
    await appuyer(bouton(page, 'Popcorn'));
    await expect(menu(page, 'Popcorn')).toBeAttached();
    expect(erreurs).toEqual([]);
  });
});
