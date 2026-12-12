import { useEffect, useRef } from 'react';

/**
 * Boucle de jeu (requestAnimationFrame) active seulement pendant la partie. Le pas de temps
 * est en secondes ; il est plafonné par la logique (plafonnerDt) pour qu'un onglet en pause ne
 * fasse pas sauter la partie.
 */
export function useBoucle(actif: boolean, pas: (dt: number) => void): void {
  const rappel = useRef(pas);
  useEffect(() => {
    rappel.current = pas;
  });
  useEffect(() => {
    if (!actif) return;
    let avant = performance.now();
    let id = requestAnimationFrame(function tour(maintenant) {
      rappel.current((maintenant - avant) / 1000);
      avant = maintenant;
      id = requestAnimationFrame(tour);
    });
    return () => cancelAnimationFrame(id);
  }, [actif]);
}
