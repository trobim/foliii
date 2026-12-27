import {
  ClassementJeuSchema,
  lireEtatJeu,
  type JeuGarde,
  type LigneClassementJeu,
  type Sauvegarde,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from './compte';

/** Ce que chaque jeu dit de sa sauvegarde sur l'appareil. */
export interface SauvegardeAppareil<P> {
  jeu: JeuGarde;
  sauvegarde: Sauvegarde<P>;
  /** Où elle est rangée ; sans compte, `quoi` vaut « appareil ». */
  cle: (quoi: string) => string;
  /** Un joueur qui commence. */
  vide: P;
  /** Rend `vide` lui-même s'il n'y a rien de lisible. */
  lire: (brut: string | null) => P;
}

/**
 * Ce que le joueur a gagné dans un jeu à niveaux. Tout s'écrit d'abord sur l'appareil (le jeu
 * n'attend jamais le réseau), puis part dans le compte. Sans compte, la progression reste sur
 * l'appareil. Chaque jeu en fait sa classe `Compte`, avec ses façons de noter un niveau.
 */
export abstract class CompteJeu<P> {
  /** Prévient l'écran quand un autre appareil est allé plus loin. */
  change: () => void = () => undefined;
  readonly joueurId: string | null;
  protected garde: P;
  /** La progression du serveur, la dernière fois qu'il a répondu ; null : pas encore. */
  private connue: P | null = null;
  protected readonly serveur: ServeurJoueur;
  private file: Promise<unknown> = Promise.resolve();

  constructor(
    protected readonly stockage: Stockage,
    leFetch: typeof fetch,
    private readonly appareil: SauvegardeAppareil<P>,
  ) {
    const { jeu, lire, vide, sauvegarde } = appareil;
    this.serveur = new ServeurJoueur(stockage, leFetch, `/api/${jeu}`);
    this.joueurId = this.serveur.joueurId;
    this.garde = lire(stockage.getItem(this.cle(this.joueurId)));
    if (!this.joueurId) return;
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const sansCompte = lire(stockage.getItem(this.cle(null)));
    if (sansCompte === vide) return;
    this.garde = this.garde === vide ? sansCompte : sauvegarde.fusionner(sansCompte, this.garde);
    // Pas de place pour l'écrire : on n'efface rien, la prochaine ouverture recommencera.
    if (this.ecrire(this.joueurId, this.garde)) this.ecrire(null, vide);
  }

  /** Envoie ce qui attend ; avec `demander`, relit aussi le compte. false : injoignable. */
  synchroniser(demander = true): Promise<boolean> {
    if (!this.joueurId) return Promise.resolve(false);
    // Un seul échange à la fois, dans l'ordre.
    const suite = this.file.then(async () => {
      if ((demander || !this.connue) && !this.recevoir(await this.serveur.appel('GET', 'moi')))
        return false;
      // Rien de neuf : rien à envoyer.
      if (this.connue && this.pareil(this.garde, this.connue)) return true;
      const progression = this.garde;
      const r = await this.serveur.appel('PUT', 'progression', { progression });
      if (r?.statut === 200) this.envoyee(progression);
      return this.recevoir(r);
    });
    this.file = suite;
    return suite;
  }

  /** Moi et mes amis, une fois mes derniers niveaux partis ; null : injoignable. */
  async classement(): Promise<LigneClassementJeu[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'classement');
    return r?.statut === 200 ? (ClassementJeuSchema.safeParse(r.json).data?.lignes ?? null) : null;
  }

  /** Écrit la progression ; `envoyer` : elle part aussi dans le compte. */
  protected ranger(p: P, envoyer = true): void {
    this.garde = p;
    this.ecrire(this.joueurId, p);
    if (envoyer) void this.synchroniser(false);
  }

  /** Vrai : pas de quoi envoyer, ni prévenir l'écran. */
  protected pareil(a: P, b: P): boolean {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  /** Le joueur a pu gagner un niveau pendant l'échange : on garde le meilleur des deux. */
  protected rapprocher(connue: P, ici: P): P {
    return this.appareil.sauvegarde.fusionner(connue, ici);
  }
  /** Appelé quand cette progression est arrivée dans le compte. */
  protected envoyee(p: P): void {
    void p;
  }

  protected cle(joueurId: string | null): string {
    return this.appareil.cle(joueurId ?? 'appareil');
  }

  private recevoir(r: Reponse): boolean {
    const lu = r?.statut === 200 ? lireEtatJeu(this.appareil.sauvegarde, r.json) : null;
    if (!lu) return false;
    this.connue = lu.progression ?? this.appareil.vide;
    const avant = this.garde;
    this.garde = this.rapprocher(this.connue, avant);
    this.ecrire(this.joueurId, this.garde);
    if (!this.pareil(this.garde, avant)) this.change();
    return true;
  }

  private ecrire(joueurId: string | null, p: P): boolean {
    try {
      this.stockage.setItem(this.cle(joueurId), JSON.stringify(p));
      return true;
    } catch {
      // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
      return false;
    }
  }
}
