import { SAUVEGARDE_GUARD } from '@foliii/protocol';
import type { Stockage } from '@foliii/navigateur/compte';
import { CompteJeu } from '@foliii/navigateur/compteJeu';
import { DEBUT, noter, relire, type Partie, type Progression } from './regles';

/** Ce que le joueur a gagné, sur l'appareil et dans son compte. */
export class Compte extends CompteJeu<Progression> {
  constructor(stockage: Stockage, leFetch: typeof fetch) {
    super(stockage, leFetch, {
      jeu: 'guard',
      sauvegarde: SAUVEGARDE_GUARD,
      cle: (quoi) => `popcorn-guard.progression.${quoi}`,
      vide: DEBUT,
      lire: relire,
    });
  }

  get progression(): Progression {
    return this.garde;
  }

  /** Une partie finie. */
  noter(partie: Partie): void {
    this.ranger(noter(this.garde, partie), partie.fin === 'gagne');
  }

  /** Un échec seul ne vaut pas un envoi. */
  protected override pareil(a: Progression, b: Progression): boolean {
    return a.etoiles.join() === b.etoiles.join();
  }
}
