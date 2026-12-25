/**
 * Jouer sans Internet (demande de Fabio, 25 décembre 2026) : chaque page installe le service worker
 * (apps/web/public/sw.js) et lui demande de garder TOUS les jeux sur l'appareil. Jamais bloquant :
 * sans lui, les jeux marchent comme avant, avec Internet.
 *
 * À appeler seulement sur le site publié : `if (import.meta.env.PROD) garderHorsLigne();`
 */

/** Le jeu qui s'ouvre finit d'abord de charger ses propres fichiers. */
const ATTENTE_MS = 3000;

export function garderHorsLigne(): void {
  if (!('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  const demander = (ouverture: boolean): void => {
    void serviceWorker.ready.then(({ active }) =>
      active?.postMessage({ type: 'garder', page: location.pathname, ouverture }),
    );
  };
  const commencer = (): void => {
    serviceWorker.register('/sw.js').catch(() => undefined);
    // Un nouveau service worker vient de prendre la place : lui n'a encore rien entendu.
    serviceWorker.addEventListener('controllerchange', () => demander(false));
    setTimeout(() => demander(true), ATTENTE_MS);
    // Un téléchargement coupé reprend au retour du réseau, ou du joueur.
    window.addEventListener('online', () => demander(false));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') demander(false);
    });
    // Posé sur l'écran d'accueil : l'appareil ne doit pas effacer les jeux pour faire de la place.
    if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
      navigator.storage?.persist?.().catch(() => undefined);
  };
  if (document.readyState === 'complete') commencer();
  else window.addEventListener('load', commencer);
}

/** Les pages (« /pop/ »…) qui s'ouvriront sans Internet sur cet appareil. */
export async function pagesGardees(pages: readonly string[]): Promise<Set<string>> {
  try {
    const trouvees = await Promise.all(
      pages.map(async (p) => ((await caches.match(p, { ignoreVary: true })) ? p : null)),
    );
    return new Set(trouvees.filter((p) => p !== null));
  } catch {
    return new Set();
  }
}

/** Prévient quand un jeu de plus est gardé, ou quand le réseau part ou revient. Rend l'arrêt. */
export function suivreHorsLigne(change: () => void): () => void {
  const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  const recu = (e: MessageEvent): void => {
    if ((e.data as { type?: unknown } | null)?.type === 'garde') change();
  };
  sw?.addEventListener('message', recu);
  // addEventListener seul n'ouvre pas la boîte (contrairement à onmessage).
  sw?.startMessages();
  window.addEventListener('online', change);
  window.addEventListener('offline', change);
  return () => {
    sw?.removeEventListener('message', recu);
    window.removeEventListener('online', change);
    window.removeEventListener('offline', change);
  };
}
