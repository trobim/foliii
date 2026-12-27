import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Jouer sans Internet : le site publié (apps/web/dist) et une petite API, sur un serveur à nous qu'on
 * coupe pour de vrai. `context.setOffline` seul ne suffit pas : il ne coupe pas toujours le service worker.
 */
const DIST = join(import.meta.dirname, '../apps/web/dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
};
const JEUX = [
  'Popcorn Farm',
  'Popcorn Metal',
  'Popcorn Pop',
  'Popcorn Guard',
  'Popcorn Tricycle',
  'Popcorn Machine',
  'Popcorn Steam',
  'Popcorn Cannon',
];

interface Liste {
  version: string;
  jeux: { page: string; fichiers: Record<string, string> }[];
}

class Site {
  /** Fichiers que le serveur n'arrive pas à donner. */
  perdu: (chemin: string) => boolean = () => false;
  /** Ce que la page d'accueil devient à la prochaine version. */
  titre: string | null = null;
  /** Publie une nouvelle version : un modèle changé, un fichier de Pop en moins. */
  sortie: { modele: string; parti: string } | null = null;
  /** La page d'accueil d'une ancienne version (ses fichiers portent un autre nom), et ses fichiers. */
  vieille = { page: false, fichiers: false };
  recus: { quoi: string; corps: unknown }[] = [];
  port = 0;
  private serveur: Server | null = null;

  async allumer(): Promise<void> {
    this.serveur = createServer((req, res) => {
      const { pathname } = new URL(req.url!, 'http://site');
      if (pathname.startsWith('/api/')) {
        let texte = '';
        req.on('data', (m) => (texte += m));
        req.on('end', () => {
          const corps = texte ? JSON.parse(texte) : null;
          this.recus.push({ quoi: `${req.method} ${pathname}`, corps });
          const [statut, json] = this.repondre(`${req.method} ${pathname}`, corps);
          res.writeHead(statut, { 'Content-Type': 'application/json' }).end(JSON.stringify(json));
        });
        return;
      }
      const vieux = pathname.includes('-vieux.');
      if (vieux && !this.vieille.fichiers) {
        // Comme Vercel : 404 pour la page des jeux, la page des jeux elle-même pour un autre jeu.
        if (pathname.startsWith('/assets/')) return void res.writeHead(404).end();
        res.setHeader('Content-Type', 'text/html');
        return void createReadStream(join(DIST, 'index.html')).pipe(res);
      }
      const nom = pathname.replace('-vieux.', '.');
      const fichier = join(DIST, nom.endsWith('/') ? `${nom}index.html` : nom);
      // Comme Vercel : la page se redemande, mais un onglet rouvert peut montrer celle d'avant.
      res.setHeader('Cache-Control', vieux ? 'no-store' : 'public, max-age=0, must-revalidate');
      if (this.perdu(pathname) || !existsSync(fichier)) return void res.writeHead(503).end();
      res.setHeader('Content-Type', TYPES[extname(fichier)] ?? 'application/octet-stream');
      if (this.sortie && pathname === '/hors-ligne.json') {
        const liste = JSON.parse(readFileSync(fichier, 'utf8')) as Liste;
        for (const { fichiers } of liste.jeux) {
          if (this.sortie.modele in fichiers) fichiers[this.sortie.modele] = 'change';
          delete fichiers[this.sortie.parti];
        }
        return void res.end(JSON.stringify({ ...liste, version: 'neuve' }));
      }
      if (this.sortie?.modele === pathname) return void res.end('modèle tout neuf');
      // Comme Vercel : la réponse dépend des en-têtes de la demande.
      res.setHeader('Vary', 'Accept, Accept-Encoding');
      const flux = createReadStream(fichier);
      const changee = this.vieille.page ? pathname.endsWith('/') : pathname === '/' && this.titre;
      if (!changee) return void flux.pipe(res);
      let html = '';
      flux.on('data', (m) => (html += m));
      flux.on('end', () => {
        if (this.titre) html = html.replace(/<title>.*<\/title>/, `<title>${this.titre}</title>`);
        if (this.vieille.page) html = html.replace(/(\/assets\/[\w-]+)\.(js|css)/g, '$1-vieux.$2');
        // Une seule fois quand ses fichiers n'existent déjà plus.
        if (!this.vieille.fichiers) this.vieille.page = false;
        res.end(html);
      });
    });
    await new Promise<void>((pret) => this.serveur!.listen(this.port, '127.0.0.1', pret));
    this.port = (this.serveur.address() as AddressInfo).port;
  }
  eteindre(): void {
    this.serveur?.closeAllConnections();
    this.serveur?.close();
  }

  private repondre(quoi: string, corps: unknown): [number, unknown] {
    if (quoi === 'GET /api/ferme') return [200, { ferme: null, revision: 0 }];
    if (quoi === 'PUT /api/ferme') return [200, { revision: 1 }];
    if (quoi === 'GET /api/metal/parties') return [200, { parties: [] }];
    if (quoi.startsWith('PUT /api/metal/parties')) return [200, { revision: 1 }];
    if (quoi.includes('/api/pop/')) {
      const progression = (corps as { progression?: unknown } | null)?.progression ?? null;
      const jour = { jour: '2026-12-25', bonus: 0, gouters: 0, fleurs: 0, loto: null, puzzle: 0 };
      return [200, { ...jour, progression }];
    }
    return [404, { erreur: 'interne' }];
  }
}

let site = new Site();
const adresse = (chemin: string) => `http://localhost:${site.port}${chemin}`;
const bouton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const jeu = (page: Page, nom: string) => page.getByRole('link', { name: `Jouer : ${nom}` });

async function couper(page: Page): Promise<void> {
  site.eteindre();
  await page.context().setOffline(true);
}
async function retablir(page: Page): Promise<void> {
  await site.allumer();
  await page.context().setOffline(false);
}
/** Le jeu est gardé sur l'appareil. */
const garde = (page: Page, chemin: string) =>
  page.evaluate((c) => caches.match(c).then(Boolean), chemin);

test.beforeEach(async ({ page }) => {
  site = new Site();
  await site.allumer();
  await page.addInitScript(() => {
    localStorage.setItem('foliii.essai.sans-tuto', '1');
    if (localStorage.getItem('foliii.compte.v1')) return;
    localStorage.setItem(
      'foliii.compte.v1',
      JSON.stringify({
        session: { accessToken: 'a', refreshToken: 'r', expireLe: Date.now() + 3e6 },
        joueur: { id: '11111111-1111-4111-8111-111111111111', pseudo: 'Zoe', admin: false },
        revision: 0,
        enAttente: false,
      }),
    );
  });
});
test.afterEach(() => site.eteindre());

test('@fumee Sans Internet : les jeux s’ouvrent, et tout part au retour du réseau', async ({
  page,
}) => {
  const casses: string[] = [];
  // L'API et les pages (relues pour voir si une version est sortie) échouent, c'est normal. Une
  // musique coupée parce qu'on change de page (ERR_ABORTED) aussi.
  page.on('requestfailed', (r) => {
    const erreur = r.failure()?.errorText ?? '';
    if (/\/api\/|\/$/.test(r.url()) || erreur === 'net::ERR_ABORTED') return;
    casses.push(`${r.url()} ${erreur}`);
  });
  await page.goto(adresse('/'));
  await bouton(page, 'Compte de Zoe').click();
  await expect(page.getByText('Prêt hors ligne', { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await page.screenshot({ path: 'test-results/sans-internet-pret.png' });
  await couper(page);
  casses.length = 0;

  await page.goto(adresse('/'));
  for (const nom of JEUX) await expect(jeu(page, nom)).toBeVisible();
  await jeu(page, 'Popcorn Pop').click();
  await expect(bouton(page, 'Niveau 1')).toBeVisible();
  await bouton(page, 'Jouer').click();
  await bouton(page, 'OK').click();
  await expect(bouton(page, 'Pause')).toBeVisible();
  // Une musique, demandée par morceaux comme le fait Safari.
  const morceau = await page.evaluate(async () => {
    const r = await fetch('/sons/musique-playdate.mp3', { headers: { Range: 'bytes=10-19' } });
    return [r.status, r.headers.get('content-range'), (await r.arrayBuffer()).byteLength];
  });
  expect(morceau).toEqual([206, expect.stringMatching(/^bytes 10-19\/\d+$/), 10]);
  // Un niveau gagné sans réseau (joué par les règles : apps/pop/src/compte/compte.test.ts).
  await page.evaluate(() =>
    localStorage.setItem(
      'popcorn-pop.progression.11111111-1111-4111-8111-111111111111',
      JSON.stringify({ version: 1, niveau: 2, graines: [3], scores: [5000], echecs: 0 }),
    ),
  );

  await page.goto(adresse('/metal/'));
  await expect(page.locator('html')).toHaveAttribute('data-ecran', 'titre', { timeout: 20_000 });
  // Popcorn Guard se joue couché, sur téléphone.
  const taille = page.viewportSize()!;
  if (taille.width <= 600)
    await page.setViewportSize({ width: taille.height, height: taille.width });
  await page.goto(adresse('/guard/'));
  await bouton(page, 'Jouer').click();
  await expect(page.getByRole('heading', { name: 'On veut ton foin !' })).toBeVisible();
  await page.setViewportSize(taille);
  await page.goto(adresse('/farm/'));
  await expect(page.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 40_000 });
  await page.screenshot({ path: 'test-results/sans-internet-ferme.png' });
  expect(casses).toEqual([]);

  await page.goto(adresse('/pop/'));
  await expect(bouton(page, 'Niveau 2')).toBeEnabled();
  site.recus = [];
  await retablir(page);
  await expect
    .poll(() => site.recus.find((r) => r.quoi === 'PUT /api/pop/progression')?.corps)
    .toMatchObject({ progression: { niveau: 2, scores: [5000] } });
});

test('Sans Internet : un jeu à moitié gardé le dit, au lieu de s’ouvrir cassé', async ({
  page,
}) => {
  site.perdu = (chemin) => /^\/pop\/assets\/.*\.webp$/.test(chemin);
  await page.goto(adresse('/'));
  await expect.poll(() => garde(page, '/metal/'), { timeout: 20_000 }).toBe(true);
  expect(await garde(page, '/pop/')).toBe(false);
  await couper(page);
  await page.goto(adresse('/'));
  await expect(jeu(page, 'Popcorn Metal')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Popcorn Pop : Avec Internet' })).toBeVisible();
  await page.screenshot({ path: 'test-results/sans-internet-manque.png' });

  // Le réseau revient : le téléchargement reprend tout seul.
  site.perdu = () => false;
  await retablir(page);
  await expect(jeu(page, 'Popcorn Pop')).toBeVisible();
  await expect.poll(() => garde(page, '/pop/'), { timeout: 20_000 }).toBe(true);
});

test('Avec Internet, c’est toujours la dernière version qui s’ouvre', async ({ page }) => {
  await page.goto(adresse('/'));
  await expect.poll(() => garde(page, '/'), { timeout: 20_000 }).toBe(true);
  site.titre = 'Foliii tout neuf';
  await page.goto(adresse('/'));
  await expect(page).toHaveTitle('Foliii tout neuf');
});

test('Une version sort : l’appareil se met à jour, et range sans gêner une page ouverte', async ({
  page,
}) => {
  const modele = '/modeles/gamelle.glb';
  await page.goto(adresse('/'));
  const liste = (): Promise<string | null> =>
    page.evaluate(async () => {
      const etat = await caches.match('/hors-ligne/etat');
      return etat ? ((await etat.json()).version ?? null) : null;
    });
  await expect.poll(liste, { timeout: 20_000 }).toBeTruthy();
  const parti = await page.evaluate(async () => {
    const { jeux } = (await (await fetch('/hors-ligne.json')).json()) as Liste;
    return Object.keys(jeux.find((j) => j.page === '/pop/')!.fichiers).find((f) =>
      f.endsWith('.webp'),
    )!;
  });
  const revenir = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  // La page fait son ménage 3 s après s'être ouverte (`garderHorsLigne`) : la version sort après.
  await page.waitForTimeout(3500);
  site.sortie = { modele, parti };
  await revenir();
  await expect.poll(liste, { timeout: 20_000 }).toBe('neuve');
  expect(await page.evaluate((m) => fetch(m).then((r) => r.text()), modele)).toBe(
    'modèle tout neuf',
  );
  // La page restée ouverte garde ses anciens fichiers, même en revenant plusieurs fois.
  await revenir();
  await page.waitForTimeout(500);
  expect(await garde(page, parti)).toBe(true);
  // Une nouvelle ouverture fait le ménage.
  await page.reload();
  await expect.poll(() => garde(page, parti), { timeout: 20_000 }).toBe(false);
  expect(await garde(page, '/pop/')).toBe(true);
});

/** Le service worker répond à la place du réseau pour cette page. */
const pris = (page: Page) =>
  page.evaluate(() =>
    navigator.serviceWorker.ready.then(() => !!navigator.serviceWorker.controller),
  );

test('@fumee Un onglet d’une ancienne version, rouvert plus tard, n’est pas un écran vide', async ({
  page,
}) => {
  await page.goto(adresse('/'));
  await expect.poll(() => pris(page)).toBe(true);
  site.vieille = { page: true, fichiers: true };
  await page.goto(adresse('/'));
  await expect(jeu(page, 'Popcorn Pop')).toBeVisible();
  // Une version sort pendant que l'onglet dort ; l'appareil a rangé les anciens fichiers.
  site.vieille = { page: false, fichiers: false };
  await page.goto(adresse('/hors-ligne.json'));
  await page.evaluate(async () => {
    for (const cle of await caches.keys()) await caches.delete(cle);
  });
  await page.goBack();
  await expect(jeu(page, 'Popcorn Pop')).toBeVisible();
  // La bonne page du premier coup : elle n'a pas eu besoin d'être réparée.
  expect(new URL(page.url()).search).toBe('');
});

for (const [chemin, visible] of [
  ['/', 'Compte de Zoe'],
  // Un lien d'invitation : la même adresse avec une ancre ne se rechargerait pas.
  ['/#messages', 'Compte de Zoe'],
  ['/pop/', 'Niveau 1'],
] as const)
  test(`${chemin} se recharge tout seul quand son code n’existe plus`, async ({ page }) => {
    await page.goto(adresse('/'));
    await expect.poll(() => pris(page)).toBe(true);
    await page.goto(adresse('/hors-ligne.json'));
    site.vieille = { page: true, fichiers: false };
    await page.goto(adresse(chemin), { waitUntil: 'commit' });
    await expect(page.getByRole('button', { name: visible, exact: true })).toBeAttached();
  });

test('Les pages s’ouvrent même si la réserve de l’appareil ne répond plus', async ({ page }) => {
  const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
  await page.context().route('**/sw.js', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      body: `caches.open = () => new Promise(() => {});\n${sw}`,
    }),
  );
  await page.goto(adresse('/'));
  await expect.poll(() => pris(page)).toBe(true);
  await page.goto(adresse('/'));
  await expect(jeu(page, 'Popcorn Pop')).toBeVisible({ timeout: 15_000 });
});

test('Sans Internet, une réserve lente ouvre quand même le jeu', async ({ page }) => {
  const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
  await page.context().route('**/sw.js', (r) =>
    r.fulfill({
      contentType: 'text/javascript',
      // Chaque lecture d'une page gardée prend 3 s, comme un téléphone qui se réveille.
      body: `const lire = Cache.prototype.match;
        Cache.prototype.match = async function (adresse, options) {
          if (adresse === '/') await new Promise((fini) => setTimeout(fini, 3000));
          return lire.call(this, adresse, options);
        };\n${sw}`,
    }),
  );
  await page.goto(adresse('/'));
  await expect.poll(() => garde(page, '/'), { timeout: 20_000 }).toBe(true);
  await couper(page);
  await page.goto(adresse('/'));
  await expect(jeu(page, 'Popcorn Metal')).toBeAttached({ timeout: 15_000 });
});
