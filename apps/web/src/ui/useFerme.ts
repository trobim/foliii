import { useCallback, useEffect, useState } from 'react';
import { agir, avancerFerme, type Action, type Ferme, type Resultat } from '@foliii/game-core';
import {
  CLE_SAUVEGARDE,
  decoderFerme,
  ecrireFerme,
  laPlusRecente,
  lireFerme,
  ouvrirFerme,
  type Stockage,
} from './sauvegarde';

/** L'horloge avance la ferme toutes les 5 secondes (contrat d'écran J1). */
export const TIC_MS = 5000;

/**
 * La ferme du joueur : chargée au démarrage, avancée par l'horloge, sauvegardée à chaque changement.
 * Deux onglets ouverts : chacun adopte la ferme de l'autre dès qu'elle est plus récente.
 */
export function useFerme(stockage: Stockage) {
  const [ferme, setFerme] = useState<Ferme>(() => ouvrirFerme(stockage, Date.now()));

  // N'écrase jamais une ferme plus récente écrite par un autre onglet (voir `ecrireFerme`).
  useEffect(() => {
    ecrireFerme(stockage, ferme);
  }, [stockage, ferme]);

  // À chaque tic, on rattrape aussi la ferme de l'autre onglet si l'événement `storage` a été manqué.
  useEffect(() => {
    const id = window.setInterval(
      () => setFerme((f) => avancerFerme(laPlusRecente(f, lireFerme(stockage)), Date.now())),
      TIC_MS,
    );
    return () => window.clearInterval(id);
  }, [stockage]);

  useEffect(() => {
    const ecouter = (e: StorageEvent) => {
      if (e.key !== CLE_SAUVEGARDE) return;
      const lue = decoderFerme(e.newValue);
      setFerme((f) => laPlusRecente(f, lue));
    };
    window.addEventListener('storage', ecouter);
    return () => window.removeEventListener('storage', ecouter);
  }, []);

  const faire = useCallback(
    (action: Action): Resultat => {
      const resultat = agir(ferme, action, Date.now());
      setFerme(resultat.ferme);
      return resultat;
    },
    [ferme],
  );

  return { ferme, faire };
}
