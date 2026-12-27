/*
 * Tous les jeux de Foliii gardés sur l'appareil (service worker, sans bibliothèque) : ils s'ouvrent
 * sans Internet, et vite. Pourquoi c'est fait ainsi : docs/decisions/0009-jouer-sans-internet.md.
 * - Une page le demande (packages/navigateur, `garderHorsLigne`) : on télécharge en arrière-plan ce
 *   que liste /hors-ligne.json (écrit par tools/hors-ligne.mjs à la fin du build), jeu par jeu.
 * - Pages : réseau d'abord (toujours la dernière version), celle de l'appareil si pas de réseau.
 *   Une page n'est gardée qu'APRÈS tous ses fichiers : hors ligne, un jeu s'ouvre en entier.
 * - Code, images, modèles 3D, sons : ceux de l'appareil, sinon le réseau.
 * - API et tout le reste : jamais gardés.
 * Il montre aussi les notifications (docs/decisions/0016-notifications.md), tout en bas.
 */
/** v2 : la v1 gardait des pages sans tous leurs fichiers, on ne la reprend pas. */
const CACHE = 'foliii-v2';
const LISTE = '/hors-ligne.json';
/** Ce qui est déjà gardé : { fichiers: { adresse: empreinte }, version, menage }. */
const ETAT = '/hors-ligne/etat';
/** Une page : au-delà de ce délai sans réponse du réseau, on prend celle de l'appareil. */
const DELAI_RESEAU_MS = 4000;
/** La réserve de l'appareil peut ne plus répondre (abîmée, disque plein) : le réseau prend le relais. */
const DELAI_RESERVE_MS = 2000;
/** Une page qui s'ouvre : après ce délai, un niveau est peut-être en cours, on n'y touche plus. */
const OUVERTURE_MS = 15_000;
/** Une page réparée qui casse encore n'est pas rechargée en boucle. */
const REPARER_MS = 60_000;
/** Peu à la fois : le jeu ouvert passe devant. */
const EN_MEME_TEMPS = 3;
const FICHIER =
  /^\/([\w-]+\/)?assets\/|^\/(modeles|sons|icones|avatars|autocollants)\/|^\/farm\/compte\.js$/;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  // Sans réponse de la réserve, on s'active quand même : les pages attendent ce moment pour s'ouvrir.
  const menage = caches
    .keys()
    .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))));
  event.waitUntil(auPlus(DELAI_RESERVE_MS, menage).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return;

  if (FICHIER.test(url.pathname)) event.respondWith(fichier(event, url.pathname));
  else if (req.mode === 'navigate') {
    if (event.resultingClientId) ouvertures.set(event.resultingClientId, Date.now());
    event.respondWith(page(req, url.pathname));
  }
});

/** undefined si la promesse échoue, ou dépasse le délai. */
function auPlus(ms, promesse) {
  let minuteur;
  const trop = new Promise((fini) => {
    minuteur = setTimeout(fini, ms);
  });
  return Promise.race([promesse.catch(() => undefined), trop]).finally(() =>
    clearTimeout(minuteur),
  );
}

/** L'adresse de ce qui est gardé, quels que soient les en-têtes de la demande. */
const garde = (cache, adresse) => cache.match(adresse, { ignoreVary: true });

/** Un fichier absent peut revenir en page HTML (repli du site) : on ne le garde pas. */
function estFichierDuJeu(rep) {
  return rep.status === 200 && !(rep.headers.get('content-type') ?? '').includes('text/html');
}

async function fichier(event, adresse) {
  const req = event.request;
  const morceau = req.headers.get('range');
  const recherche = caches.open(CACHE).then((cache) => garde(cache, adresse));
  let trouve = await auPlus(DELAI_RESERVE_MS, recherche);
  let rep;
  if (!trouve) {
    try {
      rep = await fetch(req);
    } catch (erreur) {
      // Pas de réseau : la réserve était peut-être seulement lente.
      trouve = await recherche.catch(() => undefined);
      if (!trouve) throw erreur;
    }
  }
  if (trouve) return morceau ? decouper(trouve, morceau) : trouve;
  // Une réponse partielle (206) ne se garde pas. Le jeu n'attend pas que ce soit écrit.
  if (estFichierDuJeu(rep)) {
    const copie = rep.clone();
    event.waitUntil(
      caches
        .open(CACHE)
        .then((cache) => cache.put(adresse, copie))
        .catch(() => undefined),
    );
  } else if (/\.(js|css)$/.test(adresse) && (rep.status === 404 || rep.ok)) {
    // Disparu : 404, ou la page des jeux à sa place (repli du site, vercel.json).
    event.waitUntil(reparer(event.clientId).catch(() => undefined));
  }
  return rep;
}

/** Page (id de client) → quand elle s'est ouverte. */
const ouvertures = new Map();
let derniereReparation = -Infinity;

/**
 * Une page qui s'ouvre demande un code qui n'existe plus : c'est une page d'une ancienne version
 * (onglet rouvert par le téléphone), elle resterait vide. On la recharge, une fois.
 */
async function reparer(id) {
  const maintenant = Date.now();
  for (const [page, le] of ouvertures) if (maintenant - le > OUVERTURE_MS) ouvertures.delete(page);
  if (!ouvertures.has(id) || maintenant - derniereReparation < REPARER_MS) return;
  derniereReparation = maintenant;
  const page = await self.clients.get(id);
  if (!page) return;
  // Avec une ancre (lien d'invitation), aller à la même adresse ne rechargerait rien.
  const adresse = new URL(page.url);
  adresse.searchParams.set('reparer', String(maintenant));
  await page.navigate(adresse.href);
}

/** Les musiques se lisent par morceaux (Range) : Safari refuse le fichier entier à la place. */
async function decouper(rep, morceau) {
  const tout = await rep.blob();
  const [, debutLu, finLue] = /^bytes=(\d*)-(\d*)$/.exec(morceau) ?? [];
  if (!debutLu && !finLue) return new Response(tout, { headers: rep.headers });
  const debut = debutLu ? Number(debutLu) : Math.max(0, tout.size - Number(finLue));
  const fin = debutLu && finLue ? Math.min(Number(finLue), tout.size - 1) : tout.size - 1;
  const headers = { 'Content-Type': rep.headers.get('content-type') ?? '' };
  if (debut > fin)
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${tout.size}` },
    });
  return new Response(tout.slice(debut, fin + 1), {
    status: 206,
    headers: {
      ...headers,
      'Accept-Ranges': 'bytes',
      'Content-Length': String(fin - debut + 1),
      'Content-Range': `bytes ${debut}-${fin}/${tout.size}`,
    },
  });
}

async function page(req, chemin) {
  // Un onglet rouvert par le téléphone accepte la page que le navigateur a gardée, même d'une
  // ancienne version dont le code n'existe plus : écran vide. On demande toujours au site.
  const reseau = fetch(req, { cache: 'no-cache' });
  let minuteur;
  try {
    return await Promise.race([
      reseau,
      new Promise((_, rejet) => {
        minuteur = setTimeout(() => rejet(new Error('lent')), DELAI_RESEAU_MS);
      }),
    ]);
  } catch {
    // Trop lent ou coupé : la page gardée (du jeu, sinon le choix du jeu) ; sinon on attend le réseau.
    const jeu = /^\/[\w-]+/.exec(chemin);
    const gardee = caches
      .open(CACHE)
      .then(
        async (cache) =>
          (jeu && (await garde(cache, `${jeu[0]}/`))) ?? (await garde(cache, '/')) ?? undefined,
      );
    const vite = await auPlus(DELAI_RESERVE_MS, gardee);
    if (vite) return vite;
    try {
      return await reseau;
    } catch (erreur) {
      // Pas de réseau : la réserve était peut-être seulement lente.
      const enfin = await gardee.catch(() => undefined);
      if (enfin) return enfin;
      throw erreur;
    }
  } finally {
    clearTimeout(minuteur);
  }
}

/* ---- Télécharger tous les jeux, en arrière-plan ---- */

let enCours = null;
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'garder') return;
  // Coupé en route (réseau, appareil qui se rendort) : la prochaine demande reprend où on en était.
  enCours ??= toutGarder(event.data)
    .catch(() => undefined)
    .finally(() => {
      enCours = null;
    });
  event.waitUntil(enCours);
});

async function toutGarder({ page: ouverte, ouverture }) {
  const cache = await caches.open(CACHE);
  const { version, jeux } = await (await fetch(LISTE, { cache: 'no-store' })).json();
  const etat = (await (await cache.match(ETAT))?.json()) ?? { fichiers: {} };
  const noter = () => cache.put(ETAT, new Response(JSON.stringify(etat)));

  if (etat.version === version) {
    // Rangement seulement quand une page s'ouvre, seule : une autre, restée ouverte pendant un
    // niveau, peut encore demander un fichier de l'ancienne version.
    const pages = await self.clients.matchAll({ type: 'window' });
    if (etat.menage && ouverture && pages.length <= 1) {
      await jeter(cache, jeux);
      etat.menage = false;
      await noter();
    }
    return;
  }
  // Le choix du jeu, puis le jeu ouvert, puis les autres.
  const rang = (jeu) => (jeu.page === '/' ? 0 : jeu.page === ouverte ? 1 : 2);
  const garderJeu = async (jeu) => {
    const attendus = Object.entries(jeu.fichiers);
    const suivant = async () => {
      for (let f = attendus.shift(); f; f = attendus.shift()) {
        const [adresse, empreinte] = f;
        // Un nom à empreinte (/assets/) ne change jamais de contenu.
        const bon = etat.fichiers[adresse] === empreinte || adresse.includes('/assets/');
        if (bon && (await garde(cache, adresse))) continue;
        const rep = await fetch(adresse, { cache: 'no-cache', priority: 'low' });
        if (!estFichierDuJeu(rep)) throw new Error(`absent : ${adresse}`);
        await cache.put(adresse, rep);
        etat.fichiers[adresse] = empreinte;
        await noter();
      }
    };
    await Promise.all(Array.from({ length: EN_MEME_TEMPS }, suivant));

    const rep = await fetch(jeu.page, { cache: 'no-store' });
    const html = await rep.text();
    const cites = [...html.matchAll(/(?:src|href)="(\/[^"]*assets\/[^"]+)"/g)].map((m) => m[1]);
    // Une version sortie pendant le téléchargement : cette page-là attendra ses propres fichiers.
    if (rep.status !== 200 || cites.length === 0 || !cites.every((a) => a in jeu.fichiers))
      throw new Error(`autre version : ${jeu.page}`);
    await cache.put(jeu.page, new Response(html, { headers: rep.headers }));
    for (const c of await self.clients.matchAll()) c.postMessage({ type: 'garde', page: jeu.page });
  };
  // Un jeu qui échoue ne prive pas des autres ; il sera redemandé.
  let complet = true;
  for (const jeu of [...jeux].sort((a, b) => rang(a) - rang(b)))
    await garderJeu(jeu).catch(() => {
      complet = false;
    });
  if (!complet) return;
  etat.version = version;
  etat.menage = true;
  await noter();
}

/** Oublie les fichiers des versions précédentes. */
async function jeter(cache, jeux) {
  const utiles = new Set([ETAT, ...jeux.flatMap((j) => [j.page, ...Object.keys(j.fichiers)])]);
  for (const r of await cache.keys())
    if (!utiles.has(new URL(r.url).pathname)) await cache.delete(r);
}

/* ---- Notifications ---- */

/** Le message vient de notre serveur (apps/api/src/notifications.ts), chiffré pour cet appareil. */
self.addEventListener('push', (event) => {
  let recu;
  try {
    recu = event.data?.json().notification;
  } catch {
    recu = null;
  }
  // Rien à lire : un iPhone récent montre alors lui-même le message d'origine.
  if (recu) event.waitUntil(montrer(recu));
});

/** Toujours sur notre site, quelle que soit l'adresse reçue. */
function ici(adresse) {
  const { pathname, hash } = new URL(adresse ?? '/', self.location.origin);
  return pathname + hash;
}

const fenetres = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

async function montrer({ title, body, lang, tag, icon, navigate }) {
  // Déjà dans un jeu : elle se range sans bruit.
  const enJeu = (await fenetres()).some((f) => f.visibilityState === 'visible');
  await self.registration.showNotification(title, {
    body,
    lang,
    tag,
    icon: ici(icon),
    badge: '/icones/notification-96.png',
    silent: enJeu,
    data: ici(navigate),
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(ouvrir(event.notification.data ?? '/'));
});

/** Foliii déjà ouvert : la page y va seulement si aucun niveau n'est en cours (`garderAJour`). */
async function ouvrir(adresse) {
  const [page] = await fenetres();
  if (page) {
    try {
      const devant = await page.focus();
      devant.postMessage({ type: 'aller', adresse });
      return;
    } catch {
      // La page n'est plus là : on en ouvre une.
    }
  }
  await self.clients.openWindow(adresse);
}
