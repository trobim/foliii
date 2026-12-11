import { useEffect, useState } from 'react';

const REQUETE = '(prefers-reduced-motion: reduce)';

function lire(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(REQUETE).matches;
}

/** Vrai si le joueur a demandé moins d'animations (réglage du système), suivi en direct. */
export function useMouvementReduit(): boolean {
  const [reduit, setReduit] = useState(lire);
  useEffect(() => {
    const mq = window.matchMedia?.(REQUETE);
    if (!mq) return;
    const changer = () => setReduit(mq.matches);
    changer();
    mq.addEventListener('change', changer);
    return () => mq.removeEventListener('change', changer);
  }, []);
  return reduit;
}
