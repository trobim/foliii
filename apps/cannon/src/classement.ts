import { classer } from '@foliii/navigateur';
import type { LigneClassementCannon } from '@foliii/protocol';
import { adresse } from './images';
import { etoile } from './ecrans';
import { HEROS, type Heros } from './regles';
import { RANGS } from './textes';

export type Onglet = 'semaine' | 'toujours';
type Lignes = readonly LigneClassementCannon[];

/** La phrase du bas : où j'en suis, ou ce qui manque. */
export function astuce(lignes: Lignes, onglet: Onglet): string {
  const rangs = classer(lignes, (l) => l[onglet]);
  const moi = rangs.find((r) => r.moi);
  if (!moi) return RANGS.absent;
  if (lignes.length === 1) return RANGS.seul;
  const devant = rangs.filter((r) => r.points > moi.points).at(-1);
  return devant ? RANGS.doubler(devant.points - moi.points + 1, devant.pseudo) : RANGS.premier;
}

/** Moi, c'est Popcorn ; à chaque copain le sien, le même dans les deux onglets. */
function herosDe({ pseudo, moi }: { pseudo: string; moi: boolean }, lignes: Lignes): Heros {
  if (moi) return 'popcorn';
  return herosDuCopain(
    pseudo,
    lignes.filter((l) => !l.moi).map((l) => l.pseudo),
  );
}
/** Le même dans le classement et dans les duels. */
export function herosDuCopain(pseudo: string, copains: readonly string[]): Heros {
  const autres = HEROS.filter((h) => h !== 'popcorn');
  return autres[[...copains].sort().indexOf(pseudo) % autres.length]!;
}

export const element = <K extends keyof HTMLElementTagNameMap>(
  nom: K,
  classe: string,
  texte = '',
) => {
  const e = document.createElement(nom);
  e.className = classe;
  // Les pseudos sont écrits par des joueurs : jamais de HTML.
  e.textContent = texte;
  return e;
};
export const dessin = (nom: Parameters<typeof adresse>[0], classe: string): HTMLImageElement => {
  const img = element('img', classe);
  img.src = adresse(nom);
  img.alt = '';
  return img;
};

/** Le classement entre amis : trois tours, puis la liste. */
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
      total.insertAdjacentHTML('afterbegin', etoile(true));
      li.append(
        element('span', 'rang', String(r.rang)),
        dessin(`heros/grand-${herosDe(r, pretes)}-joie`, 'cochon'),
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
