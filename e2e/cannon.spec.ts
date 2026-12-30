import { creerFerme } from '../packages/game-core/src/index';
import { appeler, mondeDeTest } from '../apps/api/src/faux';
import {
  Hasard,
  AMELIORATIONS_VIDES,
  VERSION_DUEL,
  jouerTir,
  rejouerDuel,
  viser,
  type DepartDuel,
  type TirDuel,
} from '../apps/cannon/src/regles';
import { DuelRangeCannonSchema } from '../packages/protocol/src/index';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { rangerAutocollants } from './autocollants';

/** Popcorn Cannon : un jeu à part, servi sous /cannon/ par le même site que la ferme. */
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** Ce que le jeu laisse lire en mode essai (`?niveau=`). */
type Fenetre = Window & {
  popcornCannon: {
    robot: boolean;
    passer(dt: number): void;
    partie: {
      phase: string;
      tirs: [number, number];
      gagnant: number | null;
      boucliers: [number, number];
      renforts: [unknown[], unknown[]];
    };
  };
};
const phase = (page: Page) =>
  page.evaluate(() => {
    const { phase, tirs } = (window as unknown as Fenetre).popcornCannon.partie;
    return { phase, tirs: tirs[0] };
  });

test('Popcorn Cannon : la carte, la base, viser et tirer, la pause @fumee', async ({ page }) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/');
  await expect(page).toHaveTitle('Popcorn Cannon');
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await expect(bouton(page, 'Niveau 2')).toBeDisabled();
  await page.screenshot({ path: 'test-results/cannon-carte.png' });
  await bouton(page, 'Ma base').click();
  await expect(page.locator('.achat')).toHaveCount(6);
  await page.screenshot({ path: 'test-results/cannon-base.png' });

  await page.goto('/cannon/?niveau=1');
  await bouton(page, 'OK').click();
  // Le doigt tire en arrière, puis lâche.
  await page.mouse.move(400, 120);
  await page.mouse.down();
  await page.mouse.move(330, 180, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await phase(page)).tirs).toBe(1);
  await page.screenshot({ path: 'test-results/cannon-tir.png' });
  await bouton(page, 'Pause').click();
  await expect(page.getByRole('heading', { name: 'Niveau 1' })).toBeVisible();
  await bouton(page, 'Reprendre').click();
  await expect(page.locator('#fenetre')).toBeHidden();
  expect(erreurs).toEqual([]);
});

test('Popcorn Cannon : un combat va jusqu’à la cloche', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/?niveau=2&robot');
  await expect(bouton(page, 'Pause')).toBeVisible();
  // Le temps passe plus vite : on avance le combat à la main.
  await page.waitForFunction(() => 'popcornCannon' in window);
  await page.evaluate(() => {
    const scene = (window as unknown as Fenetre).popcornCannon;
    for (let i = 0; i < 9000 && scene.partie.phase !== 'fini'; i++) scene.passer(1 / 30);
  });
  await expect(page.locator('.gain')).toBeVisible({ timeout: 20_000 });
});

test('Popcorn Cannon : la boutique, rayon par rayon', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/?tout');
  await bouton(page, 'Ma base').click();
  const pieces = page.locator('#base .bourse');
  await expect(pieces).toHaveText('20000');
  // Le premier toucher explique, le deuxième achète.
  await bouton(page, 'Bouclier').click();
  await expect(page.locator('#pouvoir')).toContainText('Il arrête le premier tir des renards');
  await expect(pieces).toHaveText('20000');
  await bouton(page, 'Bouclier').click();
  await expect(pieces).toHaveText('19700');
  await bouton(page, 'Canons').first().click();
  await bouton(page, 'Canons').last().click();
  await bouton(page, 'Canons').last().click();
  await expect(pieces).toHaveText('19300');
  await bouton(page, 'Obus').click();
  await expect(page.locator('.achat')).toHaveCount(7);
  await expect(page.locator('.achat .rang')).toHaveText(Array(7).fill('Niveau 1'));
  await bouton(page, 'Équipe').click();
  await page.getByRole('button', { name: /^Mimou/ }).click();
  await expect(page.locator('.copain.choisi')).toHaveCount(2);
  await bouton(page, 'Style').click();
  await bouton(page, 'Toit numéro 2').click();
  await expect(pieces).toHaveText('19300');
  await bouton(page, 'Drapeau numéro 4').click();
  await bouton(page, 'Drapeau numéro 4').click();
  await expect(pieces).toHaveText('19000');
  await page.screenshot({ path: 'test-results/cannon-style.png' });
  // Le combat montre les deux canons et le bouclier.
  await page.locator('#base').getByRole('button', { name: 'Jouer' }).click();
  const partie = await page.evaluate(() => {
    const { boucliers, renforts } = (window as unknown as Fenetre).popcornCannon.partie;
    return { boucliers, canons: renforts[0].length + 1 };
  });
  expect(partie).toEqual({ boucliers: [1, 1], canons: 2 });
});

test('Popcorn Cannon : tout vient du compte, le cadeau, et le classement des copains', async ({
  page,
}) => {
  await page.setViewportSize({ width: 780, height: 360 });
  const joueurId = '11111111-1111-4111-8111-111111111111';
  await page.addInitScript((id) => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 0 };
    const joueur = { id, pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
    localStorage.setItem('foliii.cadeau-jour.v1', JSON.stringify({ joueurId: id, numero: 1 }));
  }, joueurId);
  const ligne = (pseudo: string, semaine: number, moi = false) => ({
    ...{ pseudo, moi, semaine },
    toujours: semaine * 3,
  });
  const lignes = [
    ligne('Zoe', 7, true),
    ligne('Tom', 9),
    ligne('Lina', 12),
    ligne('Max', 4),
    ligne('Samuel-le-Grand', 2),
  ];
  const progression = {
    ...{ version: 1, etoiles: [3, 2, 3], gagnees: 200, equipe: ['mimou'] },
    ameliorations: { murs: 1, taille: 0, canon: 0, munitions: 0 },
  };
  await page.route('**/api/cannon/**', (route) =>
    route.fulfill({
      json: route.request().url().endsWith('classement')
        ? { lignes }
        : { progression: route.request().postDataJSON()?.progression ?? progression },
    }),
  );
  await page.goto('/cannon/');
  // Les nouveautés d'abord, le cadeau derrière.
  await bouton(page, 'Fermer').click();
  // 200 pièces gagnées, un mur à 60 déjà acheté, 20 offertes.
  await expect(page.getByRole('heading', { name: 'Cadeau du jour' })).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-cadeau.png' });
  await bouton(page, 'OK').click();
  await expect(page.locator('#carte .bourse')).toHaveText('160');
  await expect(bouton(page, 'Niveau 4')).toBeInViewport();
  await page.reload();
  await rangerAutocollants(page, 'cannon-1');
  await expect(page.locator('#carte .bourse')).toHaveText('160');
  await expect(page.locator('#fenetre')).toBeHidden();

  await bouton(page, 'Classement').click();
  await expect(page.getByText('Encore 3 étoiles pour doubler Tom.')).toBeVisible();
  await expect(page.locator('#podium .pseudo')).toHaveText(['Lina', 'Tom', 'Zoe']);
  await page.screenshot({ path: 'test-results/cannon-classement.png' });
  await bouton(page, 'Toujours').click();
  await expect(page.locator('#podium .total')).toHaveText(['36', '27', '21']);
  await bouton(page, 'Fermer').click();
});

test('Popcorn Cannon : téléphone debout, « Changer de jeu » seulement après avoir vu le jeu', async ({
  page,
}) => {
  const debout = { width: 360, height: 780 };
  const couche = { width: 780, height: 360 };
  const sortie = page.locator('#tourner a');
  await page.setViewportSize(debout);
  await page.goto('/cannon/?niveau=1');
  await page.waitForFunction(() => 'popcornCannon' in window);
  await expect(page.locator('#tourner p')).toBeVisible();
  await expect(sortie).toBeHidden();
  await page.screenshot({ path: 'test-results/cannon-tourner-debut.png' });
  await page.setViewportSize(couche);
  await expect(bouton(page, 'OK')).toBeVisible();
  // Le jeu apprend qu'il est couché à l'image suivante : on l'attend avant de tourner encore.
  await expect(sortie).not.toHaveAttribute('hidden');
  await page.setViewportSize(debout);
  await expect(sortie).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-tourner-apres.png' });
  await sortie.click();
  await expect(page).toHaveURL(/\/$/);
});

/** Deux amis et le vrai serveur, en mémoire : chacun sa page, chacun son compte. */
async function deuxAmis(browser: Browser) {
  const m = mondeDeTest();
  const entrer = async (pseudo: string, invitation: string) => {
    await m.depot.ajouterInvitation(invitation);
    const corps = { pseudo, codeSecret: 'secret1', invitation, ferme: creerFerme(m.horloge()) };
    const r = await appeler(m.app, 'POST', '/api/compte/creer', { corps });
    const compte = r.corps as { session: unknown; joueur: { id: string } };
    const contexte = await browser.newContext({
      viewport: { width: 780, height: 360 },
      hasTouch: true,
      locale: 'fr-FR',
    });
    await contexte.addInitScript(
      (c) => localStorage.setItem('foliii.compte.v1', c),
      JSON.stringify(compte),
    );
    const page = await contexte.newPage();
    await page.route('**/api/**', async (route) => {
      const q = route.request();
      const reponse = await m.app.request(new URL(q.url()).pathname, {
        ...{ method: q.method(), headers: q.headers(), body: q.postData() },
      });
      await route.fulfill({ status: reponse.status, json: await reponse.json() });
    });
    return { page, id: compte.joueur.id };
  };
  const zoe = await entrer('Zoe', 'AAAA-BBBB-CCCC');
  const tom = await entrer('Tom', 'DDDD-EEEE-FFFF');
  const [a, b] = [zoe.id, tom.id].sort() as [string, string];
  m.depot.amities.set(`${a}|${b}`, { a, b, demandeur: a, etat: 'amis' });
  return { ...m, zoe, tom };
}
const annonce = (page: Page) => page.locator('#annonce.visible');
/** Dans son coin, la pastille dit qui joue ; le cadre et la lumière aussi. */
const aLui = (page: Page) => page.locator('[data-joue="lui"] #qui');
const aMoi = (page: Page) => page.locator('[data-joue="moi"] #qui');
/** Tire en arrière d'autant de pixels, puis lâche. */
async function tirer(page: Page, dx: number, dy: number): Promise<void> {
  await page.mouse.move(300, 120);
  await page.mouse.down();
  await page.mouse.move(300 - dx, 120 + dy, { steps: 4 });
  await page.mouse.up();
}

test('Popcorn Cannon : un duel entre deux amis, en direct puis plus tard', async ({ browser }) => {
  test.slow();
  const { zoe, tom, avancer } = await deuxAmis(browser);
  await zoe.page.goto('/cannon/');
  await bouton(zoe.page, 'Duels').click();
  await expect(zoe.page.locator('#amis li')).toHaveText([/TomPas là.*0 : 0.*Défier/]);
  await bouton(zoe.page, 'Défier').click();
  await expect(aMoi(zoe.page)).toHaveText('À toi !');
  await tirer(zoe.page, 80, 60);
  await expect(aLui(zoe.page)).toHaveText('Tom jouera plus tard', { timeout: 20_000 });
  // Elle ne l'attend pas devant l'écran.
  await zoe.page.goto('/');
  avancer(15_000);

  // Tom arrive par sa notification : la pastille, le tir de Zoe, puis le sien.
  await tom.page.goto('/cannon/');
  await expect(tom.page.locator('#a-toi')).toHaveText('1');
  await tom.page.goto('/cannon/#duels');
  await expect(tom.page.locator('#amis li')).toHaveText([/Zoe.*Te défie. À toi !.*Jouer/]);
  await tom.page.screenshot({ path: 'test-results/cannon-duels.png' });
  await bouton(tom.page, 'Jouer').click();
  await expect(tom.page.getByText('Pendant ton absence…')).toBeVisible();
  await tom.page.screenshot({ path: 'test-results/cannon-duel-absence.png' });
  // Il regarde d'abord le tir de Zoe : la lumière est sur elle, et les obus attendent.
  await expect(aLui(tom.page)).toHaveText('Zoe vise…');
  await expect(tom.page.locator('#obus')).toBeHidden();
  await expect(aMoi(tom.page)).toHaveText('À toi !', { timeout: 20_000 });
  await expect(tom.page.locator('#jeu')).toHaveAttribute('data-joue', 'moi');
  await expect(aLui(tom.page)).toBeHidden();
  await expect(tom.page.locator('#obus')).toBeVisible();
  await expect(tom.page.locator('#chrono')).toBeHidden();
  // Chacun se voit à gauche : le même geste tire vers l'autre.
  await tirer(tom.page, 80, 60);
  // Après le premier tir du duel, chacun en fait deux de suite.
  // Le geste ne compte pas tant que l'obus vole : on le refait jusqu'à ce qu'il parte.
  await expect(async () => {
    await tirer(tom.page, 80, 60);
    await expect(aLui(tom.page)).toHaveText('Zoe jouera plus tard', { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await bouton(tom.page, 'Pause').click();
  await expect(tom.page.getByRole('heading', { name: 'Contre Zoe' })).toBeVisible();
  await tom.page.screenshot({ path: 'test-results/cannon-duel-pause.png' });
  await bouton(tom.page, 'Duels').click();
  await expect(tom.page.locator('#amis li')).toHaveText([/Zoe.*C’est à son tour.*Attends/]);
});

test('Popcorn Cannon : un duel en direct, de l’invitation au départ', async ({ browser }) => {
  test.slow();
  const { zoe, tom, avancer, depot } = await deuxAmis(browser);
  await tom.page.goto('/cannon/');
  await expect(bouton(tom.page, 'Niveau 1')).toBeVisible();
  await zoe.page.goto('/cannon/#duels');
  await expect(zoe.page.locator('#amis li')).toHaveText([/TomDans le jeu.*En direct/]);
  await expect(zoe.page.getByRole('img', { name: 'Là maintenant' })).toBeVisible();
  await zoe.page.screenshot({ path: 'test-results/cannon-direct-liste.png' });

  await bouton(zoe.page, 'En direct').click();
  await expect(zoe.page.locator('#salle-lui')).toHaveText('TomEn route…');
  await zoe.page.screenshot({ path: 'test-results/cannon-direct-salle.png' });
  await expect(tom.page.getByRole('heading', { name: 'Zoe te défie !' })).toBeVisible();
  await tom.page.screenshot({
    path: 'test-results/cannon-direct-invite.png',
    animations: 'disabled',
  });
  await bouton(tom.page, 'Rejoindre').click();
  await expect(zoe.page.locator('#salle-lui')).toHaveText('TomC’est prêt');
  await zoe.page.screenshot({ path: 'test-results/cannon-direct-pret.png' });

  // Tom voit Zoe viser, sans qu'elle ait tiré.
  await expect(zoe.page.locator('#chrono')).toBeVisible({ timeout: 15_000 });
  await expect(tom.page.locator('#chrono.lui')).toBeVisible({ timeout: 15_000 });
  await zoe.page.mouse.move(300, 120);
  await zoe.page.mouse.down();
  await zoe.page.mouse.move(230, 190, { steps: 4 });
  await zoe.page.waitForTimeout(1800);
  await zoe.page.screenshot({ path: 'test-results/cannon-direct-vise.png' });
  await tom.page.screenshot({ path: 'test-results/cannon-direct-regarde.png' });
  await zoe.page.mouse.up();
  // Le tir vole chez les deux, puis c'est à Tom.
  await expect(tom.page.locator('#chrono:not(.lui)')).toBeVisible({ timeout: 15_000 });
  await expect(zoe.page.locator('#chrono.lui')).toBeVisible({ timeout: 15_000 });
  // Il ne touche à rien : au bout du temps, son canon tire tout seul.
  const tirs = () => {
    const [d] = [...depot.duelsCannon.values()];
    return DuelRangeCannonSchema.parse(d!.donnees).tirs.length;
  };
  await expect.poll(tirs, { timeout: 30_000 }).toBeGreaterThan(1);
  await expect(zoe.page.locator('#chrono')).toBeVisible({ timeout: 20_000 });
  // Tom s'en va : plus de chrono, le duel continue plus tard.
  await tom.page.goto('/');
  avancer(8000);
  await expect(annonce(zoe.page)).toHaveText('Tom a dû partir', { timeout: 15_000 });
  await expect(zoe.page.locator('#chrono')).toBeHidden();
  await zoe.page.screenshot({ path: 'test-results/cannon-direct-parti.png' });
});

test('Popcorn Cannon : en duel, exactement le même château', async ({ browser }) => {
  test.slow();
  const { zoe, tom, depot } = await deuxAmis(browser);
  // Zoe a presque tout acheté ; Tom débute. Les deux ont le grand château de Zoe.
  depot.jeux.set(`cannon|${zoe.id}`, {
    ...{ revision: 1, gagnes: 30, points: 90, semaine: 0, lundi: null },
    progression: {
      ...{ version: 1, etoiles: Array<number>(30).fill(3), gagnees: 90_000, cadeau: 0 },
      equipe: ['popcorn', 'mimou'],
      ameliorations: {
        ...{ murs: 7, taille: 7, canon: 5, munitions: 3, bouclier: 2, cave: 2 },
        ...{ canons: 2, ventilateur: 1, boulet: 4 },
      },
      style: { drapeau: 1, toit: 2, murs: 0, canon: 1 },
    },
  });
  await zoe.page.addInitScript(() => {
    const compte = { tenus: 0 };
    Object.assign(window, { eveil: compte });
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: () => {
          compte.tenus++;
          const release = () => Promise.resolve(void compte.tenus--);
          return Promise.resolve({ released: false, release });
        },
      },
    });
  });
  await tom.page.goto('/cannon/');
  await expect(bouton(tom.page, 'Niveau 1')).toBeVisible();
  await zoe.page.goto('/cannon/#duels');
  await bouton(zoe.page, 'En direct').click();
  await bouton(tom.page, 'Rejoindre').click();
  await expect(aMoi(zoe.page)).toHaveText('À toi !', { timeout: 15_000 });
  await expect(aLui(tom.page)).toHaveText('Zoe vise…', { timeout: 15_000 });
  await expect(zoe.page.locator('#tour')).toContainText('Ton château pour vous deux');
  await zoe.page.screenshot({ path: 'test-results/cannon-chateaux-zoe.png' });
  await tom.page.screenshot({ path: 'test-results/cannon-chateaux-tom.png' });
  await tirer(zoe.page, 80, 60);
  await expect(aLui(zoe.page)).toHaveText('Tom vise…', { timeout: 20_000 });
  await expect(aMoi(tom.page)).toHaveText('À toi !', { timeout: 20_000 });
  await tom.page.screenshot({ path: 'test-results/cannon-chateaux-atom.png' });
  await zoe.page.screenshot({ path: 'test-results/cannon-chateaux-attend.png' });
  // Elle attend sans toucher l'écran : il reste allumé.
  expect(
    await zoe.page.evaluate(() => (window as unknown as { eveil: { tenus: number } }).eveil.tenus),
  ).toBe(1);
});

test('Popcorn Cannon : « plus tard », et l’ami commence sans attendre', async ({ browser }) => {
  const { zoe, tom } = await deuxAmis(browser);
  await tom.page.goto('/cannon/#duels');
  await expect(tom.page.locator('#amis li')).toHaveCount(1);
  await zoe.page.goto('/cannon/#duels');
  await bouton(zoe.page, 'En direct').click();
  await bouton(tom.page, 'Plus tard').click();
  await expect(zoe.page.locator('#salle-lui')).toHaveText('TomPlus tard');
  // Elle attend encore : on ne lui redemande pas.
  await tom.page.waitForTimeout(5000);
  await expect(tom.page.locator('#fenetre')).toBeHidden();
  await bouton(zoe.page, 'Commencer sans attendre').click();
  await expect(aMoi(zoe.page)).toHaveText('À toi !');
  await expect(zoe.page.locator('#chrono')).toBeHidden();
});

/** Deux débutants. */
const de = (graine: number): DepartDuel => ({
  graine,
  chateau: AMELIORATIONS_VIDES,
  equipe: ['popcorn', 'chocolat'],
});
/** Un duel à un tir de la fin, et les touches qui font sonner la cloche. Le second gagne. */
function duelPresqueFini() {
  const pres = [0, -1, 1, -2, 2];
  for (let graine = 1; ; graine++) {
    const h = new Hasard(graine);
    const p = rejouerDuel(de(graine), [])!;
    const tirs: TirDuel[] = [];
    while (p.phase !== 'fini' && tirs.length < 60) {
      const tour = p.tour;
      const v = viser(p, tour, tour ? 0.3 : 2, h);
      jouerTir(p, v);
      if (p.gagnant === 1 && tour === 1)
        for (const i of pres)
          for (const j of pres) {
            const haut = Math.round((v.angle - 0.8) / 0.02) + i;
            const fort = Math.round((v.force - 0.7) / 0.02) + j;
            const rond = (x: number) => Math.round(x * 1e4) / 1e4;
            const [angle, force] = [rond(0.8 + haut * 0.02), rond(0.7 + fort * 0.02)];
            const q = rejouerDuel(de(graine), tirs)!;
            if (force <= 1 && jouerTir(q, { sorte: v.sorte, angle, force }) && q.gagnant === 1)
              return { ...de(graine), tirs, sorte: v.sorte, haut, fort };
          }
      tirs.push(v);
    }
  }
}
/** Zoe et Tom finissent un duel en direct : le score est à l'écran des deux. */
async function finEnDirect(browser: Browser) {
  const { zoe, tom, depot, horloge } = await deuxAmis(browser);
  const { sorte, haut, fort, ...depart } = duelPresqueFini();
  const [a, b] = [zoe.id, tom.id].sort() as [string, string];
  await depot.ecrireDuelCannon({
    ...{ a, b, victoiresA: 0, victoiresB: 0, numero: 1, version: VERSION_DUEL },
    donnees: { ...depart, premier: tom.id },
    ...{ tour: zoe.id, aVoir: null, dernier: 'rate', changeLe: horloge() },
    ...{ presentA: 0, presentB: 0, revision: 0 },
  });
  await tom.page.goto('/cannon/');
  await expect(bouton(tom.page, 'Niveau 1')).toBeVisible();
  await zoe.page.goto('/cannon/#duels');
  await bouton(zoe.page, 'En direct').click();
  await bouton(tom.page, 'Rejoindre').click();
  await expect(zoe.page.locator('#chrono:not(.lui)')).toBeVisible({ timeout: 25_000 });
  await expect(tom.page.locator('#chrono.lui')).toBeVisible({ timeout: 25_000 });

  await zoe.page.locator(`[data-obus="${sorte}"]`).click();
  for (let i = 0; i < Math.abs(haut); i++)
    await zoe.page.keyboard.press(haut > 0 ? 'ArrowUp' : 'ArrowDown');
  for (let i = 0; i < Math.abs(fort); i++)
    await zoe.page.keyboard.press(fort > 0 ? 'ArrowRight' : 'ArrowLeft');
  await zoe.page.keyboard.press('Enter');
  await expect(zoe.page.getByRole('heading', { name: 'Tu as battu Tom !' })).toBeVisible({
    timeout: 25_000,
  });
  await expect(tom.page.getByRole('heading', { name: 'Zoe a gagné, cette fois.' })).toBeVisible({
    timeout: 25_000,
  });

  return { zoe, tom };
}
test('Popcorn Cannon : la cloche sonne en direct, et la revanche aussi', async ({ browser }) => {
  test.slow();
  const { zoe, tom } = await finEnDirect(browser);
  // La revanche se demande et s'accepte devant le score, même avec un réseau lent.
  await tom.page.route('**/vu', async (route) => {
    await new Promise((fait) => setTimeout(fait, 3000));
    await route.fallback();
  });
  await bouton(zoe.page, 'Revanche').click();
  await expect(zoe.page.locator('#salle-lui p')).toHaveText('En route…');
  await bouton(tom.page, 'Rejoindre').click();
  await expect(zoe.page.locator('#chrono:not(.lui)')).toBeVisible({ timeout: 25_000 });
  await expect(tom.page.locator('#chrono.lui')).toBeVisible({ timeout: 25_000 });
  await tom.page.waitForTimeout(2000);
  await expect(tom.page.locator('#chrono.lui')).toBeVisible();
  await expect(tom.page.locator('#fenetre')).toBeHidden();
});

test('Popcorn Cannon : la revanche rejoint l’ami qui a déjà commencé', async ({ browser }) => {
  test.slow();
  const { zoe, tom } = await finEnDirect(browser);
  // Tom n'a pas encore reçu l'invitation que Zoe joue déjà le duel suivant.
  let ouvrir = (): void => {};
  const attente = new Promise<void>((fait) => (ouvrir = fait));
  await tom.page.route('**/pouls', async (route) => {
    await attente;
    await route.fallback();
  });
  await bouton(zoe.page, 'Revanche').click();
  await bouton(zoe.page, 'Commencer sans attendre').click();
  await expect(zoe.page.locator('#salle')).toBeHidden();
  await bouton(tom.page, 'Revanche').click();
  await expect(tom.page.locator('#salle-lui')).toBeVisible();
  ouvrir();
  await expect(tom.page.locator('#chrono')).toBeVisible({ timeout: 25_000 });
  await expect(zoe.page.locator('#chrono')).toBeVisible({ timeout: 25_000 });
});

/** Un duel joué par deux robots, dont le dernier tir fait sonner la cloche du camp 0. */
function duelPerdu() {
  for (let graine = 1; ; graine++) {
    const h = new Hasard(graine);
    const p = rejouerDuel(de(graine), [])!;
    const tirs: TirDuel[] = [];
    while (p.phase !== 'fini' && tirs.length < 60) {
      const tour = p.tour;
      tirs.push(viser(p, tour, tour ? 0.3 : 2, h));
      jouerTir(p, tirs.at(-1)!);
      if (p.gagnant === 1 && tour === 1) return { ...de(graine), tirs, camp: 0 };
    }
  }
}
test('Popcorn Cannon : du nouveau, la liste des duels, et la cloche qui sonne', async ({
  page,
}) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.addInitScript(() => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 0 };
    const joueur = { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
  });
  const ligne = (n: number, pseudo: string, etat: string, moi: number, lui: number) => ({
    id: `${n}2222222-2222-4222-8222-222222222222`,
    ...{ pseudo, etat, moi, lui, dernier: 'touche' },
  });
  const duels = [
    ligne(1, 'Capucine', 'libre', 0, 0),
    ligne(2, 'Lulu', 'libre', 3, 3),
    ligne(3, 'Mila', 'lui', 0, 1),
    ligne(4, 'Samuel-le-Grand', 'moi', 2, 1),
    ligne(5, 'Tom', 'fini', 1, 3),
  ];
  const duel = duelPerdu();
  const demandes: string[] = [];
  const progression = {
    ...{ version: 1, etoiles: [3, 2, 3], gagnees: 200, equipe: ['mimou'], cadeau: 9999 },
    ameliorations: { murs: 0, taille: 0, canon: 0, munitions: 0 },
  };
  await page.route('**/api/cannon/**', (route) => {
    const chemin = new URL(route.request().url()).pathname.replace('/api/cannon/', '');
    if (!chemin.startsWith('duels')) return route.fulfill({ json: { progression } });
    if (chemin === 'duels') return route.fulfill({ json: { duels } });
    demandes.push(`${route.request().method()} ${chemin.split('/')[2] ?? ''}`.trim());
    const etat = { version: VERSION_DUEL, numero: 5, duel, fin: duel };
    const revanche = { etat: 'moi', numero: 6, duel: { ...duel, tirs: [] }, fin: null };
    const defi = route.request().method() === 'POST' && !chemin.endsWith('vu');
    return route.fulfill({ json: { ...duels[4], ...etat, ...(defi && revanche) } });
  });
  await page.goto('/cannon/');
  await expect(page.getByRole('heading', { name: 'Du nouveau !' })).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-nouveautes.png', animations: 'disabled' });
  await bouton(page, 'Fermer').click();
  await expect(page.locator('#a-toi')).toHaveText('2');
  await page.screenshot({ path: 'test-results/cannon-carte-duels.png' });
  await page.reload();
  await rangerAutocollants(page, 'cannon-1');
  await expect(page.locator('#a-toi')).toBeVisible();
  await expect(page.locator('#fenetre')).toBeHidden();

  await bouton(page, 'Duels').click();
  const pseudos = ['Samuel-le-Grand', 'Tom', 'Mila', 'Capucine', 'Lulu'];
  await expect(page.locator('#amis .pseudo')).toHaveText(pseudos);
  await page.screenshot({ path: 'test-results/cannon-duels-liste.png' });
  await bouton(page, 'Voir').click();
  await expect(annonce(page)).toHaveText('Pendant ton absence…');
  await expect(page.getByRole('heading', { name: 'Tom a gagné, cette fois.' })).toBeVisible({
    timeout: 25_000,
  });
  await expect(page.locator('.score-duel')).toHaveText('1 : 3');
  await page.screenshot({ path: 'test-results/cannon-duel-fin.png', animations: 'disabled' });
  await bouton(page, 'Revanche').click();
  await expect(aMoi(page)).toHaveText('À toi !');
  expect(demandes).toEqual(['GET', 'POST vu', 'POST vu', 'POST']);
});

test('Popcorn Cannon : la tour géante garde ses trous', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.addInitScript(() => {
    const session = { accessToken: 'a', refreshToken: 'r', expireLe: 0 };
    const joueur = { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false };
    localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur }));
  });
  const progression = {
    ...{ version: 1, etoiles: Array(12).fill(3), gagnees: 900, equipe: ['mimou'], cadeau: 9999 },
    ameliorations: { murs: 0, taille: 0, canon: 0, munitions: 0 },
  };
  await page.route('**/api/cannon/**', (route) =>
    route.fulfill({
      json: route.request().url().includes('duels') ? { duels: [] } : { progression },
    }),
  );
  const cle = 'popcorn-cannon.tour';
  const gardee = () =>
    page.evaluate((c) => {
      const tours = JSON.parse(localStorage.getItem(c) ?? '{}') as Record<string, number[]>;
      return tours['10'] ?? [];
    }, cle);
  const passer = async () => {
    const suite = page.locator('#fenetre').getByRole('button', { name: /^(OK|Suivant)$/ });
    while (await page.locator('#fenetre').isVisible()) await suite.first().click();
  };
  // « Essayer » mène au dernier château de travers, et offre une pluie de carottes.
  await page.goto('/cannon/');
  await bouton(page, 'Essayer').click();
  await expect(page.getByRole('heading', { name: 'Accrochés à la falaise' })).toBeVisible();
  await page.goto('/cannon/');
  await rangerAutocollants(page, 'cannon-1', 'cannon-2', 'cannon-5');
  await bouton(page, 'Niveau 10').click();
  await expect(page.getByRole('heading', { name: 'La tour géante' })).toBeVisible();
  await page.screenshot({ path: 'test-results/cannon-tour.png', animations: 'disabled' });
  await passer();
  const neuve = await gardee();
  expect(neuve.length).toBeGreaterThan(50);
  // Le bouton de la pluie bat sans arrêt : on passe par le clavier.
  await page.locator('#toile').press('8');
  const reste = async () => (await gardee()).reduce((a, b) => a + b, 0);
  await expect.poll(reste, { timeout: 20_000 }).toBeLessThan(neuve.reduce((a, b) => a + b, 0));

  // On quitte, on revient : les trous sont toujours là.
  await page.reload();
  const abimee = await gardee();
  await bouton(page, 'Niveau 10').click();
  await passer();
  await expect(aMoi(page)).toHaveText('À toi !');
  expect(await gardee()).toEqual(abimee);
  await page.screenshot({ path: 'test-results/cannon-tour-trouee.png' });
});

test('Popcorn Cannon : pousser son château sur roues, puis tirer', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/?niveau=4');
  await expect(page.getByRole('heading', { name: 'Des châteaux sur roues' })).toBeVisible();
  const fenetre = page.locator('#fenetre');
  while (await fenetre.isVisible()) await fenetre.getByRole('button', { name: 'OK' }).click();
  const chariot = () =>
    page.evaluate(() => {
      const { popcornCannon: s } = window as unknown as {
        popcornCannon: {
          partie: { roule: [number, number]; tirs: [number, number]; canons: { x: number }[] };
          lieuEcran(x: number, y: number): { x: number; y: number };
        };
      };
      const { roule, tirs, canons } = s.partie;
      return { roule: roule[0], tirs: tirs[0], ...s.lieuEcran(canons[0]!.x, 202) };
    });
  const { x, y } = await chariot();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y, { steps: 4 });
  await expect.poll(async () => (await chariot()).roule).toBe(30);
  await page.mouse.up();
  // Le geste a poussé le chariot : aucun tir n'est parti.
  expect((await chariot()).tirs).toBe(0);
  await page.screenshot({ path: 'test-results/cannon-roues.png' });
  await page.locator('#toile').press('ArrowRight');
  await page.locator('#toile').press('Enter');
  await expect.poll(async () => (await chariot()).tirs).toBe(1);
  await page.goto('/cannon/?niveau=8');
  await expect(page.getByRole('heading', { name: 'Accrochés à la falaise' })).toBeVisible();
  while (await fenetre.isVisible()) await fenetre.getByRole('button', { name: 'OK' }).click();
  await page.screenshot({ path: 'test-results/cannon-falaise.png' });
});

test('Popcorn Cannon : poser le doigt pendant que la caméra recule ne tire pas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/cannon/?niveau=1');
  const jeu = page.locator('#toile');
  await bouton(page, 'OK').click();
  // Un tir pour rien, puis on attend que la main revienne.
  await jeu.press('ArrowRight');
  await jeu.press('Enter');
  await expect.poll(async () => (await phase(page)).tirs).toBe(1);
  await page.waitForFunction(() => {
    const { popcornCannon: s } = window as unknown as Fenetre & {
      popcornCannon: { partie: { tour: number } };
    };
    // On avance jusqu'à l'instant où c'est à moi, la caméra encore proche.
    for (let i = 0; i < 60; i++) {
      if (s.partie.phase === 'vise' && s.partie.tour === 0) return true;
      s.passer(1 / 60);
    }
    return false;
  });
  expect(await jeu.evaluate((t) => t.style.transform)).toContain('scale');
  await page.mouse.move(400, 120);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.move(401, 121);
  await page.mouse.up();
  expect(await phase(page)).toEqual({ phase: 'vise', tirs: 1 });
});
