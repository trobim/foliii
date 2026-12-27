import { ClassementAmis, astuceAmis, type OngletAmis } from '@foliii/navigateur';
import type { LigneClassementJeu } from '@foliii/protocol';
import { adresse } from './images';
import { RANGS } from './textes';

export const astuce = (lignes: readonly LigneClassementJeu[], onglet: OngletAmis): string =>
  astuceAmis(RANGS, lignes, onglet);

/** Le classement entre amis : trois tas de foin, puis la liste. */
export class Classement extends ClassementAmis {
  constructor(ecran: HTMLElement) {
    super(ecran, RANGS, `<img src="${adresse('grain')}" alt="" />`);
  }
}
