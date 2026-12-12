/*
 * Jeu léger : le jeu gardé sur l'appareil (service worker, sans bibliothèque).
 * - Code et styles (/assets/, noms avec empreinte) : pris dans le cache, jamais périmés.
 * - Modèles 3D et sons : pris dans le cache tout de suite, puis rafraîchis en arrière-plan.
 * - Page d'accueil : réseau d'abord (toujours la dernière version), cache si pas de réseau.
 * - API et tout le reste : jamais mis en cache.
 */
const CACHE = 'foliii-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  // Lecture d'un son par morceaux (Range) : laissée au réseau, une réponse partielle ne se garde pas.
  if (req.headers.has('range')) return;

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(depuisLeCache(req));
  } else if (url.pathname.startsWith('/modeles/') || url.pathname.startsWith('/sons/')) {
    event.respondWith(cacheEtRafraichir(event, req));
  } else if (req.mode === 'navigate') {
    event.respondWith(reseauDAbord(req));
  }
});

async function depuisLeCache(req) {
  const cache = await caches.open(CACHE);
  const trouve = await cache.match(req);
  if (trouve) return trouve;
  const rep = await fetch(req);
  if (rep.status === 200) cache.put(req, rep.clone());
  return rep;
}

async function cacheEtRafraichir(event, req) {
  const cache = await caches.open(CACHE);
  const trouve = await cache.match(req);
  const frais = fetch(req).then((rep) => {
    if (rep.status === 200) cache.put(req, rep.clone());
    return rep;
  });
  if (trouve) {
    event.waitUntil(frais.catch(() => undefined));
    return trouve;
  }
  return frais;
}

async function reseauDAbord(req) {
  const cache = await caches.open(CACHE);
  try {
    const rep = await fetch(req);
    if (rep.status === 200) cache.put('/', rep.clone());
    return rep;
  } catch (e) {
    const trouve = await cache.match('/');
    if (trouve) return trouve;
    throw e;
  }
}
