import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Parcours des plantations payantes et du garde-manger (contrat « plantations ») : toucher un pot
 * vide, choisir une graine (elle se paie), faire mûrir (horloge simulée), récolter (+3), donner du
 * stock à un cochon d'Inde (le compteur baisse, à 0 le bouton est grisé et le conseil s'affiche),
 * carte du garde-manger et sac de granulés. Une séance « enfant » à la fin.
 *
 * Les fermes sont des sauvegardes v5 posées dans localStorage avant le chargement : la migration
 * leur donne le stock de départ (5 granulés, 3 carottes), les pots 1 et 2 et le garde-manger.
 * Les touchers sur le pot et le buffet sont de VRAIS touchers du doigt sur la scène 3D.
 */

const DEPART = new Date('2030-01-01T10:00:00');
const T0 = DEPART.getTime();
const MIN = 60_000;
const CLE = 'foliii.ferme.v1';

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
async function appuyer(loc: Locator) {
  await loc.focus();
  await loc.press('Enter');
}
const pastille = (page: Page) => page.getByTestId('pastille-pieces');
const pieces = async (page: Page) => Number(await pastille(page).getAttribute('data-pieces'));
const villageoisClavier = (page: Page, id: string) => page.locator(`[data-villageois="${id}"]`);
const emplacement = (page: Page, achat: string) => page.locator(`[data-achat="${achat}"]`);
const menu = (page: Page, cochon: string) =>
  page.getByRole('group', { name: `Soins de ${cochon}` });
const lireSauvegarde = (page: Page) =>
  page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE);
const carteDe = (page: Page, nom: string | RegExp) => page.getByRole('dialog', { name: nom });

/* ------------------------------------------------------------------------------- fermes */

interface CochonInjecte {
  id: string;
  nom: string;
  type: string;
  sexe: 'male' | 'femelle';
  neLe?: number;
  parents?: [string, string];
  bonheur?: number;
  garde?: boolean;
}
const cochon = (c: CochonInjecte) => ({
  satiete: 60,
  hydratation: 60,
  bonheur: 60,
  dernierCalinLe: 0,
  neLe: T0 - 60 * MIN,
  ...c,
});
const POPCORN: CochonInjecte = { id: 'popcorn', nom: 'Popcorn', type: 'popcorn', sexe: 'male' };
const CHOCOLAT: CochonInjecte = {
  id: 'chocolat',
  nom: 'Chocolat',
  type: 'chocolat',
  sexe: 'femelle',
};
/** Un bébé Américain (commun) né à la ferme à l'instant de départ : il n'est pas adulte. */
const BISCOTTE: CochonInjecte = {
  id: 'bebe-1',
  nom: 'Biscotte',
  type: 'americain',
  sexe: 'femelle',
  neLe: T0 - 1000,
  parents: ['popcorn', 'chocolat'],
};

interface OptionsFerme {
  cochons?: CochonInjecte[];
  pieces?: number;
  xp?: number;
  achats?: string[];
  villageois?: { id: string; arriveLe: number; commande: unknown }[];
  quete?: { index: number; progres: number };
}

/** Une ferme v5 à la date de départ ; aucun villageois ni envie ne arrive avant 1 h. */
function fermeV5(o: OptionsFerme = {}) {
  return {
    version: 5,
    creeLe: T0,
    majLe: T0,
    proprete: 100,
    champignons: 3,
    champignonsMajLe: T0,
    visites: 1,
    cochons: (o.cochons ?? [POPCORN, CHOCOLAT]).map(cochon),
    carnet: { types: { popcorn: 1, chocolat: 1, americain: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 2,
    voyages: [],
    pieces: o.pieces ?? 0,
    xp: o.xp ?? 0,
    achats: o.achats ?? [],
    villageois: o.villageois ?? [],
    envie: null,
    quete: o.quete ?? { index: 0, progres: 0 },
    marche: {
      graine: 12345,
      arrivees: 1,
      envies: 1,
      prochaineArriveeLe: T0 + 60 * MIN,
      prochaineEnvieLe: T0 + 60 * MIN,
    },
  };
}
const INES_ATTEND = { id: 'ines', arriveLe: T0, commande: { type: 'bebe' } };

/** Pose une sauvegarde avant le premier chargement seulement. */
async function injecter(page: Page, sauvegarde: unknown) {
  await page.addInitScript(
    ([cle, brut]) => {
      if (sessionStorage.getItem('e2e.injecte')) return;
      sessionStorage.setItem('e2e.injecte', '1');
      localStorage.setItem(cle as string, brut as string);
    },
    [CLE, JSON.stringify(sauvegarde)],
  );
}

/** Le crochet des outils Three.js : permet de retrouver les objets de la scène et la caméra. */
async function poserLeCrochet(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    const crochet = new EventTarget();
    const scenes: unknown[] = [];
    w.__THREE_DEVTOOLS__ = crochet;
    w.__e2eScenes = scenes;
    crochet.addEventListener('observe', (e) => {
      const o = (e as CustomEvent).detail as { isScene?: boolean } | undefined;
      if (o?.isScene) scenes.push(o);
    });
  });
}

async function ouvrir(page: Page, sauvegarde?: unknown) {
  await poserLeCrochet(page);
  if (sauvegarde) await injecter(page, sauvegarde);
  await page.clock.install({ time: DEPART });
  await page.goto('/');
  await expect(bouton(page, 'Popcorn')).toBeAttached();
  await expect(page.locator('canvas')).toBeVisible();
  await expect(pastille(page)).toBeVisible();
}

async function passerLeTemps(page: Page, minutes: number) {
  await page.clock.fastForward(minutes * MIN);
  await page.clock.runFor(200);
}

/* ------------------------------------------------------------------------ toucher en 3D */

interface Vec3 {
  x: number;
  z: number;
  clone(): Vec3;
  setY(y: number): Vec3;
  project(camera: unknown): { x: number; y: number; z: number };
}
interface Obj3D {
  name: string;
  position: Vec3;
  getWorldPosition(cible: Vec3): Vec3;
  children: Obj3D[];
  updateWorldMatrix(parents: boolean, enfants: boolean): void;
}
interface Scene3D {
  traverse(f: (o: Obj3D) => void): void;
  __r3f?: { root?: { getState?: () => { camera?: { updateMatrixWorld(): void } } } };
}

/** Où l'objet de la scène nommé `nom` est à l'écran (px de la page), `hauteur` au-dessus du sol. */
async function surEcran(page: Page, nom: string, hauteur: number) {
  return page.evaluate(
    ([n, h]) => {
      const scenes = (window as unknown as { __e2eScenes: Scene3D[] }).__e2eScenes;
      for (const scene of scenes) {
        let trouve: Obj3D | null = null as Obj3D | null;
        scene.traverse((o) => {
          if (o.name === n) trouve = o;
        });
        const camera = scene.__r3f?.root?.getState?.().camera;
        const canvas = document.querySelector('canvas');
        if (!trouve || !camera || !canvas) continue;
        camera.updateMatrixWorld();
        // Un groupe posé à l'origine (les emplacements) : on vise son premier enfant, là où est l'objet.
        const racine: Obj3D = trouve;
        racine.updateWorldMatrix(true, true);
        const origine = racine.getWorldPosition(racine.position.clone());
        const premier = racine.children[0];
        const centre =
          premier && Math.hypot(origine.x, origine.z) < 0.001
            ? premier.getWorldPosition(premier.position.clone())
            : origine;
        const monde = centre.setY(h as number);
        const p = monde.project(camera);
        const r = canvas.getBoundingClientRect();
        return {
          x: r.left + ((p.x + 1) / 2) * r.width,
          y: r.top + ((1 - p.y) / 2) * r.height,
          devant: p.z < 1,
        };
      }
      return null;
    },
    [nom, hauteur] as const,
  );
}

/** Un vrai toucher du doigt sur l'objet nommé de la scène (pas le bouton caché). */
async function toucher3D(page: Page, nom: string, hauteur = 0.6, dx = 0) {
  let cible = await surEcran(page, nom, hauteur);
  // La caméra glisse un instant au départ, le villageois arrive en marchant : on attend qu'ils s'arrêtent.
  await expect
    .poll(
      async () => {
        const avant = cible;
        await page.clock.runFor(300);
        cible = await surEcran(page, nom, hauteur);
        return (
          !!avant && !!cible && Math.abs(avant.x - cible.x) < 1 && Math.abs(avant.y - cible.y) < 1
        );
      },
      { message: `« ${nom} » est dans la scène et ne bouge plus`, timeout: 15_000 },
    )
    .toBe(true);
  const vue = page.viewportSize()!;
  expect(cible!.devant, `${nom} est devant la caméra`).toBe(true);
  expect(cible!.x, `${nom} est dans l'écran (x)`).toBeGreaterThan(0);
  expect(cible!.x).toBeLessThan(vue.width);
  expect(cible!.y, `${nom} est dans l'écran (y)`).toBeGreaterThan(0);
  expect(cible!.y).toBeLessThan(vue.height);
  await page.touchscreen.tap(cible!.x + dx, cible!.y);
}

/* --------------------------------------------------------------------------- aides */

const garde = (page: Page) => page.getByRole('dialog', { name: 'Garde-manger' });
const bulle = (page: Page, nom: string) => page.getByRole('group', { name: nom });
const choix = (page: Page, nom: string, graine: string) =>
  bulle(page, nom).locator(`[data-choix="${graine}"]`);
const stockDe = async (page: Page, sorte: string) =>
  ((await lireSauvegarde(page)).stock?.[sorte] as number | undefined) ?? 0;
/** Le texte du bouton « n en stock » lu par un lecteur d'écran sur la carte du garde-manger. */
const caseDe = (page: Page, nom: string) =>
  garde(page)
    .locator('.gm-case')
    .filter({ has: page.locator('.gm-nom', { hasText: nom }) });
const donnerCarotte = (page: Page) => bouton(page, 'Donner : carotte');

/** Une ferme où Popcorn a faim (il accepte trois carottes), avec des pièces. */
const ferme = (pieces: number) =>
  fermeV5({ pieces, cochons: [{ ...POPCORN, satiete: 5 } as CochonInjecte, CHOCOLAT] });

/* --------------------------------------------------------------------------- parcours */

test.describe('Plantations payantes et garde-manger', () => {
  test('la ferme neuve : stock de départ, deux pots offerts et le garde-manger sont là', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme(0));
    await expect(bouton(page, 'Petit pot 1')).toBeAttached();
    await expect(bouton(page, 'Petit pot 2')).toBeAttached();
    await expect(bouton(page, 'Petit pot 3')).toHaveCount(0);
    await expect(bouton(page, 'Garde-manger')).toBeAttached();
    await expect.poll(() => stockDe(page, 'granules')).toBe(5);
    expect(await stockDe(page, 'carotte')).toBe(3);
    expect(erreurs).toEqual([]);
  });

  test('pot vide : choisir une graine la paie, mûrir, récolter donne +3 au garde-manger', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme(20));
    expect(await pieces(page)).toBe(20);

    await appuyer(bouton(page, 'Petit pot 1'));
    await expect(bulle(page, 'Petit pot 1')).toBeVisible();
    await expect(bulle(page, 'Petit pot 1')).toContainText('Quelle graine ?');
    // Le prix et ce que donne la récolte sont écrits sur chaque graine.
    await expect(choix(page, 'Petit pot 1', 'carotte')).toContainText('donne 3');
    await expect(choix(page, 'Petit pot 1', 'carotte')).toContainText('2');
    await expect(choix(page, 'Petit pot 1', 'salade')).toContainText('3');
    await expect(choix(page, 'Petit pot 1', 'pissenlit')).toContainText('5');
    await choix(page, 'Petit pot 1', 'carotte').click();

    // 2 pièces payées, rien d'autre ne bouge.
    await expect.poll(() => pieces(page)).toBe(18);
    await expect(bulle(page, 'Petit pot 1')).toHaveCount(0);
    expect((await lireSauvegarde(page)).pots.pot1).not.toBeNull();
    expect(await stockDe(page, 'carotte')).toBe(3);

    // Trop tôt : « Ça pousse encore », rien n'est récolté.
    await passerLeTemps(page, 10);
    await appuyer(bouton(page, 'Petit pot 1'));
    await expect(page.getByText(/Ça pousse encore/).first()).toBeVisible();
    expect(await stockDe(page, 'carotte')).toBe(3);

    // Mûre (30 min) : récolter donne 3 carottes de plus au garde-manger.
    await passerLeTemps(page, 25);
    await appuyer(bouton(page, 'Petit pot 1'));
    await expect.poll(() => stockDe(page, 'carotte')).toBe(6);
    await expect(page.getByText('Belle récolte : +3 au garde-manger !').first()).toBeVisible();
    expect((await lireSauvegarde(page)).pots.pot1).toBeNull();
    expect(await pieces(page)).toBe(18);

    // Le buffet le dit : 6 carottes, 11 places prises sur 40.
    await appuyer(bouton(page, 'Garde-manger'));
    await expect(garde(page)).toBeVisible();
    await expect(garde(page)).toContainText('11 / 40 places');
    await expect(caseDe(page, 'Carotte')).toContainText('6 en stock');
    await page.screenshot({ path: 'test-results/plantations-garde-manger.png' });
    expect(erreurs).toEqual([]);
  });

  test('graine trop chère : grisée, le toucher ne paie rien et dit combien il manque', async ({
    page,
  }) => {
    await ouvrir(page, ferme(2));
    await appuyer(bouton(page, 'Petit pot 2'));
    await expect(bulle(page, 'Petit pot 2')).toBeVisible();
    // 2 pièces : la carotte (2) passe, la salade (3) et le pissenlit (5) sont grisés.
    await expect(choix(page, 'Petit pot 2', 'carotte')).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(choix(page, 'Petit pot 2', 'salade')).toHaveAttribute('aria-disabled', 'true');
    await expect(choix(page, 'Petit pot 2', 'pissenlit')).toHaveAttribute('aria-disabled', 'true');
    await choix(page, 'Petit pot 2', 'pissenlit').click({ force: true });
    await expect(page.getByText(/Encore 3 pièces pour cette graine/).first()).toBeVisible();
    expect(await pieces(page)).toBe(2);
    expect((await lireSauvegarde(page)).pots.pot2).toBeNull();
  });

  test('donner une carotte : le compteur baisse ; à 0 le bouton est grisé, ne donne rien et donne le conseil', async ({
    page,
  }) => {
    await ouvrir(page, ferme(0));
    await appuyer(bouton(page, 'Popcorn'));
    const m = menu(page, 'Popcorn');
    await expect(m).toBeAttached();
    // Foin gratuit, granulés comptés, une carotte du stock de départ.
    await expect(m.getByRole('button', { name: 'Foin', exact: true })).not.toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await expect(m.getByRole('button', { name: 'Légumes' })).toHaveCount(0);
    await expect(bouton(page, 'Granulés')).toHaveAccessibleDescription('5 en stock');
    await expect(donnerCarotte(page)).toHaveAccessibleDescription('3 en stock');
    for (const reste of [2, 1, 0]) {
      const avant = Number(
        await page.getByRole('meter', { name: 'Satiété de Popcorn' }).getAttribute('aria-valuenow'),
      );
      await donnerCarotte(page).click();
      await expect(donnerCarotte(page)).toHaveAccessibleDescription(`${reste} en stock`);
      await expect
        .poll(async () =>
          Number(
            await page
              .getByRole('meter', { name: 'Satiété de Popcorn' })
              .getAttribute('aria-valuenow'),
          ),
        )
        .toBeGreaterThan(avant);
      expect(await stockDe(page, 'carotte')).toBe(reste);
    }
    // À 0 : grisé, mais touchable. Rien n'est donné, rien ne devient négatif, le conseil s'affiche.
    await expect(donnerCarotte(page)).toHaveAttribute('aria-disabled', 'true');
    const satiete = await page
      .getByRole('meter', { name: 'Satiété de Popcorn' })
      .getAttribute('aria-valuenow');
    await donnerCarotte(page).click({ force: true });
    await expect(page.getByText('Plus de carotte ! Plante-en dans un pot.').first()).toBeVisible();
    expect(await stockDe(page, 'carotte')).toBe(0);
    await expect(page.getByRole('meter', { name: 'Satiété de Popcorn' })).toHaveAttribute(
      'aria-valuenow',
      satiete!,
    );
    await page.screenshot({ path: 'test-results/plantations-stock-vide.png' });
  });

  test('granulés comptés : le stock baisse à chaque repas, à 0 le conseil renvoie au garde-manger', async ({
    page,
  }) => {
    await ouvrir(
      page,
      fermeV5({ pieces: 0, cochons: [{ ...POPCORN, satiete: 0 } as CochonInjecte, CHOCOLAT] }),
    );
    await appuyer(bouton(page, 'Popcorn'));
    await expect(bouton(page, 'Granulés')).toHaveAccessibleDescription('5 en stock');
    await bouton(page, 'Granulés').click();
    await expect(bouton(page, 'Granulés')).toHaveAccessibleDescription('4 en stock');
    expect(await stockDe(page, 'granules')).toBe(4);
    // Le foin reste gratuit et à volonté : aucun compteur.
    await expect(bouton(page, 'Foin')).not.toHaveAccessibleDescription(/en stock/);
  });

  test('carte du garde-manger : acheter un sac de granulés (10 pour 5 pièces)', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme(8));
    await appuyer(bouton(page, 'Garde-manger'));
    const carte = garde(page);
    await expect(carte).toBeVisible();
    await expect(carte).toContainText('8 / 40 places');
    await expect(caseDe(page, 'Granulés')).toContainText('5 en stock');
    await expect(caseDe(page, 'Pissenlit')).toContainText('0 en stock');
    const sac = carte.getByTestId('acheter-granules');
    await expect(sac).toBeEnabled();
    await sac.click();
    await expect(carte.getByRole('status')).toContainText('+10 granulés');
    await expect.poll(() => pieces(page)).toBe(3);
    expect(await stockDe(page, 'granules')).toBe(15);
    await expect(carte).toContainText('18 / 40 places');
    await expect(caseDe(page, 'Granulés')).toContainText('15 en stock');
    // Plus que 3 pièces : un second sac est grisé, avec la raison.
    await expect(sac).toBeDisabled();
    await expect(carte).toContainText(/Encore 2 pièces pour un sac/);
    await page.screenshot({ path: 'test-results/plantations-sac.png' });
    // Fermer rend la main au jeu.
    await carte.getByRole('button', { name: 'Fermer' }).click();
    await expect(carte).toHaveCount(0);
    expect(erreurs).toEqual([]);
  });

  test('garde-manger plein : la récolte est refusée gentiment et la plante reste prête', async ({
    page,
  }) => {
    const f = ferme(0) as ReturnType<typeof fermeV5> & { stock?: Record<string, number> };
    // Une sauvegarde d'avant : le panier est presque plein (38 / 40), un pot est mûr.
    await ouvrir(page, f);
    await page.evaluate((c) => {
      const s = JSON.parse(localStorage.getItem(c)!);
      s.stock = { granules: 20, carotte: 18 };
      s.pots = { ...s.pots, pot1: { legume: 'carotte', planteLe: 0 } };
      localStorage.setItem(c, JSON.stringify(s));
    }, CLE);
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await expect.poll(() => stockDe(page, 'carotte')).toBe(18);
    await appuyer(bouton(page, 'Petit pot 1'));
    await expect(page.getByText(/Ton garde-manger déborde/).first()).toBeVisible();
    expect(await stockDe(page, 'carotte')).toBe(18);
    expect((await lireSauvegarde(page)).pots.pot1).not.toBeNull();
  });
});

test.describe('Séance « enfant » : plantations', () => {
  test('appuis très rapides sur une graine : une seule graine payée, jamais de pièces en moins', async ({
    page,
  }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await ouvrir(page, ferme(20));
    await appuyer(bouton(page, 'Petit pot 1'));
    const carotte = choix(page, 'Petit pot 1', 'carotte');
    await expect(carotte).toBeVisible();
    await carotte.dblclick({ force: true }).catch(() => undefined);
    await expect.poll(() => pieces(page)).toBe(18);
    // Retoucher le pot planté : pas de nouvelle bulle, pas de second paiement.
    await appuyer(bouton(page, 'Petit pot 1'));
    await expect(bulle(page, 'Petit pot 1')).toHaveCount(0);
    expect(await pieces(page)).toBe(18);
    expect(erreurs).toEqual([]);
  });

  test('deux appuis très rapides sur « Granulés » du garde-manger : jamais plus que ce qu on paie', async ({
    page,
  }) => {
    await ouvrir(page, ferme(6));
    await appuyer(bouton(page, 'Garde-manger'));
    const sac = garde(page).getByTestId('acheter-granules');
    await sac.dblclick({ force: true });
    await expect.poll(() => pieces(page)).toBeGreaterThanOrEqual(0);
    const p = await pieces(page);
    const g = await stockDe(page, 'granules');
    // 6 pièces = un seul sac (5) : les granulés et les pièces restent cohérents.
    expect(p + (g - 5) / 2).toBe(6);
    expect(p).toBeGreaterThanOrEqual(0);
  });

  test('les carottes données dans le désordre, Échap, retour plus tard : le stock reste juste', async ({
    page,
  }) => {
    await ouvrir(page, ferme(0));
    await appuyer(bouton(page, 'Popcorn'));
    await donnerCarotte(page).click();
    await page.keyboard.press('Escape');
    await appuyer(bouton(page, 'Chocolat'));
    await expect(donnerCarotte(page)).toHaveAccessibleDescription('2 en stock');
    await donnerCarotte(page).dblclick({ force: true });
    await expect.poll(() => stockDe(page, 'carotte')).toBeLessThanOrEqual(1);
    expect(await stockDe(page, 'carotte')).toBeGreaterThanOrEqual(0);
    // Quitter en plein milieu, revenir bien plus tard : le stock et les pots sont gardés.
    const avant = await lireSauvegarde(page);
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    await passerLeTemps(page, 180);
    const apres = await lireSauvegarde(page);
    expect(apres.stock.carotte).toBe(avant.stock.carotte);
    expect(apres.stock.granules).toBe(avant.stock.granules);
    expect(Object.keys(apres.pots)).toEqual(Object.keys(avant.pots));
  });

  test('un pot planté avant de partir : la plante est mûre au retour, le stock est intact', async ({
    page,
  }) => {
    await ouvrir(page, ferme(10));
    await appuyer(bouton(page, 'Petit pot 1'));
    await choix(page, 'Petit pot 1', 'salade').click();
    await expect.poll(() => pieces(page)).toBe(7);
    await page.reload();
    await expect(bouton(page, 'Popcorn')).toBeAttached();
    expect(await pieces(page)).toBe(7);
    await passerLeTemps(page, 70);
    await appuyer(bouton(page, 'Petit pot 1'));
    await expect.poll(() => stockDe(page, 'salade')).toBe(3);
  });
});

test.describe('Vrai toucher du doigt', () => {
  test('le garde-manger se touche sur la scène 3D et ouvre sa carte', async ({ page }) => {
    await ouvrir(page, ferme(0));
    // Au départ les cochons d'Inde se promènent devant le buffet et le cachent en partie : on
    // touche autour de lui jusqu'à trouver un endroit libre (un cochon touché ouvre son menu).
    const essais = [
      [30, 0],
      [0, -25],
      [-30, -20],
      [45, 15],
      [0, 20],
      [-45, 0],
      [15, 0],
      [0, -12],
      [-15, -10],
      [10, 10],
      [-10, 8],
    ];
    let ouvert = false;
    for (let tour = 0; tour < 3 && !ouvert; tour++) {
      for (const [dx, dy] of essais) {
        const c = await surEcran(page, 'gardeManger-0', 0.5);
        expect(c?.devant).toBe(true);
        await page.touchscreen.tap(c!.x + dx!, c!.y + dy!);
        await page.clock.runFor(400);
        if ((await garde(page).count()) > 0) {
          ouvert = true;
          break;
        }
        await page.keyboard.press('Escape');
      }
      await page.clock.runFor(2000);
    }
    expect(ouvert, 'un toucher sur le buffet ouvre sa carte').toBe(true);
    await expect(garde(page)).toContainText('8 / 40 places');
  });
});
