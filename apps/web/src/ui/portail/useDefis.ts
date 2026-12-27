import { useEffect, useState } from 'react';
import type { AttenteDefi } from '@foliii/protocol';
import type { Api } from '../api';

/**
 * Les défis des amis qui attendent le joueur, dans tous les jeux, relus à chaque retour sur la page.
 * Sans réseau, rien ne s'affiche : ils se jouent avec Internet.
 */
export function useDefis(api: Pick<Api, 'defis'>, joueurId: string | null): AttenteDefi[] {
  const [lus, setLus] = useState<{ joueurId: string; defis: AttenteDefi[] } | null>(null);
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    const lire = async () => {
      if (document.visibilityState === 'hidden') return;
      const r = await api.defis();
      if (!parti && r.ok) setLus({ joueurId, defis: r.donnees.defis });
    };
    void lire();
    const relire = () => void lire();
    document.addEventListener('visibilitychange', relire);
    window.addEventListener('pageshow', relire);
    return () => {
      parti = true;
      document.removeEventListener('visibilitychange', relire);
      window.removeEventListener('pageshow', relire);
    };
  }, [api, joueurId]);
  return lus !== null && lus.joueurId === joueurId ? lus.defis : [];
}
