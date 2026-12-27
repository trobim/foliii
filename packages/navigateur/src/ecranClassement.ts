import type { LigneClassementJeu } from '@foliii/protocol';
import { imageAvatar } from './avatar';
import { classer } from './classement';

export type OngletAmis = 'semaine' | 'toujours';
type Lignes = readonly LigneClassementJeu[];

/** Les phrases du bas de l'écran, avec les mots du jeu. */
export interface MotsClassement {
  attente: string;
  panne: string;
  seul: string;
  absent: string;
  premier: string;
  doubler: (n: number, pseudo: string) => string;
}

/** La phrase du bas : où j'en suis, ou ce qui manque. */
export function astuceAmis(mots: MotsClassement, lignes: Lignes, onglet: OngletAmis): string {
  const rangs = classer(lignes, (l) => l[onglet]);
  const moi = rangs.find((r) => r.moi);
  if (!moi) return mots.absent;
  if (lignes.length === 1) return mots.seul;
  const devant = rangs.filter((r) => r.points > moi.points).at(-1);
  return devant ? mots.doubler(devant.points - moi.points + 1, devant.pseudo) : mots.premier;
}

/** Un élément et son texte. Les pseudos sont écrits par des joueurs : jamais de HTML. */
export const element = <K extends keyof HTMLElementTagNameMap>(
  nom: K,
  classe: string,
  texte = '',
): HTMLElementTagNameMap[K] => {
  const e = document.createElement(nom);
  e.className = classe;
  e.textContent = texte;
  return e;
};

/** Le classement entre amis d'un jeu à niveaux : le podium, la liste, puis une phrase. */
export class ClassementAmis {
  private lignes: Lignes | 'attente' | 'panne' = 'attente';
  private onglet: OngletAmis = 'semaine';
  private visite = 0;

  constructor(
    private readonly ecran: HTMLElement,
    private readonly mots: MotsClassement,
    /** Le dessin de ce qu'on compte, en HTML. */
    private readonly gain: string,
    /** Le numéro du rang, écrit sur une pastille dessinée par le jeu. */
    private readonly pastille = false,
  ) {
    ecran.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-onglet]');
      if (!b) return;
      this.onglet = b.dataset.onglet as OngletAmis;
      this.dessiner();
    });
  }

  async montrer(lire: () => Promise<Lignes | null>): Promise<void> {
    const visite = ++this.visite;
    this.lignes = 'attente';
    this.onglet = 'semaine';
    this.dessiner();
    const lignes = (await lire()) ?? 'panne';
    // Fermé puis rouvert entre-temps : seule la dernière demande compte.
    if (visite !== this.visite) return;
    this.lignes = lignes;
    this.dessiner();
  }

  private dessiner(): void {
    const { ecran, lignes, onglet, mots } = this;
    for (const b of ecran.querySelectorAll<HTMLElement>('[data-onglet]'))
      b.setAttribute('aria-pressed', String(b.dataset.onglet === onglet));
    const pretes = typeof lignes === 'string' ? [] : lignes;
    const rangs = classer(pretes, (l) => l[onglet]);
    const ligne = (r: (typeof rangs)[number]) => {
      const li = element('li', r.moi ? 'moi' : '');
      const numero = element('span', 'rang', this.pastille ? '' : String(r.rang));
      if (this.pastille) numero.append(element('b', '', String(r.rang)));
      const total = element('span', 'total', String(r.points));
      total.insertAdjacentHTML('afterbegin', this.gain);
      li.append(
        numero,
        imageAvatar(r.avatar, 'avatar'),
        element('span', 'pseudo', r.pseudo),
        total,
      );
      return li;
    };
    ecran.querySelector('#podium, .podium')!.replaceChildren(...rangs.slice(0, 3).map(ligne));
    const suite = ecran.querySelector<HTMLElement>('#suite, .suite')!;
    suite.replaceChildren(...rangs.slice(3).map(ligne));
    suite.hidden = rangs.length <= 3;
    suite.querySelector('.moi')?.scrollIntoView({ block: 'nearest' });
    ecran.querySelector('#astuce, .astuce')!.textContent =
      typeof lignes === 'string' ? mots[lignes] : astuceAmis(mots, lignes, onglet);
  }
}
