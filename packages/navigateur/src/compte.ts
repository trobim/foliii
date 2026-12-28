import {
  JoueurSchema,
  RafraichirReponseSchema,
  SessionSchema,
  avatarDe,
  type Avatar,
  type Session,
} from '@foliii/protocol';

/**
 * Le compte Foliii ouvert sur la page des jeux (même site, même stockage pour tous les jeux, voir
 * apps/web/src/ui/compte.ts). Un jeu le lit et y range seulement les jetons rafraîchis.
 */
const CLE_COMPTE = 'foliii.compte.v1';
const DELAI_MS = 8000;

export type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
export type Reponse = { statut: number; json: unknown } | null;

/** Le compte gardé sur cet appareil, `null` sans session. */
export function lireCompte(stockage: Stockage) {
  try {
    const brut = JSON.parse(stockage.getItem(CLE_COMPTE) ?? 'null') as Record<string, unknown>;
    const session = SessionSchema.safeParse(brut?.session);
    const joueur = JoueurSchema.safeParse(brut?.joueur);
    if (!session.success || !joueur.success) return null;
    return { brut, session: session.data, joueurId: joueur.data.id, joueur: joueur.data };
  } catch {
    return null;
  }
}

/** Son avatar, `null` sans compte. */
export function avatarDuJoueur(stockage: Stockage): Avatar | null {
  const compte = lireCompte(stockage);
  return compte && avatarDe(compte.joueur);
}

/** De quoi appeler l'API pour un joueur ; la ferme a la sienne (apps/web/src/ui/api.ts). */
export interface Serveur {
  readonly joueurId: string | null;
  appel(methode: string, quoi: string, corps?: unknown): Promise<Reponse>;
}

/** L'API, pour un seul joueur : s'il change en route, plus rien ne part. null : injoignable. */
export class ServeurJoueur implements Serveur {
  readonly joueurId: string | null;

  constructor(
    private readonly stockage: Stockage,
    private readonly leFetch: typeof fetch,
    /** Début de l'adresse, comme `/api/pop`. */
    private readonly racine: string,
  ) {
    this.joueurId = lireCompte(stockage)?.joueurId ?? null;
  }

  async appel(methode: string, quoi: string, corps?: unknown): Promise<Reponse> {
    const session = this.session();
    if (!session) return null;
    const demander = (s: Session) => this.brut(`${this.racine}/${quoi}`, methode, corps, s);
    const r = await demander(session);
    if (r?.statut !== 401) return r;
    const neuve = await this.rafraichir(session);
    return neuve && demander(neuve);
  }

  private session(): Session | null {
    const compte = lireCompte(this.stockage);
    return compte && compte.joueurId === this.joueurId ? compte.session : null;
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
