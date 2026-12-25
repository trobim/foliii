import {
  ClassementPopSchema,
  EtatPopSchema,
  type EtatPop,
  type LigneClassementPop,
  type ProgressionPop,
} from '@foliii/protocol';
import { ServeurJoueur, type Reponse, type Stockage } from '@foliii/navigateur/compte';

/** Ce que Popcorn Pop demande à l'API. null : injoignable. */
export class Serveur extends ServeurJoueur {
  constructor(stockage: Stockage, leFetch: typeof fetch) {
    super(stockage, leFetch, '/api/pop');
  }

  lire = (): Promise<EtatPop | null> => this.etat('GET', 'moi');
  ranger = (progression: ProgressionPop): Promise<EtatPop | null> =>
    this.etat('PUT', 'progression', { progression });
  ouvrirLoto = (): Promise<EtatPop | null> => this.etat('POST', 'loto');
  noterPuzzle = (jour: string, score: number): Promise<EtatPop | null> =>
    this.etat('POST', 'puzzle', { jour, score });
  /** 'refuse' : le compte n'en a pas autant que le jeu le croit. */
  async mangerGouter(reserve: number): Promise<EtatPop | 'refuse' | null> {
    const r = await this.appel('POST', 'gouter', { reserve });
    return r?.statut === 409 ? 'refuse' : this.lu(r);
  }

  async classement(): Promise<LigneClassementPop[] | null> {
    const r = await this.appel('GET', 'classement');
    return r?.statut === 200 ? (ClassementPopSchema.safeParse(r.json).data?.lignes ?? null) : null;
  }

  private async etat(methode: string, quoi: string, corps?: unknown): Promise<EtatPop | null> {
    return this.lu(await this.appel(methode, quoi, corps));
  }
  private lu(r: Reponse): EtatPop | null {
    return r?.statut === 200 ? (EtatPopSchema.safeParse(r.json).data ?? null) : null;
  }
}
