import {
  ClassementMachineSchema,
  NIVEAUX_MACHINE_MAX,
  ProgressionMachineSchema,
  type LigneClassementMachine,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from '@foliii/navigateur/compte';

/** Sans compte, la progression reste sur l'appareil. */
const cle = (joueurId: string | null): string =>
  joueurId ? `popcorn-machine.finis.${joueurId}` : 'popcorn-machine.finis';

/**
 * Combien de niveaux le joueur a gagnés. Tout s'écrit d'abord sur l'appareil (le jeu n'attend
 * jamais le réseau), puis part dans le compte. Le plus loin des deux a toujours raison.
 */
export class Compte {
  finis: number;
  /** Prévient l'écran quand un autre appareil est allé plus loin. */
  change: () => void = () => undefined;
  readonly joueurId: string | null;
  /** Ce que le serveur sait, la dernière fois qu'il a répondu ; null : pas encore. */
  private connus: number | null = null;
  private readonly serveur: ServeurJoueur;
  private file: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
  ) {
    this.serveur = new ServeurJoueur(stockage, leFetch, '/api/machine');
    this.joueurId = this.serveur.joueurId;
    this.finis = this.lire(this.joueurId);
    if (!this.joueurId) return;
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const sansCompte = this.lire(null);
    if (sansCompte > 0) {
      this.finis = Math.max(this.finis, sansCompte);
      this.ecrire(this.joueurId, this.finis);
      this.ecrire(null, 0);
    }
  }

  /** Le niveau `n` est gagné. */
  noter(n: number): void {
    if (n <= this.finis) return;
    this.finis = Math.min(n, NIVEAUX_MACHINE_MAX);
    this.ecrire(this.joueurId, this.finis);
    void this.synchroniser(false);
  }

  /** Envoie ce qui attend ; avec `demander`, relit aussi le compte. false : injoignable. */
  synchroniser(demander = true): Promise<boolean> {
    if (!this.joueurId) return Promise.resolve(false);
    // Un seul échange à la fois, dans l'ordre.
    const suite = this.file.then(async () => {
      if (demander || this.connus === null)
        if (!this.recevoir(await this.serveur.appel('GET', 'moi'))) return false;
      if (this.finis === this.connus) return true;
      const { finis } = this;
      return this.recevoir(await this.serveur.appel('PUT', 'progression', { finis }));
    });
    this.file = suite;
    return suite;
  }

  /** Moi et mes amis, une fois mes derniers niveaux partis ; null : injoignable. */
  async classement(): Promise<LigneClassementMachine[] | null> {
    await this.synchroniser(false);
    const r = await this.serveur.appel('GET', 'classement');
    return r?.statut === 200
      ? (ClassementMachineSchema.safeParse(r.json).data?.lignes ?? null)
      : null;
  }

  private recevoir(r: Reponse): boolean {
    const lu = r?.statut === 200 ? ProgressionMachineSchema.safeParse(r.json).data : undefined;
    if (!lu) return false;
    this.connus = lu.finis;
    if (lu.finis > this.finis) {
      this.finis = lu.finis;
      this.ecrire(this.joueurId, this.finis);
      this.change();
    }
    return true;
  }

  private lire(joueurId: string | null): number {
    const lu = ProgressionMachineSchema.safeParse({
      finis: Number(this.stockage.getItem(cle(joueurId))),
    });
    return lu.data?.finis ?? 0;
  }
  private ecrire(joueurId: string | null, finis: number): void {
    try {
      this.stockage.setItem(cle(joueurId), String(finis));
    } catch {
      // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
    }
  }
}
