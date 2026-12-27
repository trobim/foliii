import { ClassementAmis, astuceAmis, type OngletAmis } from '@foliii/navigateur';
import type { LigneClassementMachine } from '@foliii/protocol';
import { adresse } from './images';
import { MOTS, RANGS } from './textes';

type Lignes = readonly LigneClassementMachine[];

export const astuce = (lignes: Lignes, onglet: OngletAmis): string =>
  astuceAmis(RANGS, lignes, onglet);

export const HTML_CLASSEMENT = `<div class="onglets" role="group" aria-label="${MOTS.classement}">
<button type="button" data-onglet="semaine">${MOTS.semaine}</button>
<button type="button" data-onglet="toujours">${MOTS.toujours}</button></div>
<ol class="podium"></ol><ol class="suite" tabindex="0" aria-label="${MOTS.suite}"></ol>
<p class="astuce" role="status"></p>`;

/** Remplit la fenêtre du classement entre amis : trois boîtes de popcorn, puis la liste. */
export const montrerClassement = (
  ou: HTMLElement,
  lire: () => Promise<Lignes | null>,
): Promise<void> =>
  new ClassementAmis(ou, RANGS, `<img src="${adresse('popcorn')}" alt="" />`, true).montrer(lire);
