import { FLEURS_PAR_BOUQUET, type EtatPop, type GainPop } from '@foliii/protocol';
import { adresse } from '../images';
import { LOTO, MOTS } from '../textes';

const GRAINS = 9;
const nombre = new Intl.NumberFormat('fr-FR');
const image = (nom: Parameters<typeof adresse>[0], classe = '') =>
  `<img src="${adresse(nom)}" alt="" class="${classe}" />`;

/** « +2 000 » et, s'il y en a, le sachet de goûters. */
export const htmlGain = (g: GainPop): string =>
  `<span>+${nombre.format(g.points)}</span>${
    g.gouters
      ? `<span class="sachet" role="img" aria-label="${MOTS.gouters(g.gouters)}">${image('gouter')}×${g.gouters}</span>`
      : ''
  }`;

export interface EcouteLoto {
  /** Demande le lot au serveur ; null : injoignable (`encore` retouche le même grain). */
  ouvrir(encore: () => void): Promise<EtatPop | null>;
  /** Un grain vient d'éclater. */
  pop(etat: EtatPop): void;
}

/** La marmite aux neuf grains : on en touche un, il éclate. */
export class Loto {
  private occupe = false;
  private readonly grains: HTMLElement;

  constructor(
    private readonly ecran: HTMLElement,
    private readonly ecoute: EcouteLoto,
  ) {
    this.grains = ecran.querySelector('#grains')!;
    this.grains.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (b) void this.choisir(b);
    });
  }

  montrer(etat: EtatPop): void {
    this.occupe = false;
    this.ecran.classList.remove('fini');
    this.grains.innerHTML = Array.from(
      { length: GRAINS },
      (_, i) =>
        `<button type="button" aria-label="${LOTO.grain(i + 1)}">${image('grain-ferme')}</button>`,
    ).join('');
    // Déjà ouvert aujourd'hui : on revoit son cadeau, au milieu de la marmite.
    if (etat.loto) this.eclater(this.grains.children[4] as HTMLButtonElement, etat);
    else {
      this.gain.hidden = true;
      this.dire(LOTO.choisis);
      this.fleurir(etat.fleurs % FLEURS_PAR_BOUQUET);
    }
  }

  private get gain(): HTMLElement {
    return this.ecran.querySelector('#gain')!;
  }
  private dire(texte: string): void {
    this.ecran.querySelector('#loto-phrase')!.textContent = texte;
  }

  private async choisir(b: HTMLButtonElement): Promise<void> {
    if (this.occupe) return;
    this.occupe = true;
    b.classList.add('chauffe');
    // Le grain tremble au moins un instant, même si le serveur répond tout de suite.
    const [etat] = await Promise.all([
      this.ecoute.ouvrir(() => void this.choisir(b)),
      new Promise((fait) => setTimeout(fait, 700)),
    ]);
    b.classList.remove('chauffe');
    this.occupe = false;
    if (!etat?.loto) return;
    this.eclater(b, etat);
    this.dire(etat.loto.dore ? LOTO.dore : etat.loto.gain.gouters ? LOTO.gouter : LOTO.gagne);
    this.ecoute.pop(etat);
  }

  private eclater(b: HTMLButtonElement, etat: EtatPop): void {
    const { loto, fleurs } = etat;
    if (!loto) return;
    for (const g of this.grains.children) (g as HTMLButtonElement).disabled = true;
    b.classList.add('pop');
    b.innerHTML = image(loto.dore ? 'grain-or' : 'grain-pop');
    this.gain.innerHTML = htmlGain(loto.gain);
    this.gain.hidden = false;
    // Un seul grain par jour : les autres s'en vont, il ne reste que « OK » à toucher.
    this.ecran.classList.add('fini');
    this.ecran.querySelector<HTMLButtonElement>('#loto-ok')!.focus();
    this.dire(LOTO.demain);
    // La guirlande finie reste pleine jusqu'à demain.
    this.fleurir(loto.bouquet ? FLEURS_PAR_BOUQUET : fleurs % FLEURS_PAR_BOUQUET);
  }

  private fleurir(n: number): void {
    const g = this.ecran.querySelector('#guirlande')!;
    g.setAttribute('aria-label', LOTO.guirlande(n, FLEURS_PAR_BOUQUET));
    g.innerHTML = Array.from({ length: FLEURS_PAR_BOUQUET }, (_, i) => {
      if (i === FLEURS_PAR_BOUQUET - 1) return image('cadeau', i < n ? 'gagne' : 'attend');
      return image(i >= n ? 'pousse' : i % 2 ? 'fleur-blanche' : 'fleur-rose');
    }).join('');
  }
}
