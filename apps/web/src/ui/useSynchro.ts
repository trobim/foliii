import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import type { Ferme } from '@foliii/game-core';
import type { Joueur, Session } from '@foliii/protocol';
import { creerApi, type Api } from './api';
import { ecrireCompte, lireCompte } from './compte';
import type { Stockage } from './sauvegarde';
import {
  RELANCE_MS,
  Synchro,
  type AnnonceSynchro,
  type ChoixFerme,
  type EtatSynchro,
} from './synchro';

export interface CompteEcran {
  /** Le joueur connecté, ou null (jeu sans compte, comme avant). */
  joueur: Joueur | null;
  etat: EtatSynchro;
  /**
   * La ferme du compte a été lue au démarrage ou à la connexion (réponse, erreur ou hors ligne),
   * ou il n'y a pas de compte : l'accueil attend ce moment avant « Jouer » (aucune ferme qui
   * change sous les yeux en entrant).
   */
  lue: boolean;
  /** Deux fermes en conflit à la connexion : la carte « Quelle ferme garder ? ». */
  choix: ChoixFerme | null;
  api: Api;
  compteCree: (session: Session, joueur: Joueur, ferme: unknown, revision: number) => void;
  compteEntre: (session: Session, joueur: Joueur) => Promise<void>;
  choisir: (garder: 'compte' | 'appareil') => Promise<void>;
  /** Envoie ce qui attend et note la réponse, avant de changer de page. */
  finir: () => Promise<void>;
  sortir: (options?: { viderAppareil?: boolean }) => Promise<unknown>;
  /** Ferme à envoyer à la création d'un compte (neuve si elle appartient à un autre joueur). */
  fermePourNouveauCompte: () => Ferme;
  /** À appeler après chaque action du joueur (jamais pour un tic de l'horloge). */
  actionFaite: () => void;
  /** L'horloge a fait naître, grandir, ou une carte du Pérou est arrivée : envoi au compte. */
  evenementHorloge: () => void;
  /** J5 : offrir ou ouvrir un cadeau (voir `Synchro.echanger`). */
  echanger: Synchro['echanger'];
}

/** Le client de l'API (jetons du compte de l'appareil) et la synchro qui s'en sert. */
export function creerSynchro(
  stockage: Stockage,
  fermeLocale: () => Ferme,
  remplacerFerme: (ferme: Ferme) => void,
  onChange: () => void,
) {
  const api = creerApi({
    lireSession: () => lireCompte(stockage)?.session ?? null,
    ecrireSession: (session, ancienne) => {
      const c = lireCompte(stockage);
      // Réponse arrivée après « Sortir » ou pour un autre compte : ignorée.
      if (!c || c.session.refreshToken !== ancienne.refreshToken) return;
      // Session refusée (null) : la synchro le verra au prochain appel (nonConnecte).
      if (session) ecrireCompte(stockage, { ...c, session });
    },
  });
  const synchro = new Synchro({
    api,
    stockage,
    fermeLocale,
    remplacerFerme,
    maintenant: () => Date.now(),
    onChange,
  });
  return [api, synchro] as const;
}

/**
 * Branche la synchro (synchro.ts) sur la page : premier plan / arrière-plan, fermeture, relance
 * toutes les 60 s. Sans compte, aucune requête ne part : le jeu reste hors ligne comme avant.
 */
export function useSynchro(
  stockage: Stockage,
  fermeLocale: () => Ferme,
  remplacerFerme: (ferme: Ferme) => void,
  onAnnonce?: (a: AnnonceSynchro) => void,
): CompteEcran {
  const [, rafraichirEcran] = useReducer((n: number) => n + 1, 0);
  const [api, synchro] = useMemo(
    () => creerSynchro(stockage, fermeLocale, remplacerFerme, rafraichirEcran),
    [stockage, fermeLocale, remplacerFerme],
  );
  useEffect(() => synchro.ecouter(onAnnonce), [synchro, onAnnonce]);
  /** Première lecture de la ferme du compte (au démarrage, s'il y a un compte) pas finie. */
  const [demarrage, setDemarrage] = useState(() => synchro.joueur !== null);
  /** Lectures de la ferme du compte en cours après « Entrer ». */
  const [lectures, setLectures] = useState(0);
  const lire = useCallback((lecture: Promise<void>) => {
    setLectures((n) => n + 1);
    void lecture.catch(() => {}).finally(() => setLectures((n) => n - 1));
  }, []);

  // Démarrage, retour au premier plan, focus et toutes les RELANCE_MS : relecture (ou envoi si
  // une action attend) ; arrière-plan ou fermeture : envoi.
  useEffect(() => {
    void synchro
      .relire()
      .catch(() => {})
      .finally(() => setDemarrage(false));
    const visibilite = () => {
      if (document.visibilityState === 'hidden') synchro.quandCache();
      else void synchro.relire();
    };
    const quitter = () => synchro.quandCache();
    // Ordinateur : la fenêtre reprend la main (on revient du téléphone) → relève.
    const releve = () => {
      // Onglet caché : rien (le retour au premier plan relit de toute façon).
      if (document.visibilityState !== 'hidden') void synchro.releve();
    };
    const focus = releve;
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('pagehide', quitter);
    window.addEventListener('focus', focus);
    const relance = window.setInterval(releve, RELANCE_MS);
    return () => {
      document.removeEventListener('visibilitychange', visibilite);
      window.removeEventListener('pagehide', quitter);
      window.removeEventListener('focus', focus);
      window.clearInterval(relance);
      synchro.arreter();
    };
  }, [synchro]);

  const actionFaite = useCallback(() => synchro.actionFaite(), [synchro]);
  const evenementHorloge = useCallback(() => synchro.evenementHorloge(), [synchro]);
  const compteCree = useCallback<CompteEcran['compteCree']>(
    (...a) => synchro.compteCree(...a),
    [synchro],
  );
  const compteEntre = useCallback<CompteEcran['compteEntre']>(
    (...a) => {
      const lecture = synchro.compteEntre(...a);
      lire(lecture);
      return lecture;
    },
    [synchro, lire],
  );
  const choisir = useCallback<CompteEcran['choisir']>((g) => synchro.choisir(g), [synchro]);
  const finir = useCallback(() => synchro.finir(), [synchro]);
  const sortir = useCallback<CompteEcran['sortir']>((o) => synchro.sortir(o), [synchro]);
  const fermePourNouveauCompte = useCallback(() => synchro.fermePourNouveauCompte(), [synchro]);
  const echanger = useCallback<CompteEcran['echanger']>((r) => synchro.echanger(r), [synchro]);

  return {
    joueur: synchro.joueur,
    etat: synchro.etat,
    lue: !demarrage && lectures === 0,
    choix: synchro.choix,
    api,
    compteCree,
    compteEntre,
    choisir,
    finir,
    sortir,
    fermePourNouveauCompte,
    actionFaite,
    evenementHorloge,
    echanger,
  };
}
