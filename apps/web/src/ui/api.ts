import {
  CleNotificationsSchema,
  type CleNotifications,
  type InscrireAppareil,
  AccesJeuxSchema,
  AccueilSchema,
  AmisDuJoueurSchema,
  AnnonceAdminSchema,
  AutocollantsSchema,
  AttenteDefisSchema,
  ChampionsSchema,
  CadeauJourSchema,
  CodeTemporaireSchema,
  ConflitSchema,
  CreerCompteReponseSchema,
  EnregistrerFermeReponseSchema,
  EntrerReponseSchema,
  ErreurSchema,
  FermeServeurSchema,
  InvitationCreeeSchema,
  ListeGroupesSchema,
  CadeauEnvoyeSchema,
  ListeAvisSchema,
  IndicesPrisSchema,
  ListeLettresSchema,
  ListeInvitationsSchema,
  ListeJoueursSchema,
  ListePlantagesSchema,
  SauvegardesSchema,
  StatistiquesSchema,
  CodeEssayeSchema,
  LienParentsSchema,
  TempsReponseSchema,
  MoiSchema,
  OkSchema,
  RafraichirReponseSchema,
  type AccesJeu,
  type Avatar,
  type AccesJeux,
  type Accueil,
  type AmisDuJoueur,
  type AnnonceAdmin,
  type PublierAnnonce,
  type Avis,
  type Autocollants,
  type AttenteDefi,
  type Champions,
  type CodeErreur,
  type CodeTemporaire,
  type Conflit,
  type CreerCompte,
  type CreerCompteReponse,
  type EnregistrerFermeReponse,
  type EtatCadeauJour,
  type Entrer,
  type EntrerReponse,
  type FermeServeur,
  type CreerGroupe,
  type CreerInvitation,
  type ListeGroupes,
  type ReglerGroupe,
  type InvitationCreee,
  type CadeauEnvoye,
  type EnvoyerCadeau,
  type ListeAvis,
  type IndicesPris,
  type ListeLettres,
  type ListeInvitations,
  type ListeJoueurs,
  type ListePlantages,
  type Sauvegardes,
  type Statistiques,
  type CodeEssaye,
  type LienParents,
  type NoterTemps,
  type TempsReponse,
  type Moi,
  type Ok,
  type Session,
} from '@foliii/protocol';
import type { Ferme } from '@foliii/game-core';
import { routesAmis } from './amis';

/**
 * J4 : client de l'API du jeu (routes du contrat J4, préfixe /api). Chaque réponse est relue avec
 * son schéma de @foliii/protocol : rien de ce qui vient du réseau n'entre dans le jeu sans être
 * vérifié. Les erreurs sont des codes (`CodeErreur`) que l'écran traduit avec TEXTES.compte.
 */

/** Au-delà, la requête est abandonnée : code `reseau` (le jeu continue sur l'appareil). */
export const DELAI_MAX_MS = 10_000;

/**
 * Taille au-delà de laquelle le navigateur refuse un `fetch` en `keepalive` (64 Ko pour toutes
 * les requêtes en cours). Plus gros, l'envoi part en requête normale (au mieux).
 */
const KEEPALIVE_MAX_OCTETS = 60_000;

const octets = (texte: string | undefined) =>
  texte === undefined ? 0 : new TextEncoder().encode(texte).length;

/** Réponse de l'API : la donnée relue, ou un code d'erreur (avec la ferme du serveur en conflit). */
export type Reponse<T> =
  { ok: true; donnees: T } | { ok: false; erreur: CodeErreur; conflit?: Conflit };

export interface Schema<T> {
  safeParse(v: unknown): { success: true; data: T } | { success: false };
}

export interface OptionsApi {
  /** Session en cours (null : pas de compte). Relue à chaque requête. */
  lireSession: () => Session | null;
  /**
   * Nouvelle session après un rafraîchissement, ou `null` si elle est refusée (le joueur doit
   * entrer à nouveau). `ancienne` permet d'ignorer une réponse arrivée après « Sortir ».
   */
  ecrireSession: (session: Session | null, ancienne: Session) => void;
  /** Pour les tests : un faux `fetch`. */
  fetch?: typeof fetch;
  /** Préfixe des routes (`/api` par défaut). */
  base?: string;
  delaiMs?: number;
}

export interface Requete {
  methode: 'GET' | 'POST' | 'PUT' | 'DELETE';
  chemin: string;
  corps?: unknown;
  /** Avec le jeton du joueur (et rafraîchissement automatique une fois sur 401). */
  auth?: boolean;
  keepalive?: boolean;
}

/** Statut HTTP et corps JSON (statut 0 : pas de réponse, réseau ou délai). */
interface Brute {
  statut: number;
  json: unknown;
}

export function creerApi(options: OptionsApi) {
  const base = options.base ?? '/api';
  const delai = options.delaiMs ?? DELAI_MAX_MS;
  const leFetch = options.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  /** Un seul rafraîchissement à la fois, partagé par les requêtes qui reçoivent un 401. */
  let rafraichissement: Promise<Session | null> | null = null;

  async function brute(r: Requete, session: Session | null): Promise<Brute> {
    const corps = r.corps === undefined ? undefined : JSON.stringify(r.corps);
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (corps !== undefined) headers['Content-Type'] = 'application/json';
    if (session) headers.Authorization = `Bearer ${session.accessToken}`;
    const controleur = new AbortController();
    const minuteur = setTimeout(() => controleur.abort(), delai);
    try {
      const reponse = await leFetch(`${base}${r.chemin}`, {
        method: r.methode,
        headers,
        body: corps ?? null,
        signal: controleur.signal,
        keepalive: r.keepalive === true && octets(corps) <= KEEPALIVE_MAX_OCTETS,
      });
      let json: unknown = null;
      try {
        json = await reponse.json();
      } catch {
        json = null;
      }
      return { statut: reponse.status, json };
    } catch {
      // Hors ligne, délai dépassé, requête refusée par le navigateur.
      return { statut: 0, json: null };
    } finally {
      clearTimeout(minuteur);
    }
  }

  async function rafraichir(ancienne: Session): Promise<Session | null> {
    const r = await brute(
      {
        methode: 'POST',
        chemin: '/compte/rafraichir',
        corps: { refreshToken: ancienne.refreshToken },
      },
      null,
    );
    if (r.statut === 0) throw new Error('reseau');
    // Seul un 401 veut dire « session refusée » (jeton périmé, compte disparu) : elle est effacée.
    // Une panne (5xx), une réponse illisible ou tout autre statut la garde : code `interne`.
    if (r.statut === 401) {
      options.ecrireSession(null, ancienne);
      return null;
    }
    const lu = r.statut === 200 ? RafraichirReponseSchema.safeParse(r.json) : null;
    if (!lu?.success) throw new Error('interne');
    options.ecrireSession(lu.data.session, ancienne);
    return lu.data.session;
  }

  function lire<T>(r: Brute, schema: Schema<T>): Reponse<T> {
    if (r.statut === 0) return { ok: false, erreur: 'reseau' };
    if (r.statut >= 200 && r.statut < 300) {
      const lu = schema.safeParse(r.json);
      return lu.success ? { ok: true, donnees: lu.data } : { ok: false, erreur: 'interne' };
    }
    if (r.statut === 409) {
      const conflit = ConflitSchema.safeParse(r.json);
      if (conflit.success) return { ok: false, erreur: 'conflit', conflit: conflit.data };
    }
    const erreur = ErreurSchema.safeParse(r.json);
    // `nonConnecte` (qui efface la session) seulement avec un vrai 401 : jamais sur une panne.
    if (erreur.success && (erreur.data.erreur !== 'nonConnecte' || r.statut === 401)) {
      return { ok: false, erreur: erreur.data.erreur };
    }
    // 409 dont la ferme du serveur est illisible : un conflit quand même (la synchro arrête
    // d'envoyer au lieu de réessayer sans fin).
    if (r.statut === 409) return { ok: false, erreur: 'conflit' };
    // Trop gros pour le serveur (même sans corps lisible, ex. la plateforme qui coupe).
    if (r.statut === 413) return { ok: false, erreur: 'fermeInvalide' };
    return { ok: false, erreur: r.statut === 401 ? 'nonConnecte' : 'interne' };
  }

  /** La réponse telle quelle, avec la session du joueur ; un code d'erreur s'il n'y en a pas. */
  async function demander(r: Requete): Promise<Brute | CodeErreur> {
    const session = r.auth ? options.lireSession() : null;
    if (r.auth && !session) return 'nonConnecte';
    const premiere = await brute(r, session);
    if (!(r.auth && session && premiere.statut === 401)) return premiere;
    // Jeton expiré : un seul rafraîchissement, puis la requête est rejouée une fois.
    rafraichissement ??= rafraichir(session).finally(() => {
      rafraichissement = null;
    });
    let nouvelle: Session | null;
    try {
      nouvelle = await rafraichissement;
    } catch (e) {
      return e instanceof Error && e.message === 'reseau' ? 'reseau' : 'interne';
    }
    return nouvelle ? brute(r, nouvelle) : 'nonConnecte';
  }

  async function appel<T>(r: Requete, schema: Schema<T>): Promise<Reponse<T>> {
    const b = await demander(r);
    return typeof b === 'string' ? { ok: false, erreur: b } : lire(b, schema);
  }

  return {
    creer: (corps: CreerCompte): Promise<Reponse<CreerCompteReponse>> =>
      appel({ methode: 'POST', chemin: '/compte/creer', corps }, CreerCompteReponseSchema),
    entrer: (corps: Entrer): Promise<Reponse<EntrerReponse>> =>
      appel({ methode: 'POST', chemin: '/compte/entrer', corps }, EntrerReponseSchema),
    moi: (): Promise<Reponse<Moi>> =>
      appel({ methode: 'GET', chemin: '/compte/moi', auth: true }, MoiSchema),
    choisirAvatar: (avatar: Avatar): Promise<Reponse<Moi>> =>
      appel({ methode: 'PUT', chemin: '/compte/avatar', corps: { avatar }, auth: true }, MoiSchema),
    changerPseudo: (pseudo: string): Promise<Reponse<Moi>> =>
      appel({ methode: 'PUT', chemin: '/compte/pseudo', corps: { pseudo }, auth: true }, MoiSchema),
    lireFerme: (): Promise<Reponse<FermeServeur>> =>
      appel({ methode: 'GET', chemin: '/ferme', auth: true }, FermeServeurSchema),
    enregistrerFerme: (
      ferme: Ferme,
      revision: number,
      opts: { keepalive?: boolean } = {},
    ): Promise<Reponse<EnregistrerFermeReponse>> =>
      appel(
        {
          methode: 'PUT',
          chemin: '/ferme',
          corps: { ferme, revision },
          auth: true,
          keepalive: opts.keepalive === true,
        },
        EnregistrerFermeReponseSchema,
      ),
    envoyerAvis: (avis: Avis): Promise<Reponse<Ok>> =>
      appel({ methode: 'POST', chemin: '/avis', corps: avis, auth: true }, OkSchema),
    creerInvitation: (corps: CreerInvitation): Promise<Reponse<InvitationCreee>> =>
      appel(
        { methode: 'POST', chemin: '/admin/invitations', corps, auth: true },
        InvitationCreeeSchema,
      ),
    effacerInvitation: (id: ListeInvitations['invitations'][number]['id']): Promise<Reponse<Ok>> =>
      appel({ methode: 'DELETE', chemin: `/admin/invitations/${id}`, auth: true }, OkSchema),
    listerInvitations: (): Promise<Reponse<ListeInvitations>> =>
      appel({ methode: 'GET', chemin: '/admin/invitations', auth: true }, ListeInvitationsSchema),
    listerGroupes: (): Promise<Reponse<ListeGroupes>> =>
      appel({ methode: 'GET', chemin: '/admin/groupes', auth: true }, ListeGroupesSchema),
    creerGroupe: (corps: CreerGroupe): Promise<Reponse<Ok>> =>
      appel({ methode: 'POST', chemin: '/admin/groupes', corps, auth: true }, OkSchema),
    reglerGroupe: (id: number, corps: ReglerGroupe): Promise<Reponse<Ok>> =>
      appel({ methode: 'PUT', chemin: `/admin/groupes/${id}`, corps, auth: true }, OkSchema),
    effacerGroupe: (id: number): Promise<Reponse<Ok>> =>
      appel({ methode: 'DELETE', chemin: `/admin/groupes/${id}`, auth: true }, OkSchema),
    listerJoueurs: (): Promise<Reponse<ListeJoueurs>> =>
      appel({ methode: 'GET', chemin: '/admin/joueurs', auth: true }, ListeJoueursSchema),
    statistiques: (jours: number): Promise<Reponse<Statistiques>> =>
      appel(
        { methode: 'GET', chemin: `/admin/statistiques?jours=${jours}`, auth: true },
        StatistiquesSchema,
      ),
    listerPlantages: (): Promise<Reponse<ListePlantages>> =>
      appel({ methode: 'GET', chemin: '/admin/plantages', auth: true }, ListePlantagesSchema),
    plantageRepare: (id: number): Promise<Reponse<Ok>> =>
      appel({ methode: 'POST', chemin: `/admin/plantages/${id}/repare`, auth: true }, OkSchema),
    /** La nouvelle de l'admin et les jeux fermés à ce joueur. */
    accueil: (): Promise<Reponse<Accueil>> =>
      appel({ methode: 'GET', chemin: '/accueil', auth: true }, AccueilSchema),
    lireAnnonce: (): Promise<Reponse<AnnonceAdmin>> =>
      appel({ methode: 'GET', chemin: '/admin/annonce', auth: true }, AnnonceAdminSchema),
    publierAnnonce: (corps: PublierAnnonce): Promise<Reponse<AnnonceAdmin>> =>
      appel({ methode: 'POST', chemin: '/admin/annonce', corps, auth: true }, AnnonceAdminSchema),
    retirerAnnonce: (): Promise<Reponse<Ok>> =>
      appel({ methode: 'DELETE', chemin: '/admin/annonce', auth: true }, OkSchema),
    lireAccesJeux: (): Promise<Reponse<AccesJeux>> =>
      appel({ methode: 'GET', chemin: '/admin/jeux', auth: true }, AccesJeuxSchema),
    reglerAccesJeu: (jeu: string, acces: AccesJeu): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'PUT', chemin: `/admin/jeux/${jeu}`, corps: { acces }, auth: true },
        OkSchema,
      ),
    reglerTesteur: (id: string, testeur: boolean): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'PUT', chemin: `/admin/joueurs/${id}/testeur`, corps: { testeur }, auth: true },
        OkSchema,
      ),
    amisDuJoueur: (id: string): Promise<Reponse<AmisDuJoueur>> =>
      appel(
        { methode: 'GET', chemin: `/admin/joueurs/${id}/amis`, auth: true },
        AmisDuJoueurSchema,
      ),
    lierAmis: (id: string, autre: string): Promise<Reponse<Ok>> =>
      appel({ methode: 'PUT', chemin: `/admin/joueurs/${id}/amis/${autre}`, auth: true }, OkSchema),
    delierAmis: (id: string, autre: string): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'DELETE', chemin: `/admin/joueurs/${id}/amis/${autre}`, auth: true },
        OkSchema,
      ),
    reglerPause: (id: string, pause: boolean): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'PUT', chemin: `/admin/joueurs/${id}/pause`, corps: { pause }, auth: true },
        OkSchema,
      ),
    effacerJoueur: (id: string, pseudo: string): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'DELETE', chemin: `/admin/joueurs/${id}`, corps: { pseudo }, auth: true },
        OkSchema,
      ),
    listerSauvegardes: (id: string): Promise<Reponse<Sauvegardes>> =>
      appel(
        { methode: 'GET', chemin: `/admin/joueurs/${id}/sauvegardes`, auth: true },
        SauvegardesSchema,
      ),
    rendreSauvegarde: (id: string, sauvegarde: number): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'POST', chemin: `/admin/joueurs/${id}/sauvegardes/${sauvegarde}`, auth: true },
        OkSchema,
      ),
    /** Le lien de la page des parents ; `null` : pas encore, ou coupé. */
    lienParents: (id: string): Promise<Reponse<LienParents>> =>
      appel(
        { methode: 'GET', chemin: `/admin/joueurs/${id}/parents`, auth: true },
        LienParentsSchema,
      ),
    creerLienParents: (id: string): Promise<Reponse<LienParents>> =>
      appel(
        { methode: 'PUT', chemin: `/admin/joueurs/${id}/parents`, auth: true },
        LienParentsSchema,
      ),
    couperLienParents: (id: string): Promise<Reponse<LienParents>> =>
      appel(
        { methode: 'DELETE', chemin: `/admin/joueurs/${id}/parents`, auth: true },
        LienParentsSchema,
      ),
    /** Le temps joué sur cet appareil ; la réponse dit les limites des parents. */
    noterTemps: (corps: NoterTemps): Promise<Reponse<TempsReponse>> =>
      appel(
        { methode: 'POST', chemin: '/temps', corps, auth: true, keepalive: true },
        TempsReponseSchema,
      ),
    demanderPlus: (): Promise<Reponse<Ok>> =>
      appel({ methode: 'POST', chemin: '/temps/demande', auth: true }, OkSchema),
    /** Juste après la création du compte : le parent choisit son code et reçoit son lien. */
    creerCodeParents: (code: string): Promise<Reponse<LienParents>> =>
      appel(
        { methode: 'PUT', chemin: '/compte/parents', corps: { code }, auth: true },
        LienParentsSchema,
      ),
    essayerCodeParents: (code: string): Promise<Reponse<CodeEssaye>> =>
      appel(
        { methode: 'POST', chemin: '/compte/parents', corps: { code }, auth: true },
        CodeEssayeSchema,
      ),
    listerAvis: (): Promise<Reponse<ListeAvis>> =>
      appel({ methode: 'GET', chemin: '/admin/avis', auth: true }, ListeAvisSchema),
    repondreAvis: (id: string | number, texte: string): Promise<Reponse<Ok>> =>
      appel(
        {
          methode: 'POST',
          chemin: `/admin/avis/${encodeURIComponent(String(id))}/reponse`,
          corps: { texte },
          auth: true,
        },
        OkSchema,
      ),
    avisFait: (id: string | number): Promise<Reponse<Ok>> =>
      appel(
        {
          methode: 'POST',
          chemin: `/admin/avis/${encodeURIComponent(String(id))}/fait`,
          auth: true,
        },
        OkSchema,
      ),
    envoyerCadeau: (cadeau: EnvoyerCadeau): Promise<Reponse<CadeauEnvoye>> =>
      appel(
        { methode: 'POST', chemin: '/admin/cadeaux', corps: cadeau, auth: true },
        CadeauEnvoyeSchema,
      ),
    listerLettres: (): Promise<Reponse<ListeLettres>> =>
      appel({ methode: 'GET', chemin: '/lettres', auth: true }, ListeLettresSchema),
    prendreIndices: (appareil: string): Promise<Reponse<IndicesPris>> =>
      appel(
        { methode: 'POST', chemin: '/lettres/indices', auth: true, corps: { appareil } },
        IndicesPrisSchema,
      ),
    lettreLue: (id: number): Promise<Reponse<Ok>> =>
      appel({ methode: 'POST', chemin: `/lettres/${id}/lue`, auth: true }, OkSchema),
    cleNotifications: (): Promise<Reponse<CleNotifications>> =>
      appel({ methode: 'GET', chemin: '/notifications/cle', auth: true }, CleNotificationsSchema),
    inscrireAppareil: (corps: InscrireAppareil): Promise<Reponse<Ok>> =>
      appel({ methode: 'PUT', chemin: '/notifications/appareil', corps, auth: true }, OkSchema),
    oublierAppareil: (endpoint: string): Promise<Reponse<Ok>> =>
      appel(
        { methode: 'POST', chemin: '/notifications/oublier', corps: { endpoint }, auth: true },
        OkSchema,
      ),
    redonnerCode: (pseudo: string): Promise<Reponse<CodeTemporaire>> =>
      appel(
        {
          methode: 'POST',
          chemin: `/admin/joueurs/${encodeURIComponent(pseudo.trim())}/code-secret`,
          auth: true,
        },
        CodeTemporaireSchema,
      ),
    /** Champions Foliii : mes niveaux et ceux de mes amis dans tous les jeux. */
    champions: (): Promise<Reponse<Champions>> =>
      appel({ methode: 'GET', chemin: '/champions', auth: true }, ChampionsSchema),
    /** Ceux de l'album que mes sauvegardes font gagner. */
    autocollants: (): Promise<Reponse<Autocollants>> =>
      appel({ methode: 'GET', chemin: '/autocollants', auth: true }, AutocollantsSchema),
    /** Les défis des amis qui attendent, dans tous les jeux. */
    /** Pour `Defis` (packages/navigateur), qui relit lui-même les réponses ; null : pas de réseau. */
    appelerDefis: async (
      methode: string,
      quoi: string,
      corps?: unknown,
    ): Promise<{ statut: number; json: unknown } | null> => {
      const b = await demander({
        methode: methode as Requete['methode'],
        chemin: `/defis/${quoi}`,
        corps,
        auth: true,
        // La page peut se fermer juste après l'arrivée.
        keepalive: true,
      });
      return typeof b === 'string' || b.statut === 0 ? null : b;
    },
    defis: (): Promise<Reponse<{ defis: AttenteDefi[] }>> =>
      appel({ methode: 'GET', chemin: '/defis', auth: true }, AttenteDefisSchema),
    /* Le cadeau du jour de la page des jeux. */
    cadeauJour: (): Promise<Reponse<EtatCadeauJour>> =>
      appel({ methode: 'GET', chemin: '/cadeau-jour', auth: true }, CadeauJourSchema),
    ouvrirCadeauJour: (): Promise<Reponse<EtatCadeauJour>> =>
      appel({ methode: 'POST', chemin: '/cadeau-jour/ouvrir', auth: true }, CadeauJourSchema),
    /* J5 : les copains (routes dans amis.ts). */
    ...routesAmis(appel),
  };
}

export type Api = ReturnType<typeof creerApi>;
