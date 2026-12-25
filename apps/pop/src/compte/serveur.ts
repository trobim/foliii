import {
  ClassementPopSchema,
  EtatPopSchema,
  JoueurSchema,
  RafraichirReponseSchema,
  SessionSchema,
  type EtatPop,
  type LigneClassementPop,
  type ProgressionPop,
  type Session,
} from '@foliii/protocol';

/**
 * Le compte Foliii ouvert sur la page des jeux (même site, même stockage que la ferme, voir
 * apps/web/src/ui/compte.ts). Le jeu le lit et y range seulement les jetons rafraîchis, comme
 * Popcorn Metal (apps/metal/src/parties/serveur.ts).
 */
const CLE_COMPTE = 'foliii.compte.v1';
const DELAI_MS = 8000;

export type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
type Reponse = { statut: number; json: unknown } | null;

function lireCompte(stockage: Stockage) {
  try {
    const brut = JSON.parse(stockage.getItem(CLE_COMPTE) ?? 'null') as Record<string, unknown>;
    const session = SessionSchema.safeParse(brut?.session);
    const joueur = JoueurSchema.safeParse(brut?.joueur);
    if (!session.success || !joueur.success) return null;
    return { brut, session: session.data, joueurId: joueur.data.id };
  } catch {
    return null;
  }
}

/** L'API, pour un seul joueur : s'il change en route, plus rien ne part. null : injoignable. */
export class Serveur {
  readonly joueurId: string | null;

  constructor(
    private readonly stockage: Stockage,
    private readonly leFetch: typeof fetch,
  ) {
    this.joueurId = lireCompte(stockage)?.joueurId ?? null;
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

  private session(): Session | null {
    const compte = lireCompte(this.stockage);
    return compte && compte.joueurId === this.joueurId ? compte.session : null;
  }

  private async appel(methode: string, quoi: string, corps?: unknown): Promise<Reponse> {
    const session = this.session();
    if (!session) return null;
    const demander = (s: Session) => this.brut(`/api/pop/${quoi}`, methode, corps, s);
    const r = await demander(session);
    if (r?.statut !== 401) return r;
    const neuve = await this.rafraichir(session);
    return neuve && demander(neuve);
  }

  private async rafraichir(vieille: Session): Promise<Session | null> {
    // Un autre onglet (la ferme) l'a peut-être déjà fait : un jeton ne se rafraîchit qu'une fois.
    const actuelle = this.session();
    if (actuelle && actuelle.accessToken !== vieille.accessToken) return actuelle;
    const corps = { refreshToken: vieille.refreshToken };
    const r = await this.brut('/api/compte/rafraichir', 'POST', corps, null);
    const lu = r?.statut === 200 ? RafraichirReponseSchema.safeParse(r.json) : null;
    const compte = lireCompte(this.stockage);
    if (!lu?.success || compte?.joueurId !== this.joueurId) return null;
    // Reconnecté entre-temps dans un autre onglet : sa session, plus neuve, est la bonne.
    if (compte.session.refreshToken !== vieille.refreshToken) return compte.session;
    try {
      this.stockage.setItem(
        CLE_COMPTE,
        JSON.stringify({ ...compte.brut, session: lu.data.session }),
      );
    } catch {
      // Stockage refusé : la session vaut pour cette visite.
    }
    return lu.data.session;
  }

  private async brut(
    chemin: string,
    method: string,
    corps: unknown,
    session: Session | null,
  ): Promise<Reponse> {
    try {
      const r = await this.leFetch(chemin, {
        method,
        headers: {
          ...(corps === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
        },
        body: corps === undefined ? null : JSON.stringify(corps),
        signal: AbortSignal.timeout(DELAI_MS),
        // La page peut se fermer juste après une victoire.
        keepalive: true,
      });
      return { statut: r.status, json: await r.json().catch(() => null) };
    } catch {
      return null;
    }
  }
}
