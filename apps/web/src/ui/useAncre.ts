import { useEffect, useRef } from 'react';

/**
 * Une notification touchée ouvre la page avec une ancre (`ANCRES_NOTIFICATIONS`) : dès que l'écran
 * est prêt, `ouvrir` montre la bonne fenêtre, et l'ancre s'efface de l'adresse.
 */
export function useAncre(
  ancres: readonly string[],
  pret: boolean,
  ouvrir: (ancre: string) => void,
) {
  const dernier = useRef({ ancres, ouvrir });
  useEffect(() => {
    dernier.current = { ancres, ouvrir };
  });
  useEffect(() => {
    if (!pret) return;
    const lire = () => {
      const { hash, pathname, search } = location;
      if (!dernier.current.ancres.includes(hash)) return;
      history.replaceState(history.state, '', pathname + search);
      dernier.current.ouvrir(hash);
    };
    lire();
    window.addEventListener('hashchange', lire);
    return () => window.removeEventListener('hashchange', lire);
  }, [pret]);
}
