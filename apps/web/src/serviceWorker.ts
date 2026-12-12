/**
 * Jeu léger : installe le service worker (public/sw.js) qui garde le code, les modèles 3D et
 * les sons sur l'appareil. Seulement sur le site publié (pas en développement ni dans les tests
 * Vitest), et jamais bloquant : sans lui, le jeu marche comme avant.
 */
export function installerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
