import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Notifications (docs/decisions/0016-notifications.md) : la question posée une fois, les choix, et
 * ce que le service worker affiche. L'API et le service d'envoi du navigateur sont simulés, et la
 * politique CSP du site est appliquée.
 */
// Sans animation : les contrastes se mesurent une fois la fenêtre posée.
test.use({
  storageState: { cookies: [], origins: [] },
  contextOptions: { reducedMotion: 'reduce' },
});

const CSP = (
  JSON.parse(readFileSync('vercel.json', 'utf8')) as {
    headers: { headers: { key: string; value: string }[] }[];
  }
).headers
  .flatMap((h) => h.headers)
  .find((h) => h.key === 'Content-Security-Policy')!.value;

const MOI = { id: '6f1c2a4e-8d3b-4c5a-9e7f-1a2b3c4d5e6f', pseudo: 'Zoe', admin: false };
const ADRESSE = 'https://fcm.googleapis.com/fcm/send/essai';

type Appel = { quoi: string; corps: { choix?: string[]; endpoint?: string } | null };

interface Options {
  installe?: boolean;
  reponse?: NotificationPermission;
}

/** Zoe est connectée sur un appareil qui répond `reponse` à la question du navigateur. */
async function preparer(page: Page, { installe = true, reponse = 'granted' }: Options = {}) {
  const appels: Appel[] = [];
  await page.addInitScript(
    ([moi, adresse, installe, reponse]) => {
      if (!sessionStorage.getItem('deja')) {
        sessionStorage.setItem('deja', '1');
        const session = { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 36e5 };
        localStorage.setItem('foliii.compte.v1', JSON.stringify({ session, joueur: moi }));
      }
      const vrai = window.matchMedia.bind(window);
      window.matchMedia = (q) => vrai(installe && q.includes('standalone') ? 'all' : q);
      // L'accord et l'abonnement restent d'une page à l'autre, comme sur un vrai appareil.
      const permission = () => sessionStorage.getItem('permission') ?? 'default';
      Object.defineProperty(Notification, 'permission', { get: permission });
      Notification.requestPermission = () => {
        sessionStorage.setItem('permission', reponse);
        return Promise.resolve(reponse as NotificationPermission);
      };
      const abonnement = {
        endpoint: adresse,
        options: {},
        toJSON: () => ({
          endpoint: adresse,
          keys: { p256dh: 'B' + 'A'.repeat(86), auth: 'A'.repeat(22) },
        }),
        unsubscribe: () => {
          sessionStorage.removeItem('abonne');
          return Promise.resolve(true);
        },
      };
      PushManager.prototype.getSubscription = () =>
        Promise.resolve((sessionStorage.getItem('abonne') ? abonnement : null) as never);
      PushManager.prototype.subscribe = () => {
        sessionStorage.setItem('abonne', '1');
        return Promise.resolve(abonnement as never);
      };
    },
    [MOI, ADRESSE, installe, reponse] as const,
  );
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const chemin = new URL(req.url()).pathname.replace(/^\/api/, '');
    const quoi = `${req.method()} ${chemin}`;
    if (chemin.startsWith('/notifications')) appels.push({ quoi, corps: req.postDataJSON() });
    const json = chemin === '/notifications/cle' ? { cle: 'B' + 'A'.repeat(86) } : { ok: true };
    const connue = chemin.startsWith('/notifications');
    await route.fulfill({
      status: connue ? 200 : 404,
      json: connue ? json : { erreur: 'interne' },
    });
  });
  await page.route(
    (url) => url.pathname === '/',
    async (route) => {
      const r = await route.fetch();
      await route.fulfill({
        response: r,
        headers: { ...r.headers(), 'content-security-policy': CSP },
      });
    },
  );
  return appels;
}

const question = (page: Page) => page.getByRole('dialog', { name: 'Envie d’être au courant ?' });
const reglages = (page: Page) => page.getByRole('dialog', { name: 'Notifications' });
const ligne = (page: Page, nom: string) => reglages(page).getByRole('switch', { name: nom });

async function ouvrirReglages(page: Page) {
  await page.getByRole('button', { name: 'Compte de Zoe' }).click();
  await page.getByRole('button', { name: 'Notifications' }).click();
}

const graves = async (page: Page) =>
  (await new AxeBuilder({ page }).include('[role=dialog]').analyze()).violations.filter((v) =>
    ['serious', 'critical'].includes(v.impact ?? ''),
  );

test('@fumee on dit oui une fois, puis on choisit dans le menu', async ({ page }, info) => {
  const appels = await preparer(page);
  await page.goto('/');
  await expect(question(page)).toBeVisible();
  expect(await graves(page)).toEqual([]);
  await page.screenshot({ path: `test-results/notifications-question-${info.project.name}.png` });
  await question(page).getByRole('button', { name: 'Oui' }).click();
  await expect(question(page)).toBeHidden();
  expect(appels.at(-1)).toMatchObject({
    quoi: 'PUT /notifications/appareil',
    corps: { choix: ['amis', 'messages', 'nouveau'], langue: 'fr' },
  });

  await page.reload();
  await expect(page.getByTestId('choix-jeu')).toBeVisible();
  await ouvrirReglages(page);
  await expect(ligne(page, 'Sur cet appareil')).toBeChecked();
  await expect(ligne(page, 'Records')).not.toBeChecked();
  expect(await graves(page)).toEqual([]);
  await page.screenshot({ path: `test-results/notifications-choix-${info.project.name}.png` });

  await ligne(page, 'Records').click();
  await expect(ligne(page, 'Records')).toBeChecked();
  await expect
    .poll(() => appels.at(-1)?.corps?.choix)
    .toEqual(['amis', 'messages', 'nouveau', 'records']);

  await ligne(page, 'Sur cet appareil').click();
  await expect(ligne(page, 'Sur cet appareil')).not.toBeChecked();
  await expect(ligne(page, 'Records')).toBeDisabled();
  await expect
    .poll(() => appels.at(-1))
    .toEqual({ quoi: 'POST /notifications/oublier', corps: { endpoint: ADRESSE } });

  // La flèche revient au menu.
  await reglages(page).getByRole('button', { name: 'Retour' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
});

test('« Plus tard » ne revient pas, et rien n’est demandé hors de l’écran d’accueil', async ({
  page,
}) => {
  await preparer(page);
  await page.goto('/');
  await question(page).getByRole('button', { name: 'Plus tard' }).click();
  await page.reload();
  await expect(page.getByTestId('choix-jeu')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(question(page)).toBeHidden();
});

test('dans un simple onglet, pas de question', async ({ page }) => {
  await preparer(page, { installe: false });
  await page.goto('/');
  await expect(page.getByTestId('choix-jeu')).toBeVisible();
  await page.waitForTimeout(300);
  await expect(question(page)).toBeHidden();
});

test('refusées par l’appareil : on dit où les remettre', async ({ page }) => {
  const appels = await preparer(page, { reponse: 'denied' });
  await page.goto('/');
  await question(page).getByRole('button', { name: 'Oui' }).click();
  await expect(question(page)).toBeHidden();
  await ouvrirReglages(page);
  await expect(reglages(page).getByText('Ton appareil les bloque.')).toBeVisible();
  await expect(ligne(page, 'Sur cet appareil')).toBeDisabled();
  expect(appels).toEqual([]);
});

test('se déconnecter éteint les notifications de l’appareil', async ({ page }) => {
  const appels = await preparer(page);
  await page.goto('/');
  await question(page).getByRole('button', { name: 'Oui' }).click();
  await expect(question(page)).toBeHidden();
  await page.getByRole('button', { name: 'Compte de Zoe' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('dialog', { name: 'Connexion' })).toBeVisible();
  expect(appels.at(-1)?.quoi).toBe('POST /notifications/oublier');
});

test('un « Oui » encore en route au départ du joueur se défait', async ({ page }) => {
  await preparer(page);
  let laisserPasser = () => {};
  const attente = new Promise<void>((ok) => (laisserPasser = ok));
  await page.route('**/api/notifications/appareil', async (route) => {
    await attente;
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto('/');
  await question(page).getByRole('button', { name: 'Oui' }).click();
  const abonne = () => page.evaluate(() => sessionStorage.getItem('abonne'));
  await expect.poll(abonne).toBe('1');
  await question(page).getByRole('button', { name: 'Plus tard' }).click();
  await page.getByRole('button', { name: 'Compte de Zoe' }).click();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.getByRole('dialog', { name: 'Connexion' })).toBeVisible();
  laisserPasser();
  await expect.poll(abonne).toBeNull();
});

test('un appareil resté au joueur d’avant se tait', async ({ page }) => {
  const appels = await preparer(page, { installe: false });
  await page.addInitScript(() => {
    if (sessionStorage.getItem('avant')) return;
    for (const [cle, mot] of Object.entries({ avant: '1', permission: 'granted', abonne: '1' }))
      sessionStorage.setItem(cle, mot);
    localStorage.setItem(
      'foliii.notifications.v1',
      JSON.stringify({ pour: 'un-autre-joueur', choix: ['amis'], proposeA: [] }),
    );
  });
  await page.goto('/');
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('abonne'))).toBeNull();
  await ouvrirReglages(page);
  await expect(ligne(page, 'Sur cet appareil')).not.toBeChecked();
  expect(appels).toEqual([]);
});

test('une notification touchée ouvre la bonne fenêtre', async ({ page }) => {
  await preparer(page, { installe: false });
  await page.goto('/#messages');
  await expect(page.getByRole('dialog', { name: 'Messages' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
});

test('@fumee le service worker affiche ce que le serveur envoie, puis y mène', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['notifications']);
  await page.goto('/');
  const origine = new URL(page.url()).origin;
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  const sw = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  const cdp = await context.newCDPSession(page);
  const inscription = new Promise<string>((trouve) =>
    cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations }) => {
      if (registrations[0]) trouve(registrations[0].registrationId);
    }),
  );
  await cdp.send('ServiceWorker.enable');
  const envoyer = async (data: string) =>
    cdp.send('ServiceWorker.deliverPushMessage', {
      origin: origine,
      registrationId: await inscription,
      data,
    });
  // Le navigateur sans écran de la CI n'affiche rien : on note ce que sw.js lui demande de montrer.
  await sw.evaluate(() => {
    const portee = self as unknown as {
      registration: ServiceWorkerRegistration;
      vues: { titre: string; options: NotificationOptions }[];
    };
    portee.vues = [];
    portee.registration.showNotification = async (titre, options) => {
      portee.vues.push({ titre, options: options! });
    };
  });
  const affichees = () =>
    sw.evaluate(() =>
      (self as unknown as { vues: { titre: string; options: NotificationOptions }[] }).vues.map(
        ({ titre, options }) => ({
          titre,
          texte: options.body,
          icone: options.icon,
          adresse: options.data as string,
        }),
      ),
    );
  await envoyer(
    JSON.stringify({
      web_push: 8030,
      notification: {
        title: 'Lulu t’a offert un cadeau',
        body: 'Il t’attend dans ta boîte aux lettres.',
        lang: 'fr',
        tag: 'cadeau-1',
        icon: `${origine}/icones/foliii-192.png`,
        // Une autre adresse que la nôtre ne sort jamais du site.
        navigate: 'https://ailleurs.example/pop/',
      },
    }),
  );
  await expect.poll(affichees).toEqual([
    {
      titre: 'Lulu t’a offert un cadeau',
      texte: 'Il t’attend dans ta boîte aux lettres.',
      icone: '/icones/foliii-192.png',
      adresse: '/pop/',
    },
  ]);
  // Touchée : la page déjà ouverte y va. (Le navigateur n'accorde le premier plan qu'à un vrai doigt.)
  await sw.evaluate(() => {
    const portee = self as unknown as {
      WindowClient: { prototype: { focus(): Promise<unknown> } };
      ExtendableEvent: new (type: string) => Event;
      vues: { options: NotificationOptions }[];
    };
    portee.WindowClient.prototype.focus = function () {
      return Promise.resolve(this);
    };
    const notification = { close: () => undefined, data: portee.vues[0]!.options.data as string };
    self.dispatchEvent(
      Object.assign(new portee.ExtendableEvent('notificationclick'), { notification }),
    );
  });
  await expect(page).toHaveURL(/\/pop\/$/);
});
