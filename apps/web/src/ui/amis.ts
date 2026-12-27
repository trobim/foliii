import { AMIS } from '@foliii/content';
import {
  AjouterAmiReponseSchema,
  CadeauReponseSchema,
  ClassementSchema,
  FermeAmiSchema,
  ListeAmisSchema,
  NouvellesSchema,
  NumeroAmiSchema,
  OkSchema,
  SuggestionsSchema,
  type AjouterAmiReponse,
  type CadeauReponse,
  type Classement,
  type ContenuCadeauMessage,
  type EmojiAmi,
  type FermeAmi,
  type LigneClassement,
  type ListeAmis,
  type Nouvelles,
  type NumeroAmi,
  type Ok,
  type Suggestions,
} from '@foliii/protocol';
import type { Reponse, Requete, Schema } from './api';

/**
 * J5 « Les copains » : client des routes des amis (contrat J5, section « API »), branché sur le
 * client J4 (`api.ts` : jeton du joueur, rafraîchissement sur 401, réponses relues avec leur
 * schéma), et la relève de la boîte aux lettres (`Releve`, sans navigateur, testée seule).
 */

type Appel = <T>(r: Requete, schema: Schema<T>) => Promise<Reponse<T>>;

const id = (v: string | number) => encodeURIComponent(String(v));

/** Les routes des copains, toutes avec le jeton du joueur (rien ne part sans compte). */
export function routesAmis(appel: Appel) {
  const get = <T>(chemin: string, schema: Schema<T>) =>
    appel({ methode: 'GET', chemin, auth: true }, schema);
  const post = <T>(chemin: string, schema: Schema<T>, corps?: unknown) =>
    appel(
      { methode: 'POST', chemin, auth: true, ...(corps === undefined ? {} : { corps }) },
      schema,
    );
  return {
    listeAmis: (): Promise<Reponse<ListeAmis>> => get('/amis', ListeAmisSchema),
    /** Mon numéro à dire à un ami ; redemandé, il repart pour dix minutes. */
    numeroAmi: (): Promise<Reponse<NumeroAmi>> => post('/amis/numero', NumeroAmiSchema),
    /** Le numéro ou le pseudo de quelqu'un. */
    ajouterAmi: (qui: string): Promise<Reponse<AjouterAmiReponse>> =>
      post('/amis/ajouter', AjouterAmiReponseSchema, { qui: qui.trim() }),
    suggestionsAmis: (): Promise<Reponse<Suggestions>> =>
      get('/amis/suggestions', SuggestionsSchema),
    accepterAmi: (ami: string): Promise<Reponse<Ok>> =>
      post(`/amis/demandes/${id(ami)}/accepter`, OkSchema),
    refuserAmi: (ami: string): Promise<Reponse<Ok>> =>
      post(`/amis/demandes/${id(ami)}/refuser`, OkSchema),
    retirerAmi: (ami: string): Promise<Reponse<Ok>> =>
      appel({ methode: 'DELETE', chemin: `/amis/${id(ami)}`, auth: true }, OkSchema),
    nouvelles: (): Promise<Reponse<Nouvelles>> => get('/amis/nouvelles', NouvellesSchema),
    envoyerEmoji: (ami: string, emoji: EmojiAmi): Promise<Reponse<Ok>> =>
      post(`/amis/${id(ami)}/emoji`, OkSchema, { emoji }),
    emojisLus: (ids: readonly (string | number)[]): Promise<Reponse<Ok>> =>
      post('/amis/emojis/lus', OkSchema, { ids }),
    viderEmojis: (): Promise<Reponse<Ok>> => post('/amis/emojis/vider', OkSchema),
    offrirCadeau: (
      ami: string,
      contenu: ContenuCadeauMessage,
      revision: number,
    ): Promise<Reponse<CadeauReponse>> =>
      post(`/amis/${id(ami)}/cadeau`, CadeauReponseSchema, { contenu, revision }),
    ouvrirCadeau: (cadeau: string | number, revision: number): Promise<Reponse<CadeauReponse>> =>
      post(`/cadeaux/${id(cadeau)}/ouvrir`, CadeauReponseSchema, { revision }),
    fermeAmi: (ami: string): Promise<Reponse<FermeAmi>> =>
      get(`/amis/${id(ami)}/ferme`, FermeAmiSchema),
    classement: (): Promise<Reponse<Classement>> => get('/amis/classement', ClassementSchema),
  };
}

/** Du nouveau dans la boîte aux lettres (le drapeau se lève) ? */
export function aDuNouveau(n: Nouvelles | null): boolean {
  return n !== null && (n.cadeaux.length > 0 || n.emojis.some((e) => !e.lu) || n.demandes > 0);
}

/**
 * Le nombre de choses à lire dans le courrier (pastille du bouton Courrier) : cadeaux à ouvrir,
 * demandes d'ami en attente et dessins pas encore vus. 0 sans nouvelles.
 */
export function nombreALire(n: Nouvelles | null): number {
  if (n === null) return 0;
  return n.cadeaux.length + n.demandes + n.emojis.filter((e) => !e.lu).length;
}

/** Les deux tris du classement : niveau (puis XP), ou pages du carnet (puis niveau). */
export function trierClassement(
  lignes: readonly LigneClassement[],
  tri: 'niveau' | 'carnet',
): LigneClassement[] {
  const parNiveau = (a: LigneClassement, b: LigneClassement) => b.niveau - a.niveau || b.xp - a.xp;
  return [...lignes].sort((a, b) =>
    tri === 'niveau' ? parNiveau(a, b) : b.carnet - a.carnet || parNiveau(a, b),
  );
}

/** Une place du classement : la ligne et son rang (1 = premier). */
export interface Place<T> {
  ligne: T;
  rang: number;
}

/**
 * Le podium du classement (lignes déjà triées) : les 3 premiers sur les marches, les autres en
 * lignes simples à partir du 4e. Les marches restent dans l'ordre des rangs (1, 2, 3 : lu dans
 * cet ordre au lecteur d'écran) ; l'écran place le 2e à gauche et le 3e à droite. Avec moins de
 * 3 joueurs, il n'y a que les marches occupées.
 */
export function podium<T>(lignes: readonly T[]): { marches: Place<T>[]; suite: Place<T>[] } {
  const places = lignes.map((ligne, i) => ({ ligne, rang: i + 1 }));
  return { marches: places.slice(0, 3), suite: places.slice(3) };
}

export interface DepsReleve {
  /** `GET /api/amis/nouvelles`. */
  lire: () => Promise<Reponse<Nouvelles>>;
  /** Un compte est-il connecté ? Sans compte, rien ne part. */
  connecte: () => boolean;
  /** Le jeu est-il au premier plan ? Caché, la relève attend. */
  visible: () => boolean;
  /** Nouvelles reçues ; `null` : plus de compte (session refusée). */
  onNouvelles: (n: Nouvelles | null) => void;
  /** Minuteur répété (pour les tests). */
  repeter?: (fn: () => void, ms: number) => unknown;
  arreterRepetition?: (id: unknown) => void;
}

/**
 * Relève de la boîte aux lettres : à l'ouverture, au retour au premier plan, et toutes les
 * `AMIS.releveSecondes` tant que le jeu est visible et connecté. Une seule relève à la fois.
 * Pas de réseau : les dernières nouvelles restent (le drapeau ne retombe pas pour rien).
 */
export class Releve {
  private readonly d: Required<DepsReleve>;
  private minuteur: unknown = null;
  private enCours = false;
  /** Une relève demandée pendant la relève en cours : elle repart juste après. */
  private encore = false;

  constructor(deps: DepsReleve) {
    this.d = {
      repeter: (fn, ms) => setInterval(fn, ms),
      arreterRepetition: (i) => clearInterval(i as ReturnType<typeof setInterval>),
      ...deps,
    };
  }

  /** Ouverture du jeu (ou entrée dans un compte) : relève tout de suite, puis à intervalles. */
  demarrer() {
    this.arreter();
    this.minuteur = this.d.repeter(() => void this.relever(), AMIS.releveSecondes * 1000);
    void this.relever();
  }

  /** Retour au premier plan. */
  premierPlan() {
    void this.relever();
  }

  /**
   * Une relève. Si une autre tourne déjà, celle-ci repart juste après (la réponse en route a pu
   * partir avant un cadeau ouvert ou un dessin lu : sinon le drapeau resterait levé jusqu'à la
   * relève suivante).
   */
  async relever(): Promise<void> {
    if (!this.d.connecte() || !this.d.visible()) return;
    if (this.enCours) {
      this.encore = true;
      return;
    }
    this.enCours = true;
    try {
      const r = await this.d.lire();
      if (!this.d.connecte()) return;
      if (r.ok) this.d.onNouvelles(r.donnees);
      else if (r.erreur === 'nonConnecte') this.d.onNouvelles(null);
    } finally {
      this.enCours = false;
    }
    if (this.encore) {
      this.encore = false;
      await this.relever();
    }
  }

  arreter() {
    if (this.minuteur !== null) this.d.arreterRepetition(this.minuteur);
    this.minuteur = null;
  }
}
