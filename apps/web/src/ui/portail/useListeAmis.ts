import { useCallback, useEffect, useState } from 'react';
import type { ListeAmis } from '@foliii/protocol';
import type { Api } from '../api';

export type ApiAmisPortail = Pick<
  Api,
  | 'listeAmis'
  | 'numeroAmi'
  | 'ajouterAmi'
  | 'suggestionsAmis'
  | 'accepterAmi'
  | 'refuserAmi'
  | 'retirerAmi'
>;

/** Mes amis et mes demandes, relus à chaque retour sur la page. null : pas encore lus. */
export function useListeAmis(api: Pick<Api, 'listeAmis'>, joueurId: string | null) {
  const [lue, setLue] = useState<{ joueurId: string; liste: ListeAmis } | null>(null);
  const relire = useCallback(async () => {
    if (joueurId === null) return null;
    const r = await api.listeAmis();
    if (!r.ok) return r.erreur;
    setLue({ joueurId, liste: r.donnees });
    return null;
  }, [api, joueurId]);
  useEffect(() => {
    const lire = () => {
      if (document.visibilityState !== 'hidden') void relire();
    };
    lire();
    document.addEventListener('visibilitychange', lire);
    window.addEventListener('pageshow', lire);
    return () => {
      document.removeEventListener('visibilitychange', lire);
      window.removeEventListener('pageshow', lire);
    };
  }, [relire]);
  return { liste: lue !== null && lue.joueurId === joueurId ? lue.liste : null, relire };
}
