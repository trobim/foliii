import type { LigneClassementPop } from '@foliii/protocol';
import { adresse } from '../images';
import { COCHONS } from '../regles';
import { RANGS } from '../textes';

export type Onglet = 'semaine' | 'toujours' | 'puzzle';
const nombre = new Intl.NumberFormat('fr-FR');

export interface Rang {
  rang: number;
  pseudo: string;
  moi: boolean;
  points: number;
}

/**
 * Du plus de points au moins ; à égalité, le même rang. Qui n'a rien n'y est pas : on ne montre
 * pas un zéro à un enfant.
 */
export function classer(lignes: readonly LigneClassementPop[], onglet: Onglet): Rang[] {
  const joueurs = lignes
    .map((l) => ({ pseudo: l.pseudo, moi: l.moi, points: l[onglet] }))
    .filter((j) => j.points > 0)
    .sort((a, b) => b.points - a.points || a.pseudo.localeCompare(b.pseudo, 'fr'));
  return joueurs.map((j) => ({
    ...j,
    rang: 1 + joueurs.filter((x) => x.points > j.points).length,
  }));
}

/** La phrase du bas : où j'en suis, ou ce qui manque. */
export function astuce(lignes: readonly LigneClassementPop[], onglet: Onglet): string {
  const rangs = classer(lignes, onglet);
  const moi = rangs.find((r) => r.moi);
  if (!moi) return RANGS.absent[onglet];
  if (lignes.length === 1) return RANGS.seul;
  const devant = rangs.filter((r) => r.points > moi.points).at(-1);
  return devant
    ? RANGS.doubler(nombre.format(devant.points - moi.points + 1), devant.pseudo)
    : RANGS.premier;
}

/** Un cochon par joueur, le même dans tous les onglets ; les quatre premiers sont différents. */
const cochonDe = (pseudo: string, lignes: readonly LigneClassementPop[]) => {
  const place = lignes
    .map((l) => l.pseudo)
    .sort()
    .indexOf(pseudo);
  return COCHONS[place % COCHONS.length]!;
};

const element = <K extends keyof HTMLElementTagNameMap>(nom: K, classe: string, texte = '') => {
  const e = document.createElement(nom);
  e.className = classe;
  // Les pseudos sont écrits par des joueurs : jamais de HTML.
  e.textContent = texte;
  return e;
};

/** Le classement entre amis : trois marches, puis la liste. */
export class Classement {
  private lignes: LigneClassementPop[] | 'attente' | 'panne' = 'attente';
  private onglet: Onglet = 'semaine';

  constructor(private readonly ecran: HTMLElement) {
    ecran.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-onglet]');
      if (b) this.choisir(b.dataset.onglet as Onglet);
    });
  }

  async montrer(onglet: Onglet, lire: () => Promise<LigneClassementPop[] | null>): Promise<void> {
    this.lignes = 'attente';
    this.choisir(onglet);
    this.lignes = (await lire()) ?? 'panne';
    this.dessiner();
  }

  private choisir(onglet: Onglet): void {
    this.onglet = onglet;
    this.dessiner();
  }

  private dessiner(): void {
    const { ecran, lignes, onglet } = this;
    for (const b of ecran.querySelectorAll<HTMLElement>('[data-onglet]'))
      b.setAttribute('aria-pressed', String(b.dataset.onglet === onglet));
    const pretes = typeof lignes !== 'string';
    const rangs = pretes ? classer(lignes, onglet) : [];
    const ligne = (r: Rang) => {
      const li = element('li', r.moi ? 'moi' : '');
      const tete = element('img', 'tete');
      tete.src = adresse(cochonDe(r.pseudo, pretes ? lignes : []));
      tete.alt = '';
      li.append(
        element('span', 'rang', String(r.rang)),
        tete,
        element('span', 'pseudo', r.pseudo),
        element('span', 'total', nombre.format(r.points)),
      );
      return li;
    };
    ecran.querySelector('#marches')!.replaceChildren(...rangs.slice(0, 3).map(ligne));
    const suite = ecran.querySelector<HTMLElement>('#suite')!;
    suite.replaceChildren(...rangs.slice(3).map(ligne));
    suite.hidden = rangs.length <= 3;
    suite.querySelector('.moi')?.scrollIntoView({ block: 'nearest' });
    ecran.querySelector('#astuce')!.textContent = pretes ? astuce(lignes, onglet) : RANGS[lignes];
  }
}
