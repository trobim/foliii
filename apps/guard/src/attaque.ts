import type { NomImage } from './images';
import { ATTAQUANTS, ATTAQUE, type Attaquant, type Partie } from './regles';
import { ATTAQUES, NOMS_ATTAQUANTS } from './textes';

/** La barre du haut quand on pose ses attaquants : les points qui restent, les cartes, « Envoyer ». */
export class BarreAttaque {
  private ecrit = '';

  constructor(
    private readonly compteur: HTMLElement,
    private readonly cartes: HTMLElement,
    private readonly envoyer: HTMLButtonElement,
    private readonly image: (nom: NomImage) => string,
  ) {}

  ouvrir(): void {
    this.ecrit = '';
    this.compteur.innerHTML = '<b></b> <span></span>';
    this.cartes.className = '';
    this.cartes.innerHTML = ATTAQUANTS.map(
      (q) => `<button type="button" class="carte" data-attaquant="${q}"
        aria-label="${ATTAQUES.prix(NOMS_ATTAQUANTS[q], ATTAQUE.prix[q])}">${this.image(q)}<b>${ATTAQUE.prix[q]}</b></button>`,
    ).join('');
  }
  peindre(reste: number, choix: Attaquant | null, vide: boolean): void {
    const etat = `${reste}|${choix}|${vide}`;
    if (etat === this.ecrit) return;
    this.ecrit = etat;
    this.compteur.querySelector('b')!.textContent = String(reste);
    this.compteur.querySelector('span')!.textContent = ATTAQUES.points(reste);
    this.envoyer.disabled = vide;
    for (const c of this.cartes.querySelectorAll<HTMLElement>('[data-attaquant]')) {
      const q = c.dataset.attaquant as Attaquant;
      c.classList.toggle('cher', reste < ATTAQUE.prix[q]);
      c.setAttribute('aria-pressed', String(choix === q));
    }
  }
}

/** Une défense finie, dont la réponse n'est pas encore partie : on ne la rejoue pas. */
export interface Defense {
  /** Qui a défendu : une tablette se partage entre frères et sœurs. */
  joueur: string | null;
  ami: string;
  numero: number;
  gestes: Partie['gestes'];
  foin: number;
}
const CLE = 'popcorn-guard.defense';
type Memoire = Pick<Storage, 'getItem' | 'setItem'>;

export function garderDefense(memoire: Memoire, defense: Defense): Defense {
  try {
    memoire.setItem(CLE, JSON.stringify(defense));
  } catch {
    // Plus de place sur l'appareil : elle reste en mémoire le temps d'attaquer.
  }
  return defense;
}
/** La mienne contre ce défi, si elle attend encore. */
export function lireDefense(
  memoire: Memoire,
  joueur: string | null,
  ami: string,
  numero: number,
): Defense | null {
  try {
    const d = JSON.parse(memoire.getItem(CLE) || 'null') as Defense | null;
    const mienne = d?.joueur === joueur && d.ami === ami && d.numero === numero;
    return mienne && Array.isArray(d.gestes) ? d : null;
  } catch {
    return null;
  }
}
export const oublierDefense = (memoire: Memoire): void => memoire.setItem(CLE, '');
