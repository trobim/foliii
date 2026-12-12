import { avancerFerme, type Ferme } from '@foliii/game-core';
import type { Joueur, Session } from '@foliii/protocol';
import type { Api } from './api';
import {
  aDeLaProgression,
  copierSecours,
  ecrireCompte,
  effacerCompte,
  lireCompte,
  type CompteLocal,
} from './compte';
import { validerFerme, type Stockage } from './sauvegarde';

/**
 * J4 : la ferme suit le compte d'un appareil à l'autre (contrat J4, « Concurrence par numéro de
 * révision »). Logique sans navigateur (minuteurs et horloge injectés), testée dans
 * synchro.test.ts ; `useSynchro` la branche sur l'écran.
 *
 * - Le jeu continue de simuler la ferme sur l'appareil (cache hors ligne, écrit comme avant).
 * - Une action du joueur part 3 s plus tard (les actions rapprochées partent ensemble) ; les
 *   tics de l'horloge seuls n'envoient rien. En arrière-plan, envoi immédiat (`keepalive`).
 * - Au retour au premier plan, relecture : si le serveur a une révision plus récente et que rien
 *   n'attend d'être envoyé, sa ferme est adoptée (avancée à maintenant). Un 409 l'adopte aussi.
 * - Avant tout remplacement, la ferme de l'appareil part en copie de secours.
 */

export type EtatSynchro = 'sauve' | 'enAttente' | 'horsLigne';

/** Délai entre une action du joueur et l'envoi (les actions de ce laps partent ensemble). */
export const DELAI_ENVOI_MS = 3000;
/** Tant que des actions attendent (hors ligne), nouvel essai à ce rythme. */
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
  /** Remplace la ferme de l'appareil (déjà avancée à maintenant). */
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

export class Synchro {
  private readonly d: Required<Omit<DepsSynchro, 'onChange' | 'onAnnonce'>> &
    Pick<DepsSynchro, 'onChange' | 'onAnnonce'>;
  private minuteur: unknown = null;
  private enCours = false;
  private relancer = false;
  /** Actions faites depuis le lancement (pour savoir si une action est arrivée pendant l'envoi). */
  private actions = 0;
  private horsLigne = false;
  /** Choix de ferme en attente (connexion sur un appareil qui a déjà une ferme). */
  choix: ChoixFerme | null = null;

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
    if (this.horsLigne) return 'horsLigne';
    const c = this.compte;
    return c && (c.enAttente || this.enCours || c.revision === null) ? 'enAttente' : 'sauve';
  }

  private changer(maj: Partial<CompteLocal>) {
    const c = this.compte;
    if (c) ecrireCompte(this.d.stockage, { ...c, ...maj });
  }

  private signaler() {
    this.d.onChange?.();
  }

  /** Copie de secours de la ferme locale, puis la ferme du serveur avancée à maintenant. */
  private adopter(serveur: Ferme, revision: number) {
    copierSecours(this.d.stockage, this.d.fermeLocale());
    this.d.remplacerFerme(avancerFerme(serveur, this.d.maintenant()));
    this.changer({ revision, enAttente: false });
    this.horsLigne = false;
  }

  private deconnecter() {
    this.annulerMinuteur();
    effacerCompte(this.d.stockage);
    this.choix = null;
    this.horsLigne = false;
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

  /** Une action du joueur a changé la ferme : envoi dans DELAI_ENVOI_MS (regroupé). */
  actionFaite() {
    const c = this.compte;
    if (!c) return;
    this.actions += 1;
    if (!c.enAttente) this.changer({ enAttente: true });
    if (c.revision !== null) this.planifier(DELAI_ENVOI_MS);
    this.signaler();
  }

  /** Envoie la ferme si une action attend. `keepalive` : la page passe en arrière-plan. */
  async envoyer(opts: { keepalive?: boolean } = {}): Promise<void> {
    const c = this.compte;
    if (!c || c.revision === null || !c.enAttente) return;
    if (this.enCours) {
      this.relancer = true;
      return;
    }
    this.annulerMinuteur();
    this.enCours = true;
    const actionsAvant = this.actions;
    this.signaler();
    const r = await this.d.api.enregistrerFerme(this.d.fermeLocale(), c.revision, opts);
    this.enCours = false;
    // Sorti pendant l'envoi : rien à noter.
    if (this.compte?.session.refreshToken !== c.session.refreshToken) {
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
      if (serveur) {
        this.adopter(serveur, r.conflit.revision);
        this.d.onAnnonce?.('conflit');
      } else {
        this.horsLigne = true;
      }
    } else if (r.erreur === 'nonConnecte') {
      this.deconnecter();
    } else {
      // Pas de réseau, panne du serveur : tout reste sur l'appareil, nouvel essai plus tard.
      this.horsLigne = true;
      this.planifier(RELANCE_MS);
    }
    if (this.relancer) {
      this.relancer = false;
      void this.envoyer();
    }
    this.signaler();
  }

  /** Retour au premier plan (et démarrage) : relit la ferme du serveur. */
  async relire(): Promise<void> {
    const c = this.compte;
    if (!c) return;
    if (c.revision === null) return this.rattacher();
    if (c.enAttente) return this.envoyer();
    const r = await this.d.api.lireFerme();
    const apres = this.compte;
    if (!apres || apres.session.refreshToken !== c.session.refreshToken) return;
    if (!r.ok) {
      if (r.erreur === 'nonConnecte') this.deconnecter();
      else this.horsLigne = true;
      this.signaler();
      return;
    }
    this.horsLigne = false;
    const { ferme, revision } = r.donnees;
    const revisionConnue = apres.revision ?? 0;
    if (ferme && revision > revisionConnue && !apres.enAttente && !this.enCours) {
      const serveur = validerFerme(ferme);
      if (serveur) {
        this.adopter(serveur, revision);
        this.d.onAnnonce?.('conflit');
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
    if (this.compte?.session.refreshToken !== c.session.refreshToken) return;
    if (!r.ok) {
      if (r.erreur === 'nonConnecte') this.deconnecter();
      else this.horsLigne = true;
      this.signaler();
      return;
    }
    this.horsLigne = false;
    const serveur = r.donnees.ferme ? validerFerme(r.donnees.ferme) : null;
    const revision = r.donnees.revision;
    switch (decisionConnexion(this.d.fermeLocale(), serveur)) {
      case 'envoyer':
        this.changer({ revision, enAttente: true });
        await this.envoyer();
        break;
      case 'adopter':
        this.adopter(serveur!, revision);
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
      this.adopter(choix.serveur, choix.revision);
      this.signaler();
      return;
    }
    copierSecours(this.d.stockage, choix.serveur);
    this.changer({ revision: choix.revision, enAttente: true });
    await this.envoyer();
  }

  /** Compte créé : la ferme de l'appareil est devenue celle du compte (relue par le serveur). */
  compteCree(session: Session, joueur: Joueur, ferme: unknown, revision: number) {
    this.annulerMinuteur();
    ecrireCompte(this.d.stockage, { session, joueur, revision, enAttente: false });
    const serveur = validerFerme(ferme);
    if (serveur) this.adopter(serveur, revision);
    this.horsLigne = false;
    this.choix = null;
    this.signaler();
  }

  /** Entrée dans un compte : on lit sa ferme pour décider (voir `rattacher`). */
  async compteEntre(session: Session, joueur: Joueur): Promise<void> {
    this.annulerMinuteur();
    ecrireCompte(this.d.stockage, { session, joueur, revision: null, enAttente: false });
    this.horsLigne = false;
    this.choix = null;
    this.signaler();
    await this.rattacher();
  }

  /** « Sortir » : dernier envoi s'il le faut (au mieux), puis la session est effacée. */
  sortir() {
    const c = this.compte;
    if (c && c.enAttente && c.revision !== null && !this.enCours) {
      void this.d.api.enregistrerFerme(this.d.fermeLocale(), c.revision, { keepalive: true });
    }
    this.annulerMinuteur();
    effacerCompte(this.d.stockage);
    this.choix = null;
    this.horsLigne = false;
    this.signaler();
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
