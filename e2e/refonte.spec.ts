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
  await page.goto('/');
  await expect(bouton(page, 'Mimou')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
}

test.describe('Menu en cercle autour du cochon', () => {
  test('le bouton du cochon ouvre le menu, un second appui le ferme', async ({ page }) => {
    await ouvrir(page);
    await expect(menus(page)).toHaveCount(0);
    await appuyer(bouton(page, 'Mimou'));
    await expect(menu(page, 'Mimou')).toBeAttached();
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'true');
    await appuyer(bouton(page, 'Mimou'));
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'false');
  });

  test('le bouton Fermer ferme le menu', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Poupi'));
    await expect(menu(page, 'Poupi')).toBeAttached();
    await bouton(page, 'Fermer').click();
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Poupi')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('meter', { name: 'Satiété de Poupi' })).toHaveCount(0);
  });

  test('Échap ferme le menu', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Mimou'));
    await expect(menu(page, 'Mimou')).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(menus(page)).toHaveCount(0);
    await expect(bouton(page, 'Mimou')).toHaveAttribute('aria-pressed', 'false');
  });

  test('le menu contient la fiche (Ventre, Eau, Bonheur) et les six soins, stock de champignons dit', async ({
    page,
  }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Mimou'));
    const m = menu(page, 'Mimou');
    for (const nom of ['Satiété de Mimou', 'Eau de Mimou', 'Bonheur de Mimou']) {
      await expect(m.getByRole('meter', { name: nom })).toBeVisible();
    }
    await expect(m.getByText('Ventre')).toBeVisible();
    for (const nom of ['Foin', 'Légumes', 'Granulés', 'Champignons exotiques', 'Eau', 'Câlin']) {
      await expect(m.getByRole('button', { name: nom, exact: true })).toBeVisible();
    }
    await expect(bouton(page, 'Champignons exotiques')).toHaveAccessibleDescription('3 en stock');
  });

  test("le menu reste dans l'écran", async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Poupi'));
    await expect(menu(page, 'Poupi')).toBeAttached();
    const vue = page.viewportSize();
    for (const nom of [
      'Foin',
      'Légumes',
      'Granulés',
      'Champignons exotiques',
      'Eau',
      'Câlin',
      'Fermer',
    ]) {
      const b = await bouton(page, nom).boundingBox();
      expect(b, nom).not.toBeNull();
      expect(b?.x ?? -1, `${nom} gauche`).toBeGreaterThanOrEqual(0);
      expect(b?.y ?? -1, `${nom} haut`).toBeGreaterThanOrEqual(0);
      expect((b?.x ?? 0) + (b?.width ?? 0), `${nom} droite`).toBeLessThanOrEqual(vue?.width ?? 0);
      expect((b?.y ?? 0) + (b?.height ?? 0), `${nom} bas`).toBeLessThanOrEqual(vue?.height ?? 0);
    }
  });
});

test.describe('Piquou', () => {
  const aide = (page: Page) => bouton(page, 'Aide de Piquou');
  const bulleAide = (page: Page) => page.getByRole('region', { name: 'Comment jouer ?' });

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
  });

  test("toucher Piquou ouvre l'aide des gestes ; elle se ferme par son bouton, Échap ou un appui ailleurs", async ({
    page,
  }) => {
    await ouvrir(page);
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(bulleAide(page)).toHaveCount(0);
    await aide(page).click();
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(bulleAide(page)).toBeVisible();
    for (const geste of ['cochon d’Inde', 'cabane', 'Un doigt', 'Deux doigts']) {
      await expect(bulleAide(page)).toContainText(geste);
    }
    // L'aide prend la place de la bulle des messages (qui reste dans la page).
    await expect(cactus(page)).toHaveClass(/masque/);
    await bouton(page, 'Fermer l’aide').click();
    await expect(bulleAide(page)).toHaveCount(0);
    await expect(aide(page)).toHaveAttribute('aria-expanded', 'false');
    // Un second appui sur Piquou referme aussi.
    await aide(page).click();
    await aide(page).click();
    await expect(bulleAide(page)).toHaveCount(0);
    await aide(page).click();
    await page.keyboard.press('Escape');
    await expect(bulleAide(page)).toHaveCount(0);
    // Ouvrir un cochon d'Inde referme l'aide.
    await aide(page).click();
    await appuyer(bouton(page, 'Mimou'));
    await expect(menu(page, 'Mimou')).toBeAttached();
    await expect(bulleAide(page)).toHaveCount(0);
  });
});

test.describe('Éventail « + »', () => {
  test('le + ouvre Construire, Carnet, Boutique ; Échap les referme', async ({ page }) => {
    await ouvrir(page);
    const plus = bouton(page, 'Plus d’actions');
    await expect(plus).toHaveAttribute('aria-expanded', 'false');
    for (const nom of ['Construire', 'Carnet', 'Boutique']) {
      await expect(bouton(page, nom)).toHaveCount(0);
    }
    await plus.click();
    await expect(plus).toHaveAttribute('aria-expanded', 'true');
    for (const nom of ['Construire', 'Carnet', 'Boutique']) {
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

  for (const nom of ['Construire', 'Carnet', 'Boutique']) {
    test(`${nom} : Piquou répond « Bientôt ! », rien ne casse`, async ({ page }) => {
      const erreurs: string[] = [];
      page.on('pageerror', (e) => erreurs.push(e.message));
      await ouvrir(page);
      // On attend que la bulle de bienvenue se replie : « Bientôt ! » doit la rouvrir seul.
      await page.clock.fastForward(11_000);
      await page.clock.runFor(200);
      await expect(cactus(page)).toHaveClass(/masque/);
      await bouton(page, 'Plus d’actions').click();
      await bouton(page, nom).click();
      await expect(cactus(page)).toContainText('Bientôt !');
      await expect(cactus(page)).not.toHaveClass(/masque/);
      // Ce n'est pas l'aide qui s'ouvre, seulement le message.
      await expect(bouton(page, 'Aide de Piquou')).toHaveAttribute('aria-expanded', 'false');
      await expect(bouton(page, 'Plus d’actions')).toHaveAttribute('aria-expanded', 'false');
      // Le jeu reste jouable.
      await appuyer(bouton(page, 'Mimou'));
      await expect(menu(page, 'Mimou')).toBeAttached();
      expect(erreurs).toEqual([]);
    });
  }
});

test.describe('Réglages', () => {
  test('Mouvements réduits : se règle, se garde dans localStorage et après rechargement', async ({
    page,
  }) => {
    await ouvrir(page);
    const ecran = page.locator('main.ecran');
    await expect(ecran).not.toHaveClass(/mouvement-reduit/);
    const reglages = bouton(page, 'Réglages');
    await expect(reglages).toHaveAttribute('aria-expanded', 'false');
    await reglages.click();
    await expect(reglages).toHaveAttribute('aria-expanded', 'true');
    const panneau = page.getByRole('region', { name: 'Réglages' });
    await expect(panneau).toBeVisible();
    const interrupteur = panneau.getByRole('button', { name: 'Mouvements réduits' });
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'false');
    await interrupteur.click();
    await expect(interrupteur).toHaveAttribute('aria-pressed', 'true');
    await expect(ecran).toHaveClass(/mouvement-reduit/);
    expect(
      await page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? '{}'), CLE_REGLAGES),
    ).toMatchObject({ mouvementReduit: true });

    await page.reload();
    await expect(bouton(page, 'Mimou')).toBeAttached();
    await expect(page.locator('main.ecran')).toHaveClass(/mouvement-reduit/);
    await bouton(page, 'Réglages').click();
    await expect(
      page
        .getByRole('region', { name: 'Réglages' })
        .getByRole('button', { name: 'Mouvements réduits' }),
    ).toHaveAttribute('aria-pressed', 'true');

    // Et on peut le défaire.
    await page
      .getByRole('region', { name: 'Réglages' })
      .getByRole('button', { name: 'Mouvements réduits' })
      .click();
    await expect(page.locator('main.ecran')).not.toHaveClass(/mouvement-reduit/);
    expect(
      await page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? '{}'), CLE_REGLAGES),
    ).toMatchObject({ mouvementReduit: false });
  });

  test('Réglages se ferme par Échap et un réglage cassé ne plante rien', async ({ page }) => {
    await page.addInitScript((c) => localStorage.setItem(c, 'pas du json'), CLE_REGLAGES);
    await ouvrir(page);
    await bouton(page, 'Réglages').click();
    await expect(page.getByRole('region', { name: 'Réglages' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('region', { name: 'Réglages' })).toHaveCount(0);
    await expect(page.locator('main.ecran')).not.toHaveClass(/mouvement-reduit/);
  });
});

test.describe('Premier lancement', () => {
  test('les deux santés sont au moins à 65', async ({ page }) => {
    await ouvrir(page);
    for (const cochon of ['Mimou', 'Poupi']) {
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

  test('les quatre boutons de coin ont la même taille, les mêmes marges et sont alignés', async ({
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
    const hg = await boite('Aide de Piquou');
    const hd = await boite('Réglages');
    const bg = await boite('Recentrer');
    const bd = await boite('Plus d’actions');
    // Même taille (au pixel près).
    for (const b of [hd, bg, bd]) {
      expect(Math.abs(b.width - hg.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(b.height - hg.height)).toBeLessThanOrEqual(1);
    }
    // Alignés deux à deux : même haut en haut, même bas en bas, mêmes colonnes.
    expect(Math.abs(hg.y - hd.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(bg.y - bd.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(hg.x - bg.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(hd.x - bd.x)).toBeLessThanOrEqual(1);
    // Mêmes marges aux quatre bords, et rien de coupé.
    const marges = [hg.x, hg.y, vue.width - (hd.x + hd.width), vue.height - (bd.y + bd.height)];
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
    await appuyer(bouton(page, 'Mimou'));
    await expect(bouton(page, 'Câlin')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('cibles tactiles >= 48 px : éventail « + » ouvert', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Plus d’actions').click();
    await expect(bouton(page, 'Boutique')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('cibles tactiles >= 48 px : réglages ouverts', async ({ page }) => {
    await ouvrir(page);
    await bouton(page, 'Réglages').click();
    await expect(bouton(page, 'Mouvements réduits')).toBeVisible();
    await expect.poll(() => petitsBoutons(page)).toEqual([]);
  });

  test('le texte visible fait au moins 16 px', async ({ page }) => {
    await ouvrir(page);
    await appuyer(bouton(page, 'Mimou'));
    await expect(menu(page, 'Mimou')).toBeAttached();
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
const CONTROLES_FIXES = ['Recentrer', 'Aide de Piquou', 'Réglages', 'Plus d’actions'];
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

test.describe('Menu ouvert : les autres contrôles restent atteignables', () => {
  for (const cochon of ['Mimou', 'Poupi']) {
    test(`le menu de ${cochon} ne masque aucun contrôle fixe (Recentrer, Aide de Piquou, Réglages, +)`, async ({
      page,
    }) => {
      // Cinq ouvertures de menu sur une scène WebGL logicielle : lent.
      test.slow();
      await ouvrir(page);
      // Le cochon se promène : on ouvre son menu à plusieurs endroits de la prairie.
      const tous: string[] = [];
      for (let essai = 0; essai < 5; essai++) {
        await appuyer(bouton(page, cochon));
        await expect(bouton(page, 'Câlin')).toBeVisible();
        tous.push(...(await recouverts(page)));
        await page.keyboard.press('Escape');
        await page.clock.runFor(1000);
      }
      expect([...new Set(tous)]).toEqual([]);
    });
  }
});

test.describe('Panneaux ouverts : aucun ne recouvre un contrôle', () => {
  test('Réglages, aide de Piquou et « + » ouverts tour à tour : les autres contrôles restent libres', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Réglages').click();
    await expect(page.getByRole('region', { name: 'Réglages' })).toBeVisible();
    expect(await recouverts(page)).toEqual([]);
    await bouton(page, 'Aide de Piquou').click();
    await expect(page.getByRole('region', { name: 'Comment jouer ?' })).toBeVisible();
    expect(await recouverts(page)).toEqual([]);
    await bouton(page, 'Plus d’actions').click();
    await expect(bouton(page, 'Boutique')).toBeVisible();
    expect(await recouverts(page)).toEqual([]);
  });

  test('au clavier, Nettoyer (caché, visible au focus) n’est jamais sous le panneau Réglages', async ({
    page,
  }) => {
    await ouvrir(page);
    await bouton(page, 'Réglages').click();
    await expect(page.getByRole('region', { name: 'Réglages' })).toBeVisible();
    // Le focus quitte les réglages : le panneau se replie.
    await bouton(page, 'Nettoyer').focus();
    await expect(page.getByRole('region', { name: 'Réglages' })).toHaveCount(0);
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
    await expect(page.getByRole('img', { name: 'La prairie de Mimou et Poupi' })).toBeVisible();
    await expect(bouton(page, 'Recentrer')).toBeVisible();
    // Après recentrage : le menu s'ouvre encore et un soin marche.
    await appuyer(bouton(page, 'Mimou'));
    await expect(menu(page, 'Mimou')).toBeAttached();
    await bouton(page, 'Foin').click();
    await expect(reaction(page)).toContainText(/\S/);
    expect(erreurs).toEqual([]);
  });

  test('Recentrer appuyé plusieurs fois très vite, menu ouvert : rien ne casse', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page);
    await appuyer(bouton(page, 'Mimou'));
    for (let i = 0; i < 5; i++) await bouton(page, 'Recentrer').dispatchEvent('click');
    await expect(menu(page, 'Mimou')).toBeAttached();
    expect(erreurs).toEqual([]);
  });
});
