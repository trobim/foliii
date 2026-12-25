import {
  ClassementGuardSchema,
  EtatGuardSchema,
  fusionnerGuard,
  type LigneClassementGuard,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from '@foliii/navigateur/compte';
import { DEBUT, noter, relire, type Partie, type Progression } from './regles';

const cle = (joueurId: string | null): string =>
  `popcorn-guard.progression.${joueurId ?? 'appareil'}`;

/**
 * Ce que le joueur a gagné. Tout s'écrit d'abord sur l'appareil (le jeu n'attend jamais le
 * réseau), puis part dans le compte. Sans compte, la progression reste sur l'appareil.
 */
export class Compte {
  progression: Progression;
  /** Prévient l'écran quand un autre appareil est allé plus loin. */
  change: () => void = () => undefined;
  readonly joueurId: string | null;
  /** La progression du serveur, la dernière fois qu'il a répondu ; null : pas encore. */
  private connue: Progression | null = null;
  private readonly serveur: ServeurJoueur;
  private file: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
  ) {
    this.serveur = new ServeurJoueur(stockage, leFetch, '/api/guard');
    this.joueurId = this.serveur.joueurId;
    this.progression = relire(stockage.getItem(cle(this.joueurId)));
    if (!this.joueurId) return;
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const sansCompte = relire(stockage.getItem(cle(null)));
    if (sansCompte !== DEBUT) {
      this.progression = fusionnerGuard(this.progression, sansCompte);
      this.ecrire(this.joueurId, this.progression);
      this.ecrire(null, DEBUT);
    }
  }

  /** Une partie finie. */
  noter(partie: Partie): void {
    this.progression = noter(this.progression, partie);
    this.ecrire(this.joueurId, this.progression);
    if (partie.fin === 'gagne') void this.synchroniser(false);
  }

  /** Envoie ce qui attend ; avec `demander`, relit aussi le compte. false : injoignable. */
  synchroniser(demander = true): Promise<boolean> {
    if (!this.joueurId) return Promise.resolve(false);
    // Un seul échange à la fois, dans l'ordre.
    const suite = this.file.then(async () => {
      if ((demander || !this.connue) && !this.recevoir(await this.serveur.appel('GET', 'moi')))
        return false;
      // Un échec seul ne vaut pas un envoi.
      if (this.progression.etoiles.join() === this.connue?.etoiles.join()) return true;
      const { progression } = this;
      return this.recevoir(await this.serveur.appel('PUT', 'progression', { progression }));
    });
    this.file = suite;
    return suite;
  }

  /** Moi et mes amis, une fois mes derniers niveaux partis ; null : injoignable. */
  async classement(): Promise<LigneClassementGuard[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'classement');
    return r?.statut === 200
      ? (ClassementGuardSchema.safeParse(r.json).data?.lignes ?? null)
      : null;
  }

  private recevoir(r: Reponse): boolean {
    const lu = r?.statut === 200 ? EtatGuardSchema.safeParse(r.json).data : undefined;
    if (!lu) return false;
    this.connue = lu.progression ?? DEBUT;
    const avant = this.progression;
    // Le joueur a pu gagner un niveau pendant l'échange : on garde le meilleur des deux.
    this.progression = fusionnerGuard(avant, this.connue);
    this.ecrire(this.joueurId, this.progression);
    if (this.progression.etoiles.join() !== avant.etoiles.join()) this.change();
    return true;
  }

  private ecrire(joueurId: string | null, p: Progression): void {
    try {
      this.stockage.setItem(cle(joueurId), JSON.stringify(p));
    } catch {
      // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
    }
  }
}
