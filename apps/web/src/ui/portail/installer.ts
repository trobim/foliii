/**
 * Mettre Foliii sur son téléphone, sa tablette ou son ordinateur, après un compte créé depuis une
 * invitation. Chrome et Edge laissent la page proposer l'installation (`beforeinstallprompt`) ;
 * Safari, non : on montre les gestes.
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

/** `mac` : Safari sur un Mac ; `ordinateur` : Chrome, Edge ; `favori` : un navigateur qui n'installe pas. */
export type Appareil = 'iphone' | 'ipad' | 'android' | 'tablette' | 'mac' | 'ordinateur' | 'favori';

/** Un iPad se présente comme un Mac, et une tablette Android comme un ordinateur Linux : les doigts les trahissent. */
export function appareilDe(agent: string, doigts: number): Appareil {
  if (/iPhone|iPod/.test(agent)) return 'iphone';
  if (/iPad/.test(agent) || (/Macintosh/.test(agent) && doigts > 1)) return 'ipad';
  if (/Android/.test(agent)) return /Mobile/.test(agent) ? 'android' : 'tablette';
  if (/X11; Linux/.test(agent) && doigts > 1) return 'tablette';
  if (/Chrome/.test(agent) && !/OPR/.test(agent)) return 'ordinateur';
  // « Ajouter au Dock » existe depuis Safari 17.
  const safari = /Macintosh.*Version\/(\d+).*Safari/.exec(agent);
  return safari && Number(safari[1]) >= 17 ? 'mac' : 'favori';
}

/** L'appareil à équiper ; null si Foliii y est déjà installé. */
export function appareilAEquiper(): Appareil | null {
  if (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return null;
  return appareilDe(navigator.userAgent, navigator.maxTouchPoints);
}
