import { useEffect, useState } from 'react';
import type { Api } from '../api';

const RIEN = { avis: 0, plantages: 0 };

/**
 * Combien d'avis et de plantages attendent l'admin (demandes de Fabio, 26 et 27 décembre 2026) :
 * relus à l'ouverture de la page, à chaque retour dessus et en sortant de ses outils (`actif`
 * repasse à vrai). Rien pour les autres.
 */
export function useAdminNeufs(
  api: Pick<Api, 'listerAvis' | 'listerPlantages'>,
  actif: boolean,
): typeof RIEN {
  const [neufs, setNeufs] = useState(RIEN);
  useEffect(() => {
    if (!actif) return;
    let parti = false;
    const garder = (suite: Partial<typeof RIEN>) => {
      if (!parti) setNeufs((n) => ({ ...n, ...suite }));
    };
    const lire = () => {
      if (document.visibilityState === 'hidden') return;
      void api.listerAvis().then((r) => {
        if (r.ok) garder({ avis: r.donnees.avis.filter((a) => !a.lu).length });
      });
      void api.listerPlantages().then((r) => {
        if (r.ok) garder({ plantages: r.donnees.plantages.filter((p) => !p.repare).length });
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
