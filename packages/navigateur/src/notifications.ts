/**
 * Recevoir les notifications de Foliii sur cet appareil (docs/decisions/0016-notifications.md). Le
 * navigateur donne une adresse à l'appareil ; le serveur y écrit, et sw.js affiche.
 */

/** Le service worker n'est pas encore là (toute première visite) : on renonce après ce délai. */
const PATIENCE_MS = 10_000;

/** Faux sur un iPhone tant que Foliii n'est pas sur l'écran d'accueil. */
export const notificationsPossibles = (): boolean =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function gestionnaire(): Promise<PushManager> {
  const pret = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((fini) => setTimeout(() => fini(null), PATIENCE_MS)),
  ]);
  if (!pret) throw new Error('service worker absent');
  return pret.pushManager;
}

const enOctets = (cle: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(cle.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/**
 * L'abonnement de l'appareil à nos clés, créé s'il le faut. L'appareil doit déjà avoir dit oui
 * (`Notification.requestPermission`, tout de suite dans le geste du joueur : Safari l'exige).
 */
export async function abonner(cle: string): Promise<PushSubscriptionJSON> {
  const push = await gestionnaire();
  const voulue = enOctets(cle);
  let abonnement = await push.getSubscription();
  const sienne = abonnement?.options.applicationServerKey;
  if (sienne && String(new Uint8Array(sienne)) !== String(voulue)) {
    await abonnement!.unsubscribe();
    abonnement = null;
  }
  abonnement ??= await push.subscribe({ userVisibleOnly: true, applicationServerKey: voulue });
  return abonnement.toJSON();
}

/** Plus aucune notification sur cet appareil. Rend l'adresse à oublier, s'il y en avait une. */
export async function desabonner(): Promise<string | null> {
  const page = await navigator.serviceWorker.getRegistration();
  const abonnement = await page?.pushManager.getSubscription();
  if (!abonnement) return null;
  await abonnement.unsubscribe();
  return abonnement.endpoint;
}
