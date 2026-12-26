import {
  ClassementTricycleSchema,
  EtatTricycleSchema,
  fusionnerTricycle,
  type LigneClassementTricycle,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from '@foliii/navigateur/compte';
import { lire, noter, VIDE, type Progression } from './regles';

const cle = (joueurId: string | null): string =>
  `popcorn-tricycle.progression.${joueurId ?? 'appareil'}`;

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
    this.serveur = new ServeurJoueur(stockage, leFetch, '/api/tricycle');
    this.joueurId = this.serveur.joueurId;
    this.progression = lire(stockage.getItem(cle(this.joueurId)));
    if (!this.joueurId) return;
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const sansCompte = lire(stockage.getItem(cle(null)));
    if (sansCompte !== VIDE) {
      this.progression = fusionnerTricycle(this.progression, sansCompte);
      this.ecrire(this.joueurId, this.progression);
      this.ecrire(null, VIDE);
    }
  }

  /** Un niveau gagné, avec 1 à 3 étoiles. */
  noter(numero: number, etoiles: number): void {
    const avant = this.progression;
    this.progression = noter(avant, numero, etoiles);
    if (this.progression === avant) return;
    this.ecrire(this.joueurId, this.progression);
    void this.synchroniser(false);
  }

  /** Envoie ce qui attend ; avec `demander`, relit aussi le compte. false : injoignable. */
  synchroniser(demander = true): Promise<boolean> {
    if (!this.joueurId) return Promise.resolve(false);
    // Un seul échange à la fois, dans l'ordre.
    const suite = this.file.then(async () => {
      if ((demander || !this.connue) && !this.recevoir(await this.serveur.appel('GET', 'moi')))
        return false;
      // Rien de neuf : rien à envoyer.
      if (this.progression.etoiles.join() === this.connue?.etoiles.join()) return true;
      const { progression } = this;
      return this.recevoir(await this.serveur.appel('PUT', 'progression', { progression }));
    });
    this.file = suite;
    return suite;
  }

  /** Moi et mes amis, une fois mes derniers niveaux partis ; null : injoignable. */
  async classement(): Promise<LigneClassementTricycle[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'classement');
    return r?.statut === 200
      ? (ClassementTricycleSchema.safeParse(r.json).data?.lignes ?? null)
      : null;
  }

  private recevoir(r: Reponse): boolean {
    const lu = r?.statut === 200 ? EtatTricycleSchema.safeParse(r.json).data : undefined;
    if (!lu) return false;
    this.connue = lu.progression ?? VIDE;
    const avant = this.progression;
    // Le joueur a pu gagner un niveau pendant l'échange : on garde le meilleur des deux.
    this.progression = fusionnerTricycle(avant, this.connue);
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
