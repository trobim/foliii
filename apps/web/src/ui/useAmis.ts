import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Nouvelles } from '@foliii/protocol';
import type { Api } from './api';
import { aDuNouveau, Releve } from './amis';

/**
 * J5 : la boîte aux lettres relevée par l'API (pas de Realtime) : à l'ouverture du jeu ou à
 * l'entrée dans un compte, au retour au premier plan, et toutes les `AMIS.releveSecondes` tant
 * que le jeu est visible. Sans compte (`joueurId` nul), rien ne part et le drapeau reste baissé.
 */
export function useAmis(api: Pick<Api, 'nouvelles'>, joueurId: string | null) {
  /** Nouvelles d'un compte : celles d'un autre compte (après « Sortir ») ne comptent pas. */
  const [lues, setLues] = useState<{ joueurId: string; nouvelles: Nouvelles } | null>(null);

  const releve = useMemo(
    () =>
      new Releve({
        lire: () => api.nouvelles(),
        connecte: () => joueurId !== null,
        visible: () => document.visibilityState !== 'hidden',
        onNouvelles: (n) => setLues(n && joueurId ? { joueurId, nouvelles: n } : null),
      }),
    [api, joueurId],
  );

  useEffect(() => {
    if (joueurId === null) return;
    releve.demarrer();
    const visibilite = () => {
      if (document.visibilityState !== 'hidden') releve.premierPlan();
    };
    document.addEventListener('visibilitychange', visibilite);
    return () => {
      document.removeEventListener('visibilitychange', visibilite);
      releve.arreter();
    };
  }, [releve, joueurId]);

  const relever = useCallback(() => releve.relever(), [releve]);
  const nouvelles = lues && lues.joueurId === joueurId ? lues.nouvelles : null;

  return {
    /** Dernières nouvelles (`null` : pas encore relevées, ou pas de compte). */
    nouvelles,
    /** Le drapeau de la boîte aux lettres : un cadeau, un dessin ou une demande d'ami attend. */
    drapeau: aDuNouveau(nouvelles),
    relever,
  };
}
