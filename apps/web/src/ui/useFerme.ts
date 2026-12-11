import { useCallback, useEffect, useState } from 'react';
import { agir, avancerFerme, type Action, type Ferme, type Resultat } from '@foliii/game-core';
import { ecrireFerme, ouvrirFerme, type Stockage } from './sauvegarde';

/** L'horloge avance la ferme toutes les 5 secondes (contrat d'écran J1). */
export const TIC_MS = 5000;

/** La ferme du joueur : chargée au démarrage, avancée par l'horloge, sauvegardée à chaque changement. */
export function useFerme(stockage: Stockage) {
  const [ferme, setFerme] = useState<Ferme>(() => ouvrirFerme(stockage, Date.now()));

  useEffect(() => {
    ecrireFerme(stockage, ferme);
  }, [stockage, ferme]);

  useEffect(() => {
    const id = window.setInterval(() => setFerme((f) => avancerFerme(f, Date.now())), TIC_MS);
    return () => window.clearInterval(id);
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
