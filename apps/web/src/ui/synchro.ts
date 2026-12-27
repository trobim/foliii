import { avancerFerme, creerFerme, type Ferme } from '@foliii/game-core';
import type { CodeErreur, Joueur, Session } from '@foliii/protocol';
import type { Api, Reponse } from './api';
import {
  aDeLaProgression,
  copierSecours,
  ecrireDernierJoueur,
  lireDernierJoueur,
  ecrireCompte,
  effacerCompte,
  lireCompte,
  type CompteLocal,
} from './compte';
import { lireFerme, validerFerme, type Stockage } from './sauvegarde';

/**
 * J4 : la ferme suit le compte d'un appareil à l'autre (contrat J4, « Concurrence par numéro de
 * révision »). Logique sans navigateur (minuteurs et horloge injectés), testée dans
 * synchro.test.ts ; `useSynchro` la branche sur l'écran.
 *
 * - Le jeu continue de simuler la ferme sur l'appareil (cache hors ligne, écrit comme avant).
 * - Une action du joueur part 3 s plus tard (les actions rapprochées partent ensemble) ; les
 *   tics de l'horloge seuls n'envoient rien, sauf une naissance, un bébé devenu adulte ou une
 *   carte du Pérou (`evenementHorloge`, voir `aEnvoyerAuCompte` dans useFerme.ts : les copains
 *   doivent les voir en visite). En arrière-plan, envoi immédiat (`keepalive`).
 * - Au retour au premier plan, relecture : si le serveur a une révision plus récente et que rien
 *   n'attend d'être envoyé, sa ferme est adoptée (avancée à maintenant). Un 409 l'adopte aussi.
 *   Page visible : relève aussi toutes les RELANCE_MS et au focus (`releve`), adoption sans
 *   annonce (rien n'est perdu, Piquou ne le répète pas chaque minute).
 * - Copie de secours (compte.ts) seulement quand la ferme écartée porte de la progression qui
 *   n'est pas sur le serveur : 409 (une action attendait) ou choix « Quelle ferme garder ? ».
 *   Une relecture banale n'y touche pas.
 * - Ferme refusée par le serveur (400/413 `fermeInvalide`, 409 illisible) : plus d'essai
 *   automatique, la ferme reste sur l'appareil (état `refuse`) jusqu'à la prochaine action.
 */

export type EtatSynchro = 'sauve' | 'enAttente' | 'horsLigne' | 'refuse';

/**
 * La ferme du serveur, prête à remplacer celle de l'appareil : avancée à maintenant, et toujours
 * plus récente (`majLe`) que la ferme de l'appareil et que celle déjà sauvegardée. Sinon, avec
 * une horloge décalée entre deux appareils, l'ancienne ferme reviendrait au tic suivant
 * (`laPlusRecente`) ou par un autre onglet.
 */
export function fermeAdoptee(serveur: Ferme, maintenant: number, ...locales: Ferme[]): Ferme {
  const avancee = avancerFerme(serveur, maintenant);
  const plancher = Math.max(...locales.map((f) => f.majLe + 1));
  return avancee.majLe >= plancher ? avancee : { ...avancee, majLe: plancher };
}

/** Délai entre une action du joueur et l'envoi (les actions de ce laps partent ensemble). */
export const DELAI_ENVOI_MS = 3000;
/** Rythme de la relève (page visible) et des nouveaux essais quand des actions attendent. */
export const RELANCE_MS = 60_000;

/** Deux fermes en conflit à la connexion : le joueur choisit (carte « Quelle ferme garder ? »). */
export interface ChoixFerme {
  serveur: Ferme;
  revision: number;
}

/** Ce que la synchro annonce à l'écran (Piquou le dit en haut). */
export type AnnonceSynchro = 'conflit' | 'nonConnecte';

export interface DepsSynchro {
  api: Pick<Api, 'lireFerme' | 'enregistrerFerme'>;
  stockage: Stockage;
  /** La ferme de l'appareil, telle qu'elle est maintenant. */
  fermeLocale: () => Ferme;
  /**
   * Remplace la ferme de l'appareil (déjà avancée à maintenant, plus récente que la locale) et
   * l'écrit de force dans la sauvegarde.
   */
  remplacerFerme: (ferme: Ferme) => void;
  maintenant: () => number;
  poser?: (fn: () => void, ms: number) => unknown;
  annuler?: (id: unknown) => void;
  onChange?: () => void;
  onAnnonce?: ((a: AnnonceSynchro) => void) | undefined;
}

/** Ce qu'il faut faire en se connectant, selon les deux fermes. */
export function decisionConnexion(
  locale: Ferme,
  serveur: Ferme | null,
): 'envoyer' | 'adopter' | 'choisir' {
  if (serveur === null) return 'envoyer';
  return aDeLaProgression(locale) ? 'choisir' : 'adopter';
}

/** Ce que les autres voient d'un joueur. */
export type ProfilJoueur = Pick<Joueur, 'id' | 'pseudo' | 'avatar'>;

export class Synchro {
  private readonly d: Required<Omit<DepsSynchro, 'onChange' | 'onAnnonce'>> &
    Pick<DepsSynchro, 'onChange' | 'onAnnonce'>;
  private minuteur: unknown = null;
  private enCours = false;
  private relancer = false;
  /** Actions faites depuis le lancement (pour savoir si une action est arrivée pendant l'envoi). */
  private actions = 0;
  private horsLigne = false;
  /** Ferme refusée par le serveur : plus d'essai avant une nouvelle action du joueur. */
  private refuse = false;
  /** Choix de ferme en attente (connexion sur un appareil qui a déjà une ferme). */
  choix: ChoixFerme | null = null;
  /** J5 : un cadeau part ou s'ouvre (le serveur écrit la ferme) : aucun envoi en même temps. */
  private echangeEnCours = false;
  /** Une relève lit déjà le serveur (focus + minuteur ensemble : une seule requête). */
  private releveEnCours = false;
  /** Qui attend la fin de l'envoi en cours. */
  private finEnvoi: (() => void)[] = [];
  /** L'échange en cours, posé dès l'appel (avant les envois en attente) : un double appui le rejoint. */
  private echangeCourant: ReturnType<Synchro['echangerUneFois']> | null = null;

  constructor(deps: DepsSynchro) {
    this.d = {
      poser: (fn, ms) => setTimeout(fn, ms),
      annuler: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
      ...deps,
    };
  }

  /** Qui reçoit les annonces (l'écran) ; rend de quoi se désabonner. */
  ecouter(onAnnonce: ((a: AnnonceSynchro) => void) | undefined) {
    this.d.onAnnonce = onAnnonce;
    return () => {
      if (this.d.onAnnonce === onAnnonce) this.d.onAnnonce = undefined;
    };
  }

  get compte(): CompteLocal | null {
    return lireCompte(this.d.stockage);
  }

  get joueur(): Joueur | null {
    return this.compte?.joueur ?? null;
  }

  get etat(): EtatSynchro {
    if (this.refuse) return 'refuse';
    if (this.horsLigne) return 'horsLigne';
    const c = this.compte;
    return c && (c.enAttente || this.enCours || c.revision === null) ? 'enAttente' : 'sauve';
  }

  /**
   * Toujours la même entrée dans le même compte qu'au départ de la requête ? On ne compare pas
   * les jetons : ils changent en pleine requête quand la session (1 h) est rafraîchie, et la
   * réponse serait jetée (le 25 décembre 2026, une ferme neuve restait à la place de la vraie).
   */
  private memeEntree(avant: CompteLocal): boolean {
    const c = this.compte;
    return c !== null && c.joueur.id === avant.joueur.id && c.entree === avant.entree;
  }

  /**
   * Le serveur refuse la session de cette requête. Un autre onglet (ferme ou Metal) a pu la
   * rafraîchir entre-temps : la nouvelle est bonne, on la garde (rend faux) et on réessaiera.
   */
  private sessionRefusee(avant: CompteLocal): boolean {
    if (this.compte?.session.refreshToken !== avant.session.refreshToken) return false;
    this.deconnecter();
    return true;
  }

  private changer(maj: Partial<CompteLocal>) {
    const c = this.compte;
    if (c) ecrireCompte(this.d.stockage, { ...c, ...maj });
  }

  private signaler() {
    this.d.onChange?.();
  }

  /**
   * La ferme du serveur remplace celle de l'appareil. `secours` : la ferme de l'appareil porte de
   * la progression non envoyée (409, choix « Compte ») et part d'abord en copie de secours.
   */
  private adopter(serveur: Ferme, revision: number, secours: boolean) {
    const locale = this.d.fermeLocale();
    const t = this.d.maintenant();
    if (secours) copierSecours(this.d.stockage, locale, t);
    const sauvee = lireFerme(this.d.stockage);
    this.d.remplacerFerme(fermeAdoptee(serveur, t, locale, ...(sauvee ? [sauvee] : [])));
    this.changer({ revision, enAttente: false });
    this.horsLigne = false;
    this.refuse = false;
  }

  /** Le serveur refuse cette ferme : elle reste sur l'appareil, plus d'essai automatique. */
  private refuser() {
    this.annulerMinuteur();
    this.horsLigne = false;
    this.refuse = true;
  }

  private deconnecter() {
    this.annulerMinuteur();
    const c = this.compte;
    if (c) ecrireDernierJoueur(this.d.stockage, c.joueur.id);
    effacerCompte(this.d.stockage);
    this.choix = null;
    this.horsLigne = false;
    this.refuse = false;
    this.d.onAnnonce?.('nonConnecte');
  }

  private annulerMinuteur() {
    if (this.minuteur !== null) this.d.annuler(this.minuteur);
    this.minuteur = null;
  }

  private planifier(ms: number) {
    if (this.minuteur !== null) return;
    this.minuteur = this.d.poser(() => {
      this.minuteur = null;
      void this.envoyer();
    }, ms);
  }

  /**
   * L'horloge a changé ce que les copains voient (naissance…) : envoi comme une action, mais une
   * ferme refusée par le serveur le reste (seul un geste du joueur lui redonne une chance).
   */
  evenementHorloge() {
    const c = this.compte;
    if (!c || this.refuse) return;
    this.actions += 1;
    if (!c.enAttente) this.changer({ enAttente: true });
    if (c.revision !== null) this.planifier(DELAI_ENVOI_MS);
    this.signaler();
  }

  /** Une action du joueur a changé la ferme : envoi dans DELAI_ENVOI_MS (regroupé). */
  actionFaite() {
    const c = this.compte;
    if (!c) return;
    this.actions += 1;
    // Une nouvelle action redonne une chance à une ferme refusée.
    this.refuse = false;
    if (!c.enAttente) this.changer({ enAttente: true });
    if (c.revision !== null) this.planifier(DELAI_ENVOI_MS);
    this.signaler();
  }

  /**
   * Envoie la ferme si une action attend. `keepalive` : la page passe en arrière-plan. Rien ne
   * part après un refus du serveur tant que le joueur n'a pas refait une action.
   */
  async envoyer(opts: { keepalive?: boolean } = {}): Promise<void> {
    const c = this.compte;
    if (!c || c.revision === null || !c.enAttente || this.refuse) return;
    if (this.enCours || this.echangeEnCours) {
      this.relancer = true;
      return;
    }
    this.annulerMinuteur();
    this.enCours = true;
    const actionsAvant = this.actions;
    this.signaler();
    let r: Awaited<ReturnType<Api['enregistrerFerme']>>;
    try {
      r = await this.d.api.enregistrerFerme(this.d.fermeLocale(), c.revision, opts);
    } finally {
      this.enCours = false;
      for (const fin of this.finEnvoi.splice(0)) fin();
    }
    // Sorti pendant l'envoi : rien à noter.
    if (!this.memeEntree(c)) {
      this.signaler();
      return;
    }
    if (r.ok) {
      this.horsLigne = false;
      const encore = this.actions !== actionsAvant;
      this.changer({ revision: r.donnees.revision, enAttente: encore });
      if (encore) this.planifier(DELAI_ENVOI_MS);
    } else if (r.erreur === 'conflit' && r.conflit) {
      const serveur = validerFerme(r.conflit.ferme);
      // Une action attendait : la ferme de l'appareil part en secours avant d'être remplacée.
      if (serveur) {
        this.adopter(serveur, r.conflit.revision, true);
        this.d.onAnnonce?.('conflit');
      } else {
        this.refuser();
      }
    } else if (r.erreur === 'nonConnecte') {
      if (!this.sessionRefusee(c)) this.planifier(DELAI_ENVOI_MS);
    } else if (r.erreur === 'reseau' || r.erreur === 'interne' || r.erreur === 'enPause') {
      // Pas de réseau, panne du serveur, compte en pause : tout reste sur l'appareil, nouvel essai
      // plus tard.
      this.horsLigne = true;
      this.planifier(RELANCE_MS);
    } else {
      // Ferme refusée (`fermeInvalide`, trop grosse…) : la réessayer telle quelle ne sert à rien.
      this.refuser();
    }
    if (this.relancer) {
      this.relancer = false;
      void this.envoyer();
    }
    this.signaler();
  }

  /**
   * Relève régulière (toutes les RELANCE_MS, et quand la fenêtre reprend le focus) : une action
   * attend → elle part ; sinon la ferme du serveur est relue, et adoptée si un autre appareil
   * l'a changée. Sur un ordinateur, la page reste « visible » pendant qu'on joue sur le
   * téléphone : sans cette relève, elle garderait sa vieille ferme jusqu'au prochain geste.
   * Pas encore rattaché (première lecture ratée) : nouvel essai, sinon le joueur resterait devant
   * une ferme neuve. Choix de ferme en attente ou ferme refusée : rien.
   */
  async releve(): Promise<void> {
    const c = this.compte;
    if (!c || this.choix || this.refuse || this.enCours || this.echangeEnCours) return;
    if (this.releveEnCours) return;
    this.releveEnCours = true;
    try {
      await this.relire({ annoncer: false });
    } finally {
      this.releveEnCours = false;
    }
  }

  /** Retour au premier plan (et démarrage) : relit la ferme du serveur. */
  async relire({ annoncer = true }: { annoncer?: boolean } = {}): Promise<void> {
    const c = this.compte;
    if (!c) return;
    if (c.revision === null) return this.rattacher();
    // Une action attend (ou a été refusée) : la ferme de l'appareil reste, rien n'est relu.
    if (c.enAttente) return this.envoyer();
    const r = await this.d.api.lireFerme();
    const apres = this.compte;
    if (!apres || !this.memeEntree(c)) return;
    if (!r.ok) {
      if (r.erreur === 'nonConnecte') this.sessionRefusee(c);
      else this.horsLigne = true;
      this.signaler();
      return;
    }
    this.horsLigne = false;
    const { ferme, revision } = r.donnees;
    const revisionConnue = apres.revision ?? 0;
    // Un échange (cadeau) en route écrit lui-même la nouvelle révision : il l'adopte.
    if (
      ferme &&
      revision > revisionConnue &&
      !apres.enAttente &&
      !this.enCours &&
      !this.echangeEnCours
    ) {
      const serveur = validerFerme(ferme);
      // Rien n'attendait : la ferme de l'appareil est déjà sur le serveur, pas de copie.
      if (serveur) {
        this.adopter(serveur, revision, false);
        if (annoncer) this.d.onAnnonce?.('conflit');
      }
    }
    this.signaler();
  }

  /**
   * Connecté mais pas encore rattaché : compte sans ferme → la ferme de l'appareil y part ;
   * ferme de l'appareil neuve → celle du compte ; deux fermes avec de la progression → choix.
   */
  async rattacher(): Promise<void> {
    const c = this.compte;
    if (!c) return;
    const r = await this.d.api.lireFerme();
    // Un autre onglet l'a rattaché pendant la lecture : sa ferme est la bonne.
    if (!this.memeEntree(c) || this.compte?.revision !== null) return;
    if (!r.ok) {
      if (r.erreur === 'nonConnecte') this.sessionRefusee(c);
      else this.horsLigne = true;
      this.signaler();
      return;
    }
    this.horsLigne = false;
    const serveur = r.donnees.ferme ? validerFerme(r.donnees.ferme) : null;
    const revision = r.donnees.revision;
    // Le compte a une ferme, mais illisible ici (abîmée, ou d'une version plus récente du jeu) :
    // surtout ne pas envoyer celle de l'appareil par-dessus.
    if (serveur === null && revision > 0) {
      this.refuser();
      this.signaler();
      return;
    }
    switch (decisionConnexion(this.d.fermeLocale(), serveur)) {
      case 'envoyer':
        this.changer({ revision, enAttente: true });
        await this.envoyer();
        break;
      case 'adopter':
        // Ferme de l'appareil neuve : rien à garder.
        this.adopter(serveur!, revision, false);
        break;
      case 'choisir':
        this.choix = { serveur: serveur!, revision };
        break;
    }
    this.signaler();
  }

  /** Réponse à « Quelle ferme garder ? ». L'autre ferme part en copie de secours. */
  async choisir(garder: 'compte' | 'appareil'): Promise<void> {
    const choix = this.choix;
    if (!choix || !this.compte) return;
    this.choix = null;
    if (garder === 'compte') {
      this.adopter(choix.serveur, choix.revision, true);
      this.signaler();
      return;
    }
    copierSecours(this.d.stockage, choix.serveur, this.d.maintenant());
    this.changer({ revision: choix.revision, enAttente: true });
    await this.envoyer();
  }

  /** Compte créé : la ferme envoyée (`fermePourNouveauCompte`) est devenue celle du compte. */
  compteCree(session: Session, joueur: Joueur, ferme: unknown, revision: number) {
    this.annulerMinuteur();
    this.libererAppareil(joueur.id);
    const entree = this.d.maintenant();
    ecrireCompte(this.d.stockage, { session, joueur, revision, enAttente: false, entree });
    const serveur = validerFerme(ferme);
    // Le serveur rend notre propre ferme : pas de copie de secours.
    if (serveur) this.adopter(serveur, revision, false);
    this.horsLigne = false;
    this.refuse = false;
    this.choix = null;
    this.signaler();
  }

  /**
   * Ferme envoyée à la création d'un compte : celle de l'appareil, sauf si elle appartient à un
   * joueur dont la session a expiré (voir `CLE_DERNIER_JOUEUR`) : alors une ferme neuve.
   */
  fermePourNouveauCompte(): Ferme {
    return lireDernierJoueur(this.d.stockage) === null
      ? this.d.fermeLocale()
      : creerFerme(this.d.maintenant());
  }

  /**
   * Un joueur entre (ou crée son compte) après l'expiration de la session d'un autre : la ferme
   * de l'autre part en copie de secours, l'appareil repart d'une ferme neuve.
   */
  private libererAppareil(joueurId: string) {
    const dernier = lireDernierJoueur(this.d.stockage);
    if (dernier === null) return;
    ecrireDernierJoueur(this.d.stockage, null);
    if (dernier === joueurId) return;
    copierSecours(this.d.stockage, this.d.fermeLocale(), this.d.maintenant());
    this.d.remplacerFerme(creerFerme(this.d.maintenant()));
  }

  /**
   * Entrée dans un compte, sans toucher à sa ferme : la page des jeux note le compte
   * (`revision: null`), et la ferme se rattache toute seule en s'ouvrant (`relire`).
   */
  noterEntree(session: Session, joueur: Joueur) {
    this.annulerMinuteur();
    this.libererAppareil(joueur.id);
    const entree = this.d.maintenant();
    ecrireCompte(this.d.stockage, { session, joueur, revision: null, enAttente: false, entree });
    this.horsLigne = false;
    this.refuse = false;
    this.choix = null;
    this.signaler();
  }

  /**
   * Avatar ou pseudo changé, ici ou sur un autre appareil. `avant`, pour une simple lecture : le
   * joueur quand la question est partie ; s'il a changé depuis, la réponse est déjà vieille. Sans
   * lui, le serveur vient d'accepter le changement : c'est lui qui compte.
   */
  noterProfil({ id, pseudo, avatar }: ProfilJoueur, avant?: ProfilJoueur) {
    const c = this.compte;
    if (!c || c.joueur.id !== id) return;
    if (avant && (c.joueur.pseudo !== avant.pseudo || c.joueur.avatar !== avant.avatar)) return;
    if (pseudo === c.joueur.pseudo && avatar === c.joueur.avatar) return;
    ecrireCompte(this.d.stockage, { ...c, joueur: { ...c.joueur, pseudo, avatar } });
    this.signaler();
  }

  /** Entrée dans un compte : on lit sa ferme pour décider (voir `rattacher`). */
  async compteEntre(session: Session, joueur: Joueur): Promise<void> {
    this.noterEntree(session, joueur);
    await this.rattacher();
  }

  /**
   * « Se déconnecter » : dernier envoi s'il le faut (au mieux), puis la session est effacée.
   * `viderAppareil` (compte obligatoire) : la ferme est rangée dans le compte, l'appareil repart
   * d'une ferme neuve pour le joueur suivant (une action pas encore envoyée part aussi en copie
   * de secours sur l'appareil). Rend la fin du dernier envoi (à attendre avant de changer de page).
   */
  sortir(options: { viderAppareil?: boolean } = {}): Promise<unknown> {
    // Un envoi déjà parti se termine aussi avant de changer de page.
    let envoi: Promise<unknown> = this.attendreEnvoi();
    const c = this.compte;
    const locale = this.d.fermeLocale();
    if (c && c.enAttente && c.revision !== null && !this.enCours) {
      envoi = this.d.api.enregistrerFerme(locale, c.revision, { keepalive: true });
    }
    this.annulerMinuteur();
    effacerCompte(this.d.stockage);
    this.choix = null;
    this.horsLigne = false;
    this.refuse = false;
    if (options.viderAppareil) {
      // Toujours une copie de secours (ignorée si la ferme est neuve ou déjà copiée) : la ferme
      // n'est peut-être pas encore sur le serveur (rattachement raté, envoi pas confirmé).
      copierSecours(this.d.stockage, locale, this.d.maintenant());
      ecrireDernierJoueur(this.d.stockage, null);
      this.d.remplacerFerme(creerFerme(this.d.maintenant()));
    }
    this.signaler();
    return envoi;
  }

  /**
   * « Se déconnecter » d'un compte en pause : le serveur ne prend plus rien. Ce qui n'est pas parti
   * reste sur l'appareil, au nom de ce joueur, comme après une session expirée : à son retour,
   * « Quelle ferme garder ? ». Sinon, comme `sortir`.
   */
  async sortirEnPause(): Promise<void> {
    await this.attendreEnvoi();
    const c = this.compte;
    if (!c) return;
    if (!c.enAttente && c.revision !== null) {
      await this.sortir({ viderAppareil: true });
      return;
    }
    ecrireDernierJoueur(this.d.stockage, c.joueur.id);
    this.annulerMinuteur();
    effacerCompte(this.d.stockage);
    this.choix = null;
    this.horsLigne = false;
    this.refuse = false;
    this.signaler();
  }

  /** Attend la fin de l'envoi en cours (s'il y en a un). */
  private attendreEnvoi(): Promise<void> {
    if (!this.enCours) return Promise.resolve();
    return new Promise((fin) => this.finEnvoi.push(fin));
  }

  /**
   * J5 : offrir ou ouvrir un cadeau. Le serveur relit la ferme, applique la règle et rend la
   * ferme enregistrée. Dans l'ordre : les actions en attente partent d'abord ; la requête part
   * avec la révision connue ; sur 409, la ferme du serveur est adoptée et la requête repart une
   * fois ; la ferme rendue remplace celle de l'appareil (copie de secours d'abord). Aucun envoi
   * de la synchro pendant ce temps. Rend la ferme d'avant et celle d'après (pour les annonces).
   * Un seul échange à la fois : un double appui reçoit la réponse du premier, rien ne repart.
   */
  echanger(
    requete: (revision: number) => Promise<Reponse<{ ferme: unknown; revision: number }>>,
  ): ReturnType<Synchro['echangerUneFois']> {
    if (this.echangeCourant) return this.echangeCourant;
    const courant = this.echangerUneFois(requete).finally(() => {
      if (this.echangeCourant === courant) this.echangeCourant = null;
    });
    this.echangeCourant = courant;
    return courant;
  }

  private async echangerUneFois(
    requete: (revision: number) => Promise<Reponse<{ ferme: unknown; revision: number }>>,
  ): Promise<{ ok: true; avant: Ferme; apres: Ferme } | { ok: false; erreur: CodeErreur }> {
    // 1. Les actions en attente d'abord (deux tours au plus : une action a pu tomber pendant).
    for (let tour = 0; tour < 3; tour++) {
      await this.attendreEnvoi();
      const c = this.compte;
      if (!c || !c.enAttente || c.revision === null || this.refuse) break;
      await this.envoyer();
      // Pas de réseau ou ferme refusée : inutile d'insister, le cadeau attendra.
      if (this.horsLigne || this.refuse) break;
    }
    const c = this.compte;
    if (!c) return { ok: false, erreur: 'nonConnecte' };
    if (c.revision === null) return { ok: false, erreur: 'reseau' };
    if (c.enAttente) return { ok: false, erreur: this.refuse ? 'interne' : 'reseau' };
    const pareil = () => this.memeEntree(c);

    this.echangeEnCours = true;
    this.signaler();
    try {
      let r = await requete(c.revision);
      if (!pareil()) return { ok: false, erreur: 'nonConnecte' };
      // 2. L'autre appareil a joué : sa ferme d'abord (rien n'attendait ici), puis un seul nouvel essai.
      if (!r.ok && r.erreur === 'conflit' && r.conflit) {
        const serveur = validerFerme(r.conflit.ferme);
        if (!serveur) return { ok: false, erreur: 'interne' };
        this.adopter(serveur, r.conflit.revision, false);
        r = await requete(r.conflit.revision);
        if (!pareil()) return { ok: false, erreur: 'nonConnecte' };
      }
      if (!r.ok) {
        if (r.erreur === 'nonConnecte' && !this.sessionRefusee(c)) {
          return { ok: false, erreur: 'reseau' };
        }
        return { ok: false, erreur: r.erreur };
      }
      const serveur = validerFerme(r.donnees.ferme);
      if (!serveur) return { ok: false, erreur: 'interne' };
      // 3. La ferme du serveur fait foi : celle de l'appareil part en secours avant.
      const avant = this.d.fermeLocale();
      this.adopter(serveur, r.donnees.revision, true);
      return { ok: true, avant, apres: this.d.fermeLocale() };
    } finally {
      this.echangeEnCours = false;
      this.signaler();
      if (this.relancer) {
        this.relancer = false;
        void this.envoyer();
      }
    }
  }

  /**
   * Avant de quitter la ferme pour une autre page (« Changer de jeu », « Se déconnecter ») : les actions en attente partent et
   * leur réponse est notée. Sinon, au retour, la révision de l'appareil serait en retard et la
   * ferme passerait pour changée ailleurs.
   */
  async finir(): Promise<void> {
    await this.attendreEnvoi();
    await this.envoyer();
  }

  /** La page passe en arrière-plan (ou se ferme) : envoi tout de suite, en `keepalive`. */
  quandCache() {
    void this.envoyer({ keepalive: true });
  }

  /** À arrêter quand l'écran disparaît. */
  arreter() {
    this.annulerMinuteur();
  }
}
