import { adresse, DECORS } from '../images';
import { mondeDe, NIVEAUX_PAR_MONDE, type Monde, type Progression } from '../regles';
import { MONDES_NOMS } from '../textes';

/** Hauteur d'un niveau sur le chemin, et niveaux montrés autour du joueur. */
const PAS = 112;
const DEVANT = 9;
const DERRIERE = 14;
/** Un peu de sol sous le premier niveau : les boutons du bas ne le cachent pas. */
const SOL = 300;
const COULEURS: Readonly<Record<Monde, string>> = {
  jardin: '#b9d67c',
  neige: '#e9f2f8',
  volcan: '#eab08f',
  jungle: '#93c98a',
  espace: '#b3a8e0',
};

/** Le chemin serpente : écart au centre, de -1 à 1. */
const ecart = (n: number): number => Math.sin(n * 0.9) * 0.62;

/**
 * Le chemin sans fin, dessiné de bas en haut. Seuls les niveaux proches existent dans la page ;
 * en redescendant, on en ajoute (`plusBas`).
 */
export class Carte {
  private debut = 1;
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
        if (reste < PAS && this.debut > 1) {
          this.debut = Math.max(1, this.debut - DERRIERE);
          this.dessiner();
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
    this.debut = Math.max(1, p.niveau - DERRIERE);
    this.dessiner();
    const ici = this.etages.querySelector<HTMLElement>('.ici');
    if (ici) this.boite.scrollTop = ici.offsetTop - this.boite.clientHeight * 0.46;
  }

  private dessiner(): void {
    const { p, debut } = this;
    if (!p) return;
    const fin = p.niveau + DEVANT;
    const n = fin - debut + 1;
    const haut = (numero: number) => (fin - numero + 0.5) * PAS;
    const x = (numero: number) => 50 + ecart(numero) * 34;

    // Le sol change de couleur en douceur d'un monde à l'autre.
    const arrets: string[] = [];
    for (let k = fin; k >= debut; k--) {
      const c = COULEURS[mondeDe(k)];
      arrets.push(`${c} ${((fin - k + 0.25) * PAS).toFixed(0)}px`);
      arrets.push(`${c} ${((fin - k + 0.75) * PAS).toFixed(0)}px`);
    }
    const points: string[] = [];
    for (let k = fin + 1; k >= debut - 2; k -= 0.25)
      points.push(`${x(k).toFixed(2)},${haut(k).toFixed(0)}`);
    const trait = (classe: string) => `<polyline class="${classe}" points="${points.join(' ')}"/>`;

    let html = `<svg class="sentier" viewBox="0 0 100 ${n * PAS + SOL}" preserveAspectRatio="none" aria-hidden="true">${trait('bord')}${trait('sable')}</svg>`;
    for (let k = fin; k >= debut; k--) {
      const monde = mondeDe(k);
      const cote = ecart(k) > 0 ? 1 : -1;
      const decors = DECORS[monde];
      const decor = (rang: number, gauche: number, taille: number, dy: number) =>
        `<img class="decor" src="${adresse(decors[rang % decors.length]!)}" alt="" data-x="${gauche}" data-y="${haut(k) + dy}" data-t="${taille}" />`;
      if (k % 2 === 0) html += decor(k / 2, 50 - cote * 33, 92, 0);
      if (k % 3 === 0) html += decor(k, 50 + cote * 43, 64, -46);
      if ((k - 1) % NIVEAUX_PAR_MONDE === 0)
        html += `<p class="monde pastille" data-x="50" data-y="${haut(k) + PAS / 2}">${MONDES_NOMS[monde]}</p>`;
      const graines = p.graines[k - 1] ?? 0;
      const ici = k === p.niveau;
      const nom = graines
        ? `Niveau ${k}, ${graines} graine${graines > 1 ? 's' : ''} sur 3`
        : `Niveau ${k}`;
      html += `<button type="button" class="pierre${ici ? ' ici' : ''}" data-niveau="${k}" data-x="${x(k)}" data-y="${haut(k)}" aria-label="${nom}"${k > p.niveau ? ' disabled' : ''}>${
        ici ? `<img class="heros" src="${adresse('popcorn')}" alt="" />` : ''
      }<span>${k}</span>${
        graines
          ? `<span class="graines" aria-hidden="true">${[1, 2, 3]
              .map(
                (g) =>
                  `<img src="${adresse('graine')}" alt=""${g > graines ? ' class="vide"' : ''} />`,
              )
              .join('')}</span>`
          : ''
      }</button>`;
    }
    this.etages.innerHTML = html;
    // La page interdit les styles écrits dans le HTML (CSP) : les places passent par le script.
    this.etages.style.height = `${n * PAS + SOL}px`;
    this.etages.style.background = `linear-gradient(180deg, ${arrets.join(', ')})`;
    for (const e of this.etages.querySelectorAll<HTMLElement>('[data-x]')) {
      e.style.left = `${e.dataset.x}%`;
      e.style.top = `${e.dataset.y}px`;
      if (e.dataset.t) e.style.width = `${e.dataset.t}px`;
    }
  }
}
