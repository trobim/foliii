import { classer } from '@foliii/navigateur';
import type { LigneClassementMachine } from '@foliii/protocol';
import { adresse } from './images';
import { MOTS, RANGS } from './textes';

export type Onglet = 'semaine' | 'toujours';
type Lignes = readonly LigneClassementMachine[];

/** La phrase du bas : où j'en suis, ou ce qui manque. */
export function astuce(lignes: Lignes, onglet: Onglet): string {
  const rangs = classer(lignes, (l) => l[onglet]);
  const moi = rangs.find((r) => r.moi);
  if (!moi) return RANGS.absent;
  if (lignes.length === 1) return RANGS.seul;
  const devant = rangs.filter((r) => r.points > moi.points).at(-1);
  return devant ? RANGS.doubler(devant.points - moi.points + 1, devant.pseudo) : RANGS.premier;
}

/** Une tête par joueur, la même dans les deux onglets ; les cinq premières sont différentes. */
const TETES = ['joie', 'grain-rouge', 'jaune', 'grain-bleu', 'popcorn'] as const;
const teteDe = (pseudo: string, lignes: Lignes): string =>
  TETES[
    lignes
      .map((l) => l.pseudo)
      .sort()
      .indexOf(pseudo) % TETES.length
  ]!;

const element = <K extends keyof HTMLElementTagNameMap>(nom: K, classe: string, texte = '') => {
  const e = document.createElement(nom);
  e.className = classe;
  // Les pseudos sont écrits par des joueurs : jamais de HTML.
  e.textContent = texte;
  return e;
};
const dessin = (nom: string, classe: string): HTMLImageElement => {
  const img = element('img', classe);
  img.src = adresse(nom);
  img.alt = '';
  return img;
};

export const HTML_CLASSEMENT = `<div class="onglets" role="group" aria-label="${MOTS.classement}">
<button type="button" data-onglet="semaine">${MOTS.semaine}</button>
<button type="button" data-onglet="toujours">${MOTS.toujours}</button></div>
<ol class="podium"></ol><ol class="suite" tabindex="0" aria-label="${MOTS.suite}"></ol>
<p class="astuce" role="status"></p>`;

/** Remplit la fenêtre du classement entre amis : trois boîtes de popcorn, puis la liste. */
export async function montrerClassement(
  ou: HTMLElement,
  lire: () => Promise<Lignes | null>,
): Promise<void> {
  let etat: Lignes | 'attente' | 'panne' = 'attente';
  let onglet: Onglet = 'semaine';
  const boutons = [...ou.querySelectorAll<HTMLElement>('[data-onglet]')];
  const dessiner = (): void => {
    for (const b of boutons) b.setAttribute('aria-pressed', String(b.dataset.onglet === onglet));
    const lignes = typeof etat === 'string' ? [] : etat;
    const rangs = classer(lignes, (l) => l[onglet]);
    const ligne = (r: (typeof rangs)[number]): HTMLElement => {
      const li = element('li', r.moi ? 'moi' : '');
      const rang = element('span', 'rang');
      rang.append(element('b', '', String(r.rang)));
      const total = element('span', 'total', String(r.points));
      total.prepend(dessin('popcorn', ''));
      const tete = dessin(teteDe(r.pseudo, lignes), 'tete');
      li.append(rang, tete, element('span', 'pseudo', r.pseudo), total);
      return li;
    };
    ou.querySelector('.podium')!.replaceChildren(...rangs.slice(0, 3).map(ligne));
    const suite = ou.querySelector<HTMLElement>('.suite')!;
    suite.replaceChildren(...rangs.slice(3).map(ligne));
    suite.hidden = rangs.length <= 3;
    suite.querySelector('.moi')?.scrollIntoView({ block: 'nearest' });
    ou.querySelector('.astuce')!.textContent =
      typeof etat === 'string' ? RANGS[etat] : astuce(etat, onglet);
  };
  for (const b of boutons)
    b.addEventListener('click', () => {
      onglet = b.dataset.onglet as Onglet;
      dessiner();
    });
  dessiner();
  etat = (await lire()) ?? 'panne';
  dessiner();
}
