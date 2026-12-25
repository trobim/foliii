import { t } from '@foliii/langues';
import { adresse, paysage, VOLANTS } from '../images';
import { mondeDe, NIVEAUX_PAR_MONDE, type Monde, type Progression } from '../regles';

/**
 * Où passe le sentier de chaque paysage à la hauteur de ses dix niveaux, de bas en haut, en part de
 * la largeur. Les paysages suivent tous le même guide, sauf le jardin.
 */
const SENTIER = [0.63, 0.7, 0.62, 0.45, 0.32, 0.32, 0.45, 0.62, 0.7, 0.63];
const SENTIERS: Partial<Record<Monde, readonly number[]>> = {
  jardin: [0.42, 0.53, 0.56, 0.42, 0.42, 0.62, 0.62, 0.57, 0.73, 0.65],
};
/** Premier niveau et pas d'un niveau à l'autre, en part de la hauteur du paysage. */
const [BAS, PAS] = [0.075, 0.0944];
/** Dès cette largeur, chaque paysage a ses côtés peints : ils vont d'un bord à l'autre (style.css). */
const LARGE = 901;
/** Les nuages du bas du chemin, et leurs reflets sur un écran large. */
const NUAGES = ['', 'avant', 'apres']
  .map((c) => `<img class="${c}" src="${adresse('nuages')}" alt="" />`)
  .join('');

/** La terre d'un niveau : le numéro du paysage, depuis le début du chemin. */
const terreDe = (niveau: number): number => Math.floor((niveau - 1) / NIVEAUX_PAR_MONDE);

/**
 * Le chemin sans fin, de bas en haut : la terre en cours, la suivante derrière un voile, et la
 * précédente. En redescendant, on ajoute les autres.
 */
export class Carte {
  private debut = 0;
  private p: Progression | null = null;

  constructor(
    private readonly boite: HTMLElement,
    private readonly etages: HTMLElement,
    choisir: (numero: number) => void,
  ) {
    etages.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('[data-niveau]');
      if (b) choisir(Number(b.dataset.niveau));
    });
    boite.addEventListener(
      'scroll',
      () => {
        const reste = boite.scrollHeight - boite.scrollTop - boite.clientHeight;
        if (reste < boite.clientHeight && this.debut > 0) {
          this.debut--;
          // On ajoute sans toucher au reste : pas de clignotement sous le doigt.
          const socle = etages.querySelector('.socle')!;
          socle.insertAdjacentHTML('beforebegin', this.terre(this.debut, this.p!));
          this.placer(socle.previousElementSibling!);
        }
      },
      { passive: true },
    );
  }

  /** Le niveau en cours, tel qu'il est dessiné. */
  get niveau(): number {
    return this.p?.niveau ?? 0;
  }

  /** À appeler quand l'écran est visible : le niveau en cours arrive au milieu. */
  montrer(p: Progression): void {
    this.p = p;
    this.debut = Math.max(0, terreDe(p.niveau) - 1);
    this.dessiner();
    const ici = this.etages.querySelector('.ici')!.getBoundingClientRect();
    const boite = this.boite.getBoundingClientRect();
    this.boite.scrollTop += ici.top + ici.height / 2 - boite.top - boite.height * 0.48;
  }

  private dessiner(): void {
    const { p, debut } = this;
    if (!p) return;
    const fin = terreDe(p.niveau) + 1;
    let html = '<div class="ciel"></div>';
    for (let t = fin; t >= debut; t--) html += this.terre(t, p);
    this.etages.innerHTML = `${html}<div class="socle"></div>`;
    this.placer(this.etages);
  }

  /** La page interdit les styles écrits dans le HTML (CSP) : les places passent par le script. */
  private placer(dans: Element): void {
    for (const e of dans.querySelectorAll<HTMLElement>('[data-x]')) {
      e.style.left = `${e.dataset.x}%`;
      e.style.bottom = `${e.dataset.y}%`;
    }
  }

  private terre(t: number, p: Progression): string {
    const premier = t * NIVEAUX_PAR_MONDE + 1;
    const monde = mondeDe(premier);
    const sentier = SENTIERS[monde] ?? SENTIER;
    let html = `<section class="terre">
      <picture>
        <source media="(min-width: ${LARGE}px)" srcset="${paysage(`${monde}-large`)}" />
        <img class="paysage" src="${paysage(monde)}" alt="" decoding="async" />
      </picture>`;
    if (premier > p.niveau) html += '<div class="voile"></div>';
    html += VOLANTS[monde].map((v) => `<img class="volant" src="${adresse(v)}" alt="" />`).join('');
    // Du haut vers le bas : le plus proche se dessine par-dessus.
    for (let k = NIVEAUX_PAR_MONDE - 1; k >= 0; k--) {
      const x = sentier[k]! * 100;
      html += this.pierre(premier + k, p, x, (BAS + k * PAS) * 100);
    }
    // Les paysages se fondent l'un dans l'autre ; des nuages, seulement tout en bas du chemin.
    const nuages = t === 0 ? NUAGES : '';
    return `${html}${nuages && `<div class="gue">${nuages}</div>`}</section>`;
  }

  private pierre(k: number, p: Progression, x: number, y: number): string {
    const graines = p.graines[k - 1] ?? 0;
    const ici = k === p.niveau;
    const nom = graines
      ? t('Niveau {k}, {n} {n|graine|graines} sur 3', { k, n: graines })
      : t('Niveau {n}', { n: k });
    const recolte = [1, 2, 3]
      .map((g) => `<img src="${adresse('graine')}" alt=""${g > graines ? ' class="vide"' : ''} />`)
      .join('');
    return `<button type="button" class="pierre${ici ? ' ici' : ''}" data-niveau="${k}" data-x="${x}" data-y="${y}" aria-label="${nom}"${k > p.niveau ? ' disabled' : ''}>${
      ici ? `<img class="heros" src="${adresse('popcorn')}" alt="" />` : ''
    }<span>${k}</span>${
      graines ? `<span class="graines" aria-hidden="true">${recolte}</span>` : ''
    }</button>`;
  }
}
