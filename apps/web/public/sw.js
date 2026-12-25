/*
 * Jeu léger : le jeu gardé sur l'appareil (service worker, sans bibliothèque).
 * - Code et styles (/assets/, noms avec empreinte) : pris dans le cache, jamais périmés.
 * - Modèles 3D, sons et /farm/compte.js (il retient l'affichage de la ferme) : pris dans le cache tout de suite, puis rafraîchis en arrière-plan.
 * - Pages (/ et /farm/, gardées chacune sous son adresse) : réseau d'abord (toujours la dernière version), cache si pas de réseau.
 * - API et tout le reste : jamais mis en cache.
 */
const CACHE = 'foliii-v1';
/** Au-delà, les plus anciens fichiers de code (versions précédentes du jeu) sont oubliés. */
const MAX_ASSETS = 40;
/** Une page : au-delà de ce délai sans réponse du réseau, on prend celle du cache. */
const DELAI_RESEAU_MS = 4000;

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
  if (url.origin !== self.location.origin) return;
  // Popcorn Metal, Popcorn Pop et Popcorn Guard sont d'autres jeux : leur page ne remplace pas celle de la ferme.
  if (/^\/(metal|pop|guard)(\/|$)/.test(url.pathname)) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;
  // Lecture d'un son par morceaux (Range) : laissée au réseau, une réponse partielle ne se garde pas.
  if (req.headers.has('range')) return;

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(depuisLeCache(req));
  } else if (/^\/(modeles\/|sons\/|farm\/compte\.js$)/.test(url.pathname)) {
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
  if (rep.status === 200) {
    await cache.put(req, rep.clone());
    await oublierVieuxAssets(cache);
  }
  return rep;
}

async function oublierVieuxAssets(cache) {
  const cles = (await cache.keys()).filter((r) => new URL(r.url).pathname.startsWith('/assets/'));
  for (const r of cles.slice(0, Math.max(0, cles.length - MAX_ASSETS))) await cache.delete(r);
}

/** Un modèle ou un son absent revient en page HTML (repli de l'appli) : on ne le garde pas. */
function estFichierDuJeu(rep) {
  return rep.status === 200 && !(rep.headers.get('content-type') ?? '').includes('text/html');
}

async function cacheEtRafraichir(event, req) {
  const cache = await caches.open(CACHE);
  const trouve = await cache.match(req);
  const frais = fetch(req).then((rep) => {
    if (estFichierDuJeu(rep)) cache.put(req, rep.clone());
    return rep;
  });
  if (trouve) {
    event.waitUntil(frais.catch(() => undefined));
    return trouve;
  }
  return frais;
}

async function reseauDAbord(req) {
  const page = new URL(req.url).pathname.startsWith('/farm') ? '/farm/' : '/';
  const cache = await caches.open(CACHE);
  const reseau = fetch(req).then((rep) => {
    if (rep.status === 200) cache.put(page, rep.clone());
    return rep;
  });
  try {
    return await Promise.race([
      reseau,
      new Promise((_, rejet) => setTimeout(() => rejet(new Error('lent')), DELAI_RESEAU_MS)),
    ]);
  } catch {
    // Trop lent ou coupé : la page gardée ; jamais ouverte ici, on attend le réseau.
    return (await cache.match(page)) ?? reseau;
  }
}
