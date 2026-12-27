import { useEffect } from 'react';
import { mesuresFerme, type Ferme } from '@foliii/game-core';
import { feterAutocollants } from '@foliii/navigateur/autocollants';
import type { Stockage } from './sauvegarde';

/** Le temps de voir ce qui vient de se passer dans la ferme avant la fenêtre. */
const ATTENTE_MS = 1500;

/** « Nouvel autocollant ! » à la ferme, dès que `libre` : rien d'ouvert, rien en cours. */
export function useAutocollants(
  stockage: Stockage,
  joueurId: string | null,
  ferme: Ferme,
  libre: boolean,
): void {
  const mesures = JSON.stringify(mesuresFerme(ferme));
  useEffect(() => {
    if (!libre || joueurId === null) return;
    const id = window.setTimeout(
      () =>
        feterAutocollants(
          stockage,
          joueurId,
          'farm',
          JSON.parse(mesures) as ReturnType<typeof mesuresFerme>,
        ),
      ATTENTE_MS,
    );
    return () => window.clearTimeout(id);
  }, [stockage, joueurId, mesures, libre]);
}
