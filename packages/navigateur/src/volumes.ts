import { icone } from './icones';

/**
 * Le son et la musique se règlent pareil dans tous les jeux (demande de Fabio, 25 décembre 2026) :
 * un curseur pour la force, un interrupteur pour couper. Curseur à zéro = coupé ; rallumer remet
 * la force d'avant.
 */
export type QuoiEntendre = 'son' | 'musique';

const PAR_DEFAUT = 50;

export class Volume {
  allume: boolean;
  /** Le curseur, même coupé ; et la dernière force choisie pour de bon, doigt levé. */
  private courant: number;
  private garde: number;

  /** `cleCoupe` garde « 1 » quand c'est coupé, `cleNiveau` la force de 10 à 100. */
  constructor(
    private readonly stockage: Pick<Storage, 'getItem' | 'setItem'>,
    private readonly cleCoupe: string,
    private readonly cleNiveau: string,
  ) {
    this.allume = this.lire(cleCoupe) !== '1';
    const n = Number(this.lire(cleNiveau));
    this.courant = this.garde = n >= 1 && n <= 100 ? n : PAR_DEFAUT;
  }

  /** Ce que montre le curseur, de 0 à 100. */
  get niveau(): number {
    return this.allume ? this.courant : 0;
  }
  /** Par quoi multiplier les sons du jeu : 1 au milieu du curseur, 2 à fond, 0 coupé. */
  get force(): number {
    return this.niveau / PAR_DEFAUT;
  }
  basculer(): void {
    this.allume = !this.allume;
    this.ecrire();
  }
  regler(niveau: number): void {
    this.allume = niveau > 0;
    // À zéro, on revient à la force d'avant le glissé, pas au dernier cran traversé.
    this.courant = niveau > 0 ? Math.min(100, niveau) : this.garde;
    this.ecrire();
  }
  /** Le doigt se lève : cette force est celle que rallumer remettra. */
  fixer(): void {
    this.garde = this.courant;
  }

  // Le stockage peut être plein ou interdit : le réglage vaut alors pour cette visite.
  private lire(cle: string): string | null {
    try {
      return this.stockage.getItem(cle);
    } catch {
      return null;
    }
  }
  private ecrire(): void {
    try {
      this.stockage.setItem(this.cleCoupe, this.allume ? '0' : '1');
      this.stockage.setItem(this.cleNiveau, String(this.courant));
    } catch {
      // Rien à faire.
    }
  }
}

/** Son et musique : un curseur et un interrupteur chacun, à placer dans une fenêtre. */
export const htmlVolumes = (
  mots: Readonly<Record<QuoiEntendre, string>>,
  volumes: Readonly<Record<QuoiEntendre, Volume>>,
): string =>
  `<div class="reglages">${(['son', 'musique'] as const)
    .map((quoi) => {
      const { niveau, allume } = volumes[quoi];
      return `<div class="reglage">${icone(quoi)}<span>${mots[quoi]}</span><input type="range" min="0" max="100" step="10" data-volume="${quoi}" aria-label="${mots[quoi]}" value="${niveau}" aria-valuetext="${niveau} %" /><button type="button" role="switch" data-son="${quoi}" aria-label="${mots[quoi]}" aria-checked="${allume}"><i></i></button></div>`;
    })
    .join('')}</div>`;

/** Remet tous les curseurs et interrupteurs de `racine` à l'heure. */
export function montrerVolumes(
  racine: ParentNode,
  volumes: Readonly<Record<QuoiEntendre, Volume>>,
): void {
  for (const b of racine.querySelectorAll<HTMLElement>('[data-son]'))
    b.setAttribute('aria-checked', String(volumes[b.dataset.son as QuoiEntendre].allume));
  for (const c of racine.querySelectorAll<HTMLInputElement>('[data-volume]')) {
    const { niveau } = volumes[c.dataset.volume as QuoiEntendre];
    c.value = String(niveau);
    c.setAttribute('aria-valuetext', `${niveau} %`);
  }
}

/** Écoute les `[data-son]` (interrupteurs) et `[data-volume]` (curseurs) placés dans `racine`. */
export function brancherVolumes(
  racine: HTMLElement,
  volumes: Readonly<Record<QuoiEntendre, Volume>>,
  apres: (quoi: QuoiEntendre, fini: boolean) => void,
): void {
  racine.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-son]');
    if (!b) return;
    const quoi = b.dataset.son as QuoiEntendre;
    volumes[quoi].basculer();
    montrerVolumes(racine, volumes);
    apres(quoi, true);
  });
  // `input` pendant le glissé, `change` quand le doigt se lève.
  for (const genre of ['input', 'change'])
    racine.addEventListener(genre, (e) => {
      const c = e.target;
      if (!(c instanceof HTMLInputElement) || !c.dataset.volume) return;
      const quoi = c.dataset.volume as QuoiEntendre;
      if (genre === 'input') {
        volumes[quoi].regler(Number(c.value));
        montrerVolumes(racine, volumes);
      } else volumes[quoi].fixer();
      apres(quoi, genre === 'change');
    });
}
