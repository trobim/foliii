import {
  CadeauJourSchema,
  ClassementMetalSchema,
  ConflitMetalSchema,
  EnregistrerPartieMetalReponseSchema,
  JoueurSchema,
  PartiesMetalSchema,
  RafraichirReponseSchema,
  SessionSchema,
  type LigneClassementMetal,
  type PartieMetal,
  type PartieMetalServeur,
  type Session,
} from '@foliii/protocol';

/**
 * Le compte Foliii ouvert sur la page des jeux (même site, même stockage que la ferme, voir
 * apps/web/src/ui/compte.ts). Metal le lit et y range seulement les jetons rafraîchis.
 */
const CLE_COMPTE = 'foliii.compte.v1';
const DELAI_MS = 8000;

export type Stockage = Pick<Storage, 'getItem' | 'setItem'>;
export type Envoi =
  | { etat: 'ok'; revision: number }
  | { etat: 'conflit'; actuelle: PartieMetalServeur | null }
  | { etat: 'panne' };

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

/** Les parties sur le serveur, pour un seul joueur : s'il change en route, plus rien ne part. */
export class Serveur {
  readonly joueurId: string | null;
  /** La session ne vaut plus rien : le joueur doit repasser par la page des jeux. */
  sessionFinie = false;

  constructor(
    private readonly stockage: Stockage,
    private readonly leFetch: typeof fetch,
  ) {
    this.joueurId = lireCompte(stockage)?.joueurId ?? null;
  }

  /** null : pas de réponse utilisable (hors ligne, session finie, panne). */
  async lire(): Promise<PartieMetalServeur[] | null> {
    const r = await this.appel('GET', '');
    const lu = r?.statut === 200 ? PartiesMetalSchema.safeParse(r.json) : null;
    return lu?.success ? lu.data.parties : null;
  }

  async enregistrer(emplacement: number, partie: PartieMetal, revision: number): Promise<Envoi> {
    const r = await this.appel('PUT', `/${emplacement}`, { partie, revision });
    const lu = r?.statut === 200 ? EnregistrerPartieMetalReponseSchema.safeParse(r.json) : null;
    if (lu?.success) return { etat: 'ok', revision: lu.data.revision };
    return this.echec(r);
  }

  async effacer(emplacement: number, revision: number): Promise<Envoi> {
    const r = await this.appel('DELETE', `/${emplacement}?revision=${revision}`);
    return r?.statut === 200 ? { etat: 'ok', revision: 0 } : this.echec(r);
  }

  /** Moi et mes amis avec leurs records ; null : pas de réponse utilisable. */
  async classement(): Promise<LigneClassementMetal[] | null> {
    const r = await this.appel('GET', '', undefined, 'metal/classement');
    const lu = r?.statut === 200 ? ClassementMetalSchema.safeParse(r.json) : null;
    return lu?.success ? lu.data.lignes : null;
  }

  /** Combien de cadeaux du jour le joueur a ouverts sur la page des jeux ; null : pas de réponse. */
  async cadeaux(): Promise<number | null> {
    const r = await this.appel('GET', '', undefined, 'cadeau-jour');
    const lu = r?.statut === 200 ? CadeauJourSchema.safeParse(r.json) : null;
    return lu?.success ? lu.data.numero : null;
  }

  private echec(r: { statut: number; json: unknown } | null): Envoi {
    const lu = r?.statut === 409 ? ConflitMetalSchema.safeParse(r.json) : null;
    return lu?.success ? { etat: 'conflit', actuelle: lu.data.actuelle } : { etat: 'panne' };
  }

  private session(): Session | null {
    const compte = lireCompte(this.stockage);
    return compte && compte.joueurId === this.joueurId ? compte.session : null;
  }

  private async appel(methode: string, fin: string, corps?: unknown, quoi = 'metal/parties') {
    const session = this.session();
    this.sessionFinie = !session;
    if (!session) return null;
    const demander = (s: Session) => this.brut(`/api/${quoi}${fin}`, methode, corps, s);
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
    if (r?.statut === 401) this.sessionFinie = true;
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
  ): Promise<{ statut: number; json: unknown } | null> {
    try {
      const r = await this.leFetch(chemin, {
        method,
        headers: {
          ...(corps === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(session ? { Authorization: `Bearer ${session.accessToken}` } : {}),
        },
        body: corps === undefined ? null : JSON.stringify(corps),
        signal: AbortSignal.timeout(DELAI_MS),
        // Toujours : la page peut se fermer juste après (moins de 1 Ko, le navigateur accepte).
        keepalive: true,
      });
      return { statut: r.status, json: await r.json().catch(() => null) };
    } catch {
      return null;
    }
  }
}
