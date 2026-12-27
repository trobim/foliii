import { SAUVEGARDE_ETOILES } from '@foliii/protocol';
import type { Stockage } from '@foliii/navigateur/compte';
import { CompteJeu } from '@foliii/navigateur/compteJeu';
import { lire, noter, VIDE, type Progression } from './regles';

/** Ce que le joueur a gagné, sur l'appareil et dans son compte. */
export class Compte extends CompteJeu<Progression> {
  constructor(stockage: Stockage, leFetch: typeof fetch) {
    super(stockage, leFetch, {
      jeu: 'tricycle',
      sauvegarde: SAUVEGARDE_ETOILES,
      cle: (quoi) => `popcorn-tricycle.progression.${quoi}`,
      vide: VIDE,
      lire,
    });
  }

  get progression(): Progression {
    return this.garde;
  }

  /** Un niveau gagné, avec 1 à 3 étoiles. */
  noter(numero: number, etoiles: number): void {
    const suite = noter(this.garde, numero, etoiles);
    if (suite !== this.garde) this.ranger(suite);
  }
}
