import { useCallback, useEffect, useRef, useState } from 'react';
import {
  agir,
  avancerFerme,
  bilanAbsence,
  creerFerme,
  evenementsEntre,
  nouvelleVisite,
  type Action,
  type BilanAbsence,
  type Evenement,
  type Ferme,
  type Resultat,
} from '@foliii/game-core';
import {
  CLE_SAUVEGARDE,
  decoderFerme,
  ecrireFerme,
  ecrireFermeForcee,
  laPlusRecente,
  lireFerme,
  type Stockage,
} from './sauvegarde';
import type { AnnonceSynchro } from './synchro';
import { useSynchro } from './useSynchro';

/**
 * Ce que l'horloge change et que les copains voient (nouveaux cochons d'Inde, bébé devenu
 * adulte, carte du Pérou) : la ferme part vers le compte comme après une action, sinon la copie
 * du serveur (visite, cadeaux) resterait en retard jusqu'au prochain geste du joueur.
 */
const EVENEMENTS_A_ENVOYER: ReadonlySet<Evenement['type']> = new Set([
  'naissance',
  'devenuAdulte',
  'cartePostale',
]);

/** Un tic de l'horloge dont le compte doit être prévenu (voir EVENEMENTS_A_ENVOYER). */
export const aEnvoyerAuCompte = (evenements: readonly Evenement[]) =>
  evenements.some((e) => EVENEMENTS_A_ENVOYER.has(e.type));

/** L'horloge avance la ferme toutes les 5 secondes (contrat d'écran J1) : nid, bébés qui grandissent. */
export const TIC_MS = 5000;

/**
 * Ouverture : la ferme sauvegardée (comptée comme une visite) et ce qui s'est passé pendant
 * l'absence. S'il s'est passé quelque chose de notable, c'est la carte « Pendant ton absence »
 * (`bilan`) qui le raconte, au lieu des annonces de Piquou une par une.
 */
function ouvrir(stockage: Stockage, maintenant: number) {
  const lue = lireFerme(stockage);
  if (!lue) {
    return { ferme: creerFerme(maintenant), evenements: [] as Evenement[], bilan: null };
  }
  const ferme = nouvelleVisite(lue, maintenant);
  const evenements = evenementsEntre(lue, ferme);
  return { ferme, evenements, bilan: bilanAbsence(lue, ferme, evenements) };
}

/**
 * La ferme du joueur : chargée au démarrage, avancée par l'horloge, sauvegardée à chaque changement.
 * `onEvenements` reçoit ce que Piquou doit annoncer (naissances, pages du carnet…), au chargement,
 * à chaque tic et après chaque action. Au chargement, s'il y a un bilan d'absence, c'est
 * `onBilan` qui le reçoit à la place (sans son : le navigateur n'en joue pas avant un geste). `maintenant` est l'heure du dernier tic ou de la dernière
 * action : l'écran s'en sert pour la taille des bébés et la barre du nid.
 * Deux onglets ouverts : chacun adopte la ferme de l'autre dès qu'elle est plus récente.
 * J4 : avec un compte, la ferme suit le compte (`compte`, voir useSynchro.ts) ; sans compte, rien
 * ne change. `onSynchro` reçoit ce que Piquou doit dire (conflit, session expirée).
 */
export function useFerme(
  stockage: Stockage,
  onEvenements?: (e: Evenement[]) => void,
  onBilan?: (bilan: BilanAbsence) => void,
  onSynchro?: (a: AnnonceSynchro) => void,
) {
  const [depart] = useState(() => {
    const t = Date.now();
    return { t, ...ouvrir(stockage, t) };
  });
  const [ferme, setFerme] = useState<Ferme>(depart.ferme);
  const [maintenant, setMaintenant] = useState(depart.t);
  const refFerme = useRef(ferme);
  const refAnnonce = useRef(onEvenements);
  const refBilan = useRef(onBilan);
  // Rempli plus bas (la synchro a besoin de `changer`) : l'horloge s'en sert après une naissance.
  const refHorloge = useRef<() => void>(() => {});
  useEffect(() => {
    refAnnonce.current = onEvenements;
    refBilan.current = onBilan;
  });

  const changer = useCallback((suivante: Ferme, t: number, evenements: Evenement[]) => {
    refFerme.current = suivante;
    setFerme(suivante);
    setMaintenant(t);
    if (evenements.length > 0) refAnnonce.current?.(evenements);
  }, []);

  // Ce qui s'est passé pendant l'absence (naissance terminée, bébé devenu adulte…).
  const annonceDepart = useRef(false);
  useEffect(() => {
    if (annonceDepart.current) return;
    annonceDepart.current = true;
    if (depart.bilan) refBilan.current?.(depart.bilan);
    else if (depart.evenements.length > 0) refAnnonce.current?.(depart.evenements);
  }, [depart]);

  // N'écrase jamais une ferme plus récente écrite par un autre onglet (voir `ecrireFerme`).
  useEffect(() => {
    ecrireFerme(stockage, ferme);
  }, [stockage, ferme]);

  // À chaque tic, on rattrape aussi la ferme de l'autre onglet si l'événement `storage` a été manqué.
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      const base = laPlusRecente(refFerme.current, lireFerme(stockage));
      const suivante = avancerFerme(base, t);
      const evenements = evenementsEntre(base, suivante);
      changer(suivante, t, evenements);
      if (aEnvoyerAuCompte(evenements)) refHorloge.current();
    }, TIC_MS);
    return () => window.clearInterval(id);
  }, [stockage, changer]);

  useEffect(() => {
    const ecouter = (e: StorageEvent) => {
      if (e.key !== CLE_SAUVEGARDE) return;
      const lue = decoderFerme(e.newValue);
      const gardee = laPlusRecente(refFerme.current, lue);
      if (gardee !== refFerme.current) changer(gardee, Date.now(), []);
    };
    window.addEventListener('storage', ecouter);
    return () => window.removeEventListener('storage', ecouter);
  }, [changer]);

  // J4 : la ferme du compte (serveur) remplace celle de l'appareil, sans annonce d'événements.
  const fermeLocale = useCallback(() => refFerme.current, []);
  const remplacer = useCallback(
    (suivante: Ferme) => {
      ecrireFermeForcee(stockage, suivante);
      changer(suivante, Date.now(), []);
    },
    [stockage, changer],
  );
  const compte = useSynchro(stockage, fermeLocale, remplacer, onSynchro);
  const { actionFaite, evenementHorloge } = compte;
  useEffect(() => {
    refHorloge.current = evenementHorloge;
  });

  const faire = useCallback(
    (action: Action): Resultat => {
      const t = Date.now();
      const resultat = agir(refFerme.current, action, t);
      changer(resultat.ferme, t, resultat.evenements);
      // Les actions du joueur partent vers le compte (et, à l'horloge, EVENEMENTS_A_ENVOYER).
      if (resultat.ok) actionFaite();
      return resultat;
    },
    [changer, actionFaite],
  );

  return { ferme, faire, maintenant, compte, fermeLocale };
}
