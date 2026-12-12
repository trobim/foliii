/**
 * Faux dépôt et fausse authentification en mémoire, pour les tests des routes.
 * Ils imitent les règles des fonctions SQL (réservation atomique, révision, limite d'avis).
 */
import type { Session } from '@foliii/protocol';
import type { Authentification } from './auth.ts';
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
  echecs: { pseudoCle: string; le: number }[] = [];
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
    return j ? { id: j.id, pseudo: j.pseudo, admin: j.admin } : null;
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
  async compterEchecs(cle: string, depuis: Date) {
    return this.echecs.filter((e) => e.pseudoCle === cle && e.le >= depuis.getTime()).length;
  }
  async noterEchec(cle: string) {
    this.echecs.push({ pseudoCle: cle, le: this.horloge() });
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
  /** jeton d'accès ou de rafraîchissement → id. */
  jetons = new Map<string, string>();
  rafraichissements = new Map<string, string>();
  echouerCreation = false;
  private n = 0;

  constructor(private readonly horloge: () => number) {}

  private session(id: string): Session {
    this.n += 1;
    const accessToken = `acces-${this.n}`;
    const refreshToken = `rafraichir-${this.n}`;
    this.jetons.set(accessToken, id);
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
  async seConnecter(email: string, motDePasse: string) {
    const u = [...this.utilisateurs.entries()].find(
      ([, x]) => x.email === email && x.motDePasse === motDePasse,
    );
    return u ? this.session(u[0]) : null;
  }
  async rafraichir(refreshToken: string) {
    const id = this.rafraichissements.get(refreshToken);
    if (!id) return null;
    this.rafraichissements.delete(refreshToken);
    return this.session(id);
  }
  async verifier(accessToken: string) {
    const id = this.jetons.get(accessToken);
    return id && this.utilisateurs.has(id) ? id : null;
  }
  async changerMotDePasse(id: string, motDePasse: string) {
    const u = this.utilisateurs.get(id);
    if (u) u.motDePasse = motDePasse;
    return !!u;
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
  options: { corps?: unknown; jeton?: string; brut?: string } = {},
) {
  const headers: Record<string, string> = {};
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
