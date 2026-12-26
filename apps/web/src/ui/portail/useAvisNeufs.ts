import { useEffect, useState } from 'react';
import type { Api } from '../api';

/**
 * Combien d'avis attendent l'admin (demande de Fabio, 26 décembre 2026) : relus à l'ouverture de la
 * page, à chaque retour dessus et en sortant de ses outils (`actif` repasse à vrai). 0 pour les autres.
 */
export function useAvisNeufs(api: Pick<Api, 'listerAvis'>, actif: boolean): number {
  const [neufs, setNeufs] = useState(0);
  useEffect(() => {
    if (!actif) return;
    let parti = false;
    const lire = () => {
      if (document.visibilityState === 'hidden') return;
      void api.listerAvis().then((r) => {
        if (!parti && r.ok) setNeufs(r.donnees.avis.filter((a) => !a.lu).length);
      });
    };
    lire();
    document.addEventListener('visibilitychange', lire);
    window.addEventListener('pageshow', lire);
    return () => {
      parti = true;
      document.removeEventListener('visibilitychange', lire);
      window.removeEventListener('pageshow', lire);
    };
  }, [api, actif]);
  return neufs;
}
