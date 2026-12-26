import { classer } from '@foliii/navigateur';
import type { LigneClassementSteam } from '@foliii/protocol';
import { adresse, type NomImage } from './images';
import type { GenreZombie } from './regles';
import { RANGS } from './textes';

export type Onglet = 'semaine' | 'toujours';
type Lignes = readonly LigneClassementSteam[];

/** La phrase du bas : où j'en suis, ou ce qui manque. */
export function astuce(lignes: Lignes, onglet: Onglet): string {
  const rangs = classer(lignes, (l) => l[onglet]);
  const moi = rangs.find((r) => r.moi);
  if (!moi) return RANGS.absent;
  if (lignes.length === 1) return RANGS.seul;
  const devant = rangs.filter((r) => r.points > moi.points).at(-1);
  return devant ? RANGS.doubler(devant.points - moi.points + 1, devant.pseudo) : RANGS.premier;
}

/** Moi, c'est Popcorn ; à chaque copain son légume, le même dans les deux onglets. */
const TETES: readonly GenreZombie[] = ['tomate', 'carotte', 'oignon', 'patate', 'aubergine'];
function teteDe({ pseudo, moi }: { pseudo: string; moi: boolean }, lignes: Lignes): NomImage {
  if (moi) return 'popcorn-face-1';
  const copains = lignes.filter((l) => !l.moi).map((l) => l.pseudo);
  return TETES[copains.sort().indexOf(pseudo) % TETES.length]!;
}

const element = <K extends keyof HTMLElementTagNameMap>(nom: K, classe: string, texte = '') => {
  const e = document.createElement(nom);
  e.className = classe;
  // Les pseudos sont écrits par des joueurs : jamais de HTML.
  e.textContent = texte;
  return e;
};
const dessin = (nom: NomImage, classe: string): HTMLImageElement => {
  const img = element('img', classe);
  img.src = adresse(nom);
  img.alt = '';
  return img;
};

/** Le classement entre amis : trois boîtes de popcorn, puis la liste. */
export class Classement {
  private lignes: Lignes | 'attente' | 'panne' = 'attente';
  private onglet: Onglet = 'semaine';
  private visite = 0;

  constructor(private readonly ecran: HTMLElement) {
    ecran.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-onglet]');
      if (!b) return;
      this.onglet = b.dataset.onglet as Onglet;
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
    const { ecran, lignes, onglet } = this;
    for (const b of ecran.querySelectorAll<HTMLElement>('[data-onglet]'))
      b.setAttribute('aria-pressed', String(b.dataset.onglet === onglet));
    const pretes = typeof lignes === 'string' ? [] : lignes;
    const rangs = classer(pretes, (l) => l[onglet]);
    const ligne = (r: (typeof rangs)[number]) => {
      const li = element('li', r.moi ? 'moi' : '');
      const total = element('span', 'total', String(r.points));
      const numero = element('span', 'rang');
      numero.append(element('b', '', String(r.rang)));
      total.prepend(dessin('prix', ''));
      li.append(
        numero,
        dessin(teteDe(r, pretes), 'tete'),
        element('span', 'pseudo', r.pseudo),
        total,
      );
      return li;
    };
    ecran.querySelector('#podium')!.replaceChildren(...rangs.slice(0, 3).map(ligne));
    const suite = ecran.querySelector<HTMLElement>('#suite')!;
    suite.replaceChildren(...rangs.slice(3).map(ligne));
    suite.hidden = rangs.length <= 3;
    suite.querySelector('.moi')?.scrollIntoView({ block: 'nearest' });
    ecran.querySelector('#astuce')!.textContent =
      typeof lignes === 'string' ? RANGS[lignes] : astuce(lignes, onglet);
  }
}
