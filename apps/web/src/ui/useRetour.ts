import { useEffect, useRef } from 'react';

/** Retrait de l'étape d'historique, différé : un remontage immédiat (StrictMode) la garde. */
let retrait: number | null = null;

/**
 * Le bouton Retour du téléphone ferme un écran plein au lieu de quitter le jeu : une étape
 * d'historique est posée à l'ouverture, et retirée si l'écran se ferme autrement.
 */
export function useRetour(ouvert: boolean, fermer: () => void): void {
  const refFermer = useRef(fermer);
  useEffect(() => {
    refFermer.current = fermer;
  });
  useEffect(() => {
    if (!ouvert) return;
    if (retrait !== null) {
      window.clearTimeout(retrait);
      retrait = null;
    } else window.history.pushState({ ecranPlein: true }, '');
    let revenu = false;
    const retour = () => {
      revenu = true;
      refFermer.current();
    };
    window.addEventListener('popstate', retour);
    return () => {
      window.removeEventListener('popstate', retour);
      if (revenu) return;
      retrait = window.setTimeout(() => {
        retrait = null;
        if ((window.history.state as { ecranPlein?: boolean } | null)?.ecranPlein) {
          window.history.back();
        }
      }, 0);
    };
  }, [ouvert]);
}
