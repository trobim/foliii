/**
 * Faux dépôt et fausse authentification en mémoire, pour les tests des routes.
 * Ils imitent les règles des fonctions SQL (réservation atomique, révision, limite d'avis).
 */
import type { Session } from '@foliii/protocol';
import { AuthIndisponible, type Authentification } from './auth.ts';
import { empreinte } from './codes.ts';
import { creerApp, type Deps } from './app.ts';
import type { AvisLigne, Depot, JoueurLigne } from './depot.ts';

type Invitation = {
  id: number;
  codeHash: string;
  apercu: string;
  admin: boolean;
  reserveLe: number | null;
  utilisePar: string | null;
  utiliseLe: number | null;
  expireLe: number | null;
  creeLe: number;
};

export class FauxDepot implements Depot {
  joueurs = new Map<string, JoueurLigne & { pseudoCle: string }>();
  fermes = new Map<string, { donnees: unknown; version: number; revision: number }>();
  invitations: Invitation[] = [];
  avis: (Omit<AvisLigne, 'pseudo' | 'creeLe'> & { joueurId: string; creeLe: number })[] = [];
  echecs: { id: number; pseudoCle: string; ip: string | null; le: number }[] = [];
  /** Jetons d'accès émis avant cet instant refusés, par joueur. */
  sessionsDepuis = new Map<string, number>();
  private prochaineTentative = 1;
  /** Simule un autre enfant qui prend le pseudo pendant la création. */
  volerPseudoALaCreation = false;

  constructor(private readonly horloge: () => number) {}

  async ajouterInvitation(code: string, options: { admin?: boolean; expireLe?: number } = {}) {
    const inv: Invitation = {
      id: this.invitations.length + 1,
      codeHash: await empreinte(code),
      apercu: code.slice(0, 4),
      admin: options.admin ?? false,
      reserveLe: null,
      utilisePar: null,
      utiliseLe: null,
      expireLe: options.expireLe ?? null,
      creeLe: this.horloge(),
    };
    this.invitations.push(inv);
    return inv;
  }

  async joueurParId(id: string) {
    const j = this.joueurs.get(id);
    return j
      ? {
          id: j.id,
          pseudo: j.pseudo,
          admin: j.admin,
          sessionsDepuis: this.sessionsDepuis.get(id) ?? null,
        }
      : null;
  }
  async joueurParCle(cle: string) {
    const j = [...this.joueurs.values()].find((x) => x.pseudoCle === cle);
    return j ? { id: j.id, pseudo: j.pseudo, admin: j.admin } : null;
  }
  async utiliserInvitation(codeHash: string) {
    const t = this.horloge();
    const i = this.invitations.find(
      (x) =>
        x.codeHash === codeHash &&
        x.utiliseLe === null &&
        (x.reserveLe === null || x.reserveLe < t - 10 * 60_000) &&
        (x.expireLe === null || x.expireLe > t),
    );
    if (!i) return null;
    i.reserveLe = t;
    return { id: i.id, admin: i.admin };
  }
  async libererInvitation(id: number) {
    const i = this.invitations.find((x) => x.id === id);
    if (i && i.utiliseLe === null) i.reserveLe = null;
  }
  async creerJoueur(n: Parameters<Depot['creerJoueur']>[0]) {
    const i = this.invitations.find((x) => x.id === n.invitationId);
    if (!i || i.utiliseLe !== null || i.reserveLe === null) throw new Error('non réservée');
    if (this.volerPseudoALaCreation || (await this.joueurParCle(n.pseudoCle))) {
      return 'pseudoPris' as const;
    }
    this.joueurs.set(n.id, { id: n.id, pseudo: n.pseudo, pseudoCle: n.pseudoCle, admin: i.admin });
    this.fermes.set(n.id, { donnees: structuredClone(n.ferme), version: n.version, revision: 1 });
    i.utilisePar = n.id;
    i.utiliseLe = this.horloge();
    return { admin: i.admin };
  }
  async lireFerme(id: string) {
    const f = this.fermes.get(id);
    return f ? { donnees: structuredClone(f.donnees), revision: f.revision } : null;
  }
  async enregistrerFerme(id: string, donnees: unknown, version: number, attendue: number) {
    const f = this.fermes.get(id);
    if (!f) {
      this.fermes.set(id, { donnees: structuredClone(donnees), version, revision: 1 });
      return 1;
    }
    if (f.revision !== attendue) return null;
    f.donnees = structuredClone(donnees);
    f.version = version;
    f.revision += 1;
    return f.revision;
  }
  async noterTentative(cle: string, ip: string | null, depuis: Date) {
    const t = this.horloge();
    this.echecs = this.echecs.filter((e) => e.le >= t - 86_400_000);
    const id = this.prochaineTentative++;
    this.echecs.push({ id, pseudoCle: cle, ip, le: t });
    const recents = this.echecs.filter((e) => e.le >= depuis.getTime());
    return {
      id,
      echecsPseudo: recents.filter((e) => e.pseudoCle === cle).length,
      echecsIp: ip === null ? 0 : recents.filter((e) => e.ip === ip).length,
    };
  }
  async annulerTentative(id: number) {
    this.echecs = this.echecs.filter((e) => e.id !== id);
  }
  async effacerEchecs(cle: string) {
    this.echecs = this.echecs.filter((e) => e.pseudoCle !== cle);
  }
  async refuserJetonsAnciens(joueurId: string) {
    this.sessionsDepuis.set(joueurId, this.horloge());
  }
  async ajouterAvis(joueurId: string, a: Parameters<Depot['ajouterAvis']>[1], max: number) {
    const t = this.horloge();
    const recents = this.avis.filter((x) => x.joueurId === joueurId && x.creeLe > t - 86_400_000);
    if (recents.length >= max) return false;
    this.avis.push({
      id: this.avis.length + 1,
      joueurId,
      humeur: a.humeur,
      texte: a.texte,
      ecran: a.ecran ?? null,
      version: a.version ?? null,
      lu: false,
      creeLe: t,
    });
    return true;
  }
  async creerInvitation(inv: Parameters<Depot['creerInvitation']>[0]) {
    this.invitations.push({
      id: this.invitations.length + 1,
      codeHash: inv.codeHash,
      apercu: inv.apercu,
      admin: false,
      reserveLe: null,
      utilisePar: null,
      utiliseLe: null,
      expireLe: inv.expireLe ? Date.parse(inv.expireLe) : null,
      creeLe: this.horloge(),
    });
  }
  async listerInvitations() {
    const iso = (t: number | null) => (t === null ? null : new Date(t).toISOString());
    return this.invitations.map((i) => ({
      id: i.id,
      apercu: i.apercu,
      utiliseePar: i.utilisePar ? (this.joueurs.get(i.utilisePar)?.pseudo ?? null) : null,
      reserveLe: iso(i.reserveLe),
      utiliseLe: iso(i.utiliseLe),
      expireLe: iso(i.expireLe),
      creeLe: new Date(i.creeLe).toISOString(),
    }));
  }
  async listerAvis() {
    return this.avis.map(({ joueurId, creeLe, ...a }) => ({
      ...a,
      pseudo: this.joueurs.get(joueurId)?.pseudo ?? '?',
      creeLe: new Date(creeLe).toISOString(),
    }));
  }
  async marquerAvisLu(id: number) {
    const a = this.avis.find((x) => x.id === id);
    if (a) a.lu = true;
    return !!a;
  }
}

export class FausseAuth implements Authentification {
  utilisateurs = new Map<string, { email: string; motDePasse: string }>();
  /** jeton d'accès → id et instant d'émission (ms, arrondi à la seconde comme `iat`). */
  jetons = new Map<string, { id: string; emisLe: number }>();
  /** jeton de rafraîchissement → id. */
  rafraichissements = new Map<string, string>();
  echouerCreation = false;
  /** Simule Auth en panne (réseau, 5xx, 429) : les appels lèvent `AuthIndisponible`. */
  enPanne = false;
  /** E-mails essayés à la connexion (pour vérifier l'appel « fantôme »). */
  essais: string[] = [];
  private n = 0;

  constructor(private readonly horloge: () => number) {}

  private session(id: string): Session {
    this.n += 1;
    const accessToken = `acces-${this.n}`;
    const refreshToken = `rafraichir-${this.n}`;
    this.jetons.set(accessToken, { id, emisLe: Math.floor(this.horloge() / 1000) * 1000 });
    this.rafraichissements.set(refreshToken, id);
    return { accessToken, refreshToken, expireLe: this.horloge() + 3600_000 };
  }

  async creerUtilisateur(id: string, email: string, motDePasse: string) {
    if (this.echouerCreation) return 'echec' as const;
    if (motDePasse.length < 6) return 'motDePasseFaible' as const;
    this.utilisateurs.set(id, { email, motDePasse });
    return 'ok' as const;
  }
  async supprimerUtilisateur(id: string) {
    this.utilisateurs.delete(id);
  }
  private panne(quoi: string) {
    if (this.enPanne) throw new AuthIndisponible(quoi, 503);
  }
  async seConnecter(email: string, motDePasse: string) {
    this.panne('connexion');
    this.essais.push(email);
    const u = [...this.utilisateurs.entries()].find(
      ([, x]) => x.email === email && x.motDePasse === motDePasse,
    );
    return u ? this.session(u[0]) : null;
  }
  async rafraichir(refreshToken: string) {
    this.panne('rafraîchir');
    const id = this.rafraichissements.get(refreshToken);
    if (!id) return null;
    this.rafraichissements.delete(refreshToken);
    return this.session(id);
  }
  async verifier(accessToken: string) {
    this.panne('vérifier');
    const j = this.jetons.get(accessToken);
    return j && this.utilisateurs.has(j.id) ? j : null;
  }
  async changerMotDePasse(id: string, motDePasse: string) {
    const u = this.utilisateurs.get(id);
    if (u) u.motDePasse = motDePasse;
    return !!u;
  }
  async fermerSessions(email: string, motDePasse: string) {
    this.panne('fermer sessions');
    const u = [...this.utilisateurs.entries()].find(
      ([, x]) => x.email === email && x.motDePasse === motDePasse,
    );
    if (!u) throw new AuthIndisponible('fermer sessions', 400);
    // Révocation « global » : plus aucun jeton de rafraîchissement pour ce compte.
    for (const [jeton, id] of this.rafraichissements) {
      if (id === u[0]) this.rafraichissements.delete(jeton);
    }
  }
}

/** Une app de test avec son faux monde (heure réglable). */
export function mondeDeTest() {
  let t = Date.UTC(2026, 11, 12, 15, 0, 0);
  const horloge = () => t;
  const depot = new FauxDepot(horloge);
  const auth = new FausseAuth(horloge);
  const deps: Deps = { depot, auth, maintenant: horloge };
  const app = creerApp(deps);
  const avancer = (ms: number) => {
    t += ms;
  };
  return { app, depot, auth, avancer, horloge };
}

/** Appelle l'app comme le ferait le jeu. */
export async function appeler(
  app: ReturnType<typeof creerApp>,
  methode: string,
  chemin: string,
  options: {
    corps?: unknown;
    jeton?: string;
    brut?: string;
    entetes?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = { ...options.entetes };
  if (options.corps !== undefined || options.brut !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.jeton) headers.Authorization = `Bearer ${options.jeton}`;
  const body =
    options.brut ?? (options.corps === undefined ? undefined : JSON.stringify(options.corps));
  const res = await app.request(chemin, { method: methode, headers, ...(body ? { body } : {}) });
  const texte = await res.text();
  return {
    statut: res.status,
    corps: texte ? (JSON.parse(texte) as Record<string, unknown>) : null,
    res,
  };
}
