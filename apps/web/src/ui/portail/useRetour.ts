import { useEffect, useState } from 'react';

/**
 * Change à chaque retour sur la page (depuis un jeu, un autre onglet, ou après une coupure) : ce
 * qui vient du serveur est à relire. Une page revenue telle quelle ne se recharge pas d'elle-même.
 */
export function useRetour(): number {
  const [retour, setRetour] = useState(0);
  useEffect(() => {
    const revenir = () => {
      if (document.visibilityState !== 'hidden') setRetour((n) => n + 1);
    };
    // Au premier affichage aussi, `pageshow` arrive : seul un retour du cache compte ici.
    const revenue = (e: PageTransitionEvent) => {
      if (e.persisted) revenir();
    };
    document.addEventListener('visibilitychange', revenir);
    window.addEventListener('pageshow', revenue);
    window.addEventListener('online', revenir);
    return () => {
      document.removeEventListener('visibilitychange', revenir);
      window.removeEventListener('pageshow', revenue);
      window.removeEventListener('online', revenir);
    };
  }, []);
  return retour;
}
