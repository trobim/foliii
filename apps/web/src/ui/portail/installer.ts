/**
 * Mettre Foliii sur l'écran d'accueil, après un compte créé depuis une invitation. Android laisse
 * la page proposer l'installation (`beforeinstallprompt`) ; un iPhone, non : on montre les gestes.
 */
interface Proposition extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let proposition: Proposition | null = null;
const abonnes = new Set<() => void>();
const poser = (p: Proposition | null) => {
  proposition = p;
  for (const prevenir of abonnes) prevenir();
};

/** À appeler tout de suite : le navigateur ne propose qu'une fois, parfois avant l'écran. */
export function guetterInstallation(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    poser(e as Proposition);
  });
}

export const peutInstaller = (): boolean => proposition !== null;
export function suivreInstallation(prevenir: () => void): () => void {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
}

/** Ouvre la fenêtre du téléphone ; vrai si le joueur a dit oui. Elle ne sert qu'une fois. */
export async function installerFoliii(): Promise<boolean> {
  const p = proposition;
  if (!p) return false;
  poser(null);
  await p.prompt();
  return (await p.userChoice).outcome === 'accepted';
}

export type Appareil = 'iphone' | 'ipad' | 'android';

/** Un iPad se présente comme un Mac, mais un Mac n'a pas d'écran tactile. null : un ordinateur. */
export function appareilDe(agent: string, doigts: number): Appareil | null {
  if (/iPhone|iPod/.test(agent)) return 'iphone';
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && doigts > 1)) return 'ipad';
  return /Android/.test(agent) ? 'android' : null;
}

/** L'appareil à équiper ; null sur un ordinateur, ou si Foliii est déjà sur l'écran d'accueil. */
export function appareilAEquiper(): Appareil | null {
  if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return null;
  return appareilDe(navigator.userAgent, navigator.maxTouchPoints);
}
