import {
  EtatPopSchema,
  fusionnerPop,
  pointsPop,
  PuzzlePopSchema,
  SCORE_POP_MAX,
  type EtatPop,
  type LigneClassementPop,
} from '@foliii/protocol';
import { DEBUT, noter, relire, type Partie, type Progression } from '../regles';
import type { Stockage } from '@foliii/navigateur/compte';
import { Serveur } from './serveur';

const cleProgression = (joueurId: string | null): string =>
  `popcorn-pop.progression.${joueurId ?? 'appareil'}`;

/**
 * Ce que le joueur a gagné. Tout s'écrit d'abord sur l'appareil (le jeu n'attend jamais le
 * réseau), puis part dans le compte. Sans compte, la progression reste sur l'appareil et les
 * cadeaux du jour, que seul le serveur donne, n'existent pas.
 */
export class Compte {
  progression: Progression;
  /** Le dernier état reçu du serveur. */
  etat: EtatPop | null = null;
  /** Prévient l'écran quand quelque chose arrive du serveur. */
  change: () => void = () => undefined;
  /** Un score de puzzle qui n'est pas encore arrivé. */
  private puzzleEnAttente: { jour: string; score: number } | null = null;
  /** La réserve annoncée pour un goûter dont on n'a pas encore la réponse. */
  private gouterDemande: number | null = null;
  private readonly serveur: Serveur;
  private file: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly stockage: Stockage,
    leFetch: typeof fetch,
  ) {
    this.serveur = new Serveur(stockage, leFetch);
    const { joueurId } = this.serveur;
    this.progression = relire(stockage.getItem(cleProgression(joueurId)));
    if (!joueurId) return;
    // Ce qui a été joué ici sans compte rejoint le premier compte qui s'y connecte.
    const sansCompte = relire(stockage.getItem(cleProgression(null)));
    if (sansCompte !== DEBUT) {
      this.progression = fusionnerPop(this.progression, sansCompte);
      this.ecrire(cleProgression(joueurId), this.progression);
      this.ecrire(cleProgression(null), DEBUT);
    }
    try {
      const lu = Object(JSON.parse(stockage.getItem(this.cleJour) ?? '{}')) as {
        etat?: unknown;
        puzzle?: unknown;
      };
      this.etat = EtatPopSchema.safeParse(lu.etat).data ?? null;
      this.puzzleEnAttente = PuzzlePopSchema.safeParse(lu.puzzle).data ?? null;
    } catch {
      // Illisible : le serveur le redira.
    }
  }

  get joueurId(): string | null {
    return this.serveur.joueurId;
  }
  get connecte(): boolean {
    return this.serveur.joueurId !== null;
  }
  get points(): number {
    return pointsPop(this.progression) + (this.etat?.bonus ?? 0);
  }

  /** Une partie de la carte finie. */
  noter(partie: Partie): void {
    this.progression = noter(this.progression, partie);
    this.garder();
    void this.synchroniser(false);
  }
  /** Un puzzle gagné. */
  noterPuzzle(jour: string, score: number): void {
    const avant = this.puzzleEnAttente;
    const mieux = Math.min(score, SCORE_POP_MAX);
    if (avant?.jour !== jour || avant.score < mieux) this.puzzleEnAttente = { jour, score: mieux };
    this.garder();
    void this.synchroniser(false);
  }

  /** Envoie ce qui attend ; avec `relire`, demande aussi l'état du jour. false : injoignable. */
  synchroniser(relire = true): Promise<boolean> {
    return this.enFile(async () => {
      if (relire && !this.recevoir(await this.serveur.lire())) return false;
      const { puzzleEnAttente: puzzle, progression, etat } = this;
      if (puzzle) {
        if (!this.recevoir(await this.serveur.noterPuzzle(puzzle.jour, puzzle.score))) return false;
        // Un meilleur score a pu arriver pendant l'envoi.
        if (this.puzzleEnAttente === puzzle) this.puzzleEnAttente = null;
        this.garder();
      }
      const connue = etat?.progression ?? DEBUT;
      // Un échec seul ne vaut pas un envoi.
      const pareil = JSON.stringify([connue.graines, connue.scores]);
      if (JSON.stringify([progression.graines, progression.scores]) === pareil) return true;
      return this.recevoir(await this.serveur.ranger(progression));
    });
  }
  ouvrirLoto(): Promise<boolean> {
    return this.enFile(async () => this.recevoir(await this.serveur.ouvrirLoto()));
  }
  /** Un réessai redemande le même goûter : si la réponse s'était perdue, il n'est mangé qu'une fois. */
  async mangerGouter(): Promise<'mange' | 'refuse' | 'panne'> {
    const reserve = (this.gouterDemande ??= this.etat?.gouters ?? 0);
    if (reserve === 0) this.gouterDemande = null;
    let issue: 'mange' | 'refuse' | 'panne' = reserve ? 'panne' : 'refuse';
    if (reserve)
      await this.enFile(async () => {
        const r = await this.serveur.mangerGouter(reserve);
        if (r !== null) this.gouterDemande = null;
        if (r === 'refuse') issue = r;
        else if (this.recevoir(r)) issue = 'mange';
        return issue === 'mange';
      });
    // Mangé sur un autre appareil : on relit ce qu'il reste vraiment.
    if (issue === 'refuse') await this.synchroniser();
    return issue;
  }
  /** Le meilleur score connu à ce puzzle, arrivé au serveur ou pas encore. */
  puzzleDe(jour: string): number {
    const { etat, puzzleEnAttente: p } = this;
    return Math.max(etat?.jour === jour ? etat.puzzle : 0, p?.jour === jour ? p.score : 0);
  }
  /** Moi et mes amis, une fois mes derniers points partis ; null : injoignable. */
  async classement(): Promise<LigneClassementPop[] | null> {
    await this.synchroniser(false);
    return this.serveur.classement();
  }

  /** Un seul échange à la fois, dans l'ordre. */
  private enFile(quoi: () => Promise<boolean>): Promise<boolean> {
    if (!this.connecte) return Promise.resolve(false);
    const suite = this.file.then(quoi, quoi);
    this.file = suite;
    return suite;
  }

  private recevoir(etat: EtatPop | null): boolean {
    if (!etat) return false;
    this.etat = etat;
    // Le joueur a pu gagner un niveau pendant l'échange : on garde le meilleur des deux.
    if (etat.progression) this.progression = fusionnerPop(this.progression, etat.progression);
    this.garder();
    this.change();
    return true;
  }

  private get cleJour(): string {
    return `popcorn-pop.jour.${this.serveur.joueurId}`;
  }
  private garder(): void {
    this.ecrire(cleProgression(this.serveur.joueurId), this.progression);
    if (this.connecte) this.ecrire(this.cleJour, { etat: this.etat, puzzle: this.puzzleEnAttente });
  }
  private ecrire(cle: string, quoi: unknown): void {
    try {
      this.stockage.setItem(cle, JSON.stringify(quoi));
    } catch {
      // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
    }
  }
}
