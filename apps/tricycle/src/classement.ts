import { ClassementAmis, astuceAmis, type OngletAmis } from '@foliii/navigateur';
import type { LigneClassementJeu } from '@foliii/protocol';
import { adresse } from './images';
import { RANGS } from './textes';

export const astuce = (lignes: readonly LigneClassementJeu[], onglet: OngletAmis): string =>
  astuceAmis(RANGS, lignes, onglet);

/** Le classement entre amis : trois boîtes de popcorn, puis la liste. */
export class Classement extends ClassementAmis {
  constructor(ecran: HTMLElement) {
    super(ecran, RANGS, `<img src="${adresse('etoile')}" alt="" />`, true);
  }
}
