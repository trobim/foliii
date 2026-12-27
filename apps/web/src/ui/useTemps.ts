import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { suivreTemps, type SuiviTemps } from '@foliii/navigateur/temps';
import type { JeuCompte } from '@foliii/protocol';
import type { Api } from './api';

/**
 * Le temps joué et les limites des parents (packages/navigateur, `suivreTemps`), à la ferme et sur
 * la page des jeux (`jeu` null). Passe par leur client d'API : un seul rafraîchissement de session.
 * Rend `fini()` : le temps est fini, et l'enfant le voit ; `aCode()` : ses parents ont un code.
 */
export function useTemps(
  jeu: JeuCompte | null,
  joueurId: string | null,
  api: Pick<Api, 'noterTemps' | 'demanderPlus'>,
  calme: () => boolean,
): { fini: () => boolean; aCode: () => boolean } {
  const suivi = useRef<SuiviTemps | null>(null);
  const refCalme = useRef(calme);
  useLayoutEffect(() => {
    refCalme.current = calme;
  });
  const { noterTemps, demanderPlus } = api;
  useEffect(() => {
    if (joueurId === null) return;
    suivi.current = suivreTemps({
      jeu,
      calme: () => refCalme.current(),
      serveur: {
        joueurId,
        noter: async (corps) => {
          const r = await noterTemps(corps);
          return r.ok ? r.donnees : null;
        },
        demander: async () => (await demanderPlus()).ok,
      },
    });
    return () => {
      suivi.current?.arreter();
      suivi.current = null;
    };
  }, [jeu, joueurId, noterTemps, demanderPlus]);
  const fini = useCallback(() => suivi.current?.fini() ?? false, []);
  const aCode = useCallback(() => suivi.current?.aCode() ?? false, []);
  return { fini, aCode };
}
