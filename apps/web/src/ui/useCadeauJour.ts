import { useEffect, useState } from 'react';
import { texteDe, type Action, type Ferme, type Resultat } from '@foliii/game-core';
import type { CompteEcran } from './useSynchro';

/**
 * La part de la ferme dans les cadeaux du jour (ouverts sur la page des jeux) : elle arrive quand
 * le joueur entre dans sa ferme (`dedans`), et Piquou le dit. La ferme retient le dernier numéro
 * reçu : si une ferme d'avant le cadeau revient (conflit entre deux appareils), il est redonné.
 */
export function useCadeauJour(
  compte: CompteEcran,
  ferme: Ferme,
  dedans: boolean,
  faire: (action: Action) => Resultat,
  dire: (texte: string) => void,
) {
  const { api } = compte;
  const joueurId = compte.joueur?.id ?? null;
  /** Cadeaux ouverts par ce joueur, selon le serveur. */
  const [ouverts, setOuverts] = useState<{ joueurId: string; numero: number } | null>(null);
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    void api.cadeauJour().then((r) => {
      if (!parti && r.ok) setOuverts({ joueurId, numero: r.donnees.numero });
    });
    return () => {
      parti = true;
    };
  }, [api, joueurId]);

  // La ferme du compte est lue et choisie : celle qu'on voit est la bonne.
  const prete = dedans && compte.lue && compte.choix === null;
  const numero = ouverts !== null && ouverts.joueurId === joueurId ? ouverts.numero : 0;
  const attend = prete && numero > (ferme.cadeauJour ?? 0);
  useEffect(() => {
    if (!attend) return;
    const r = faire({ type: 'cadeauJour', numero });
    if (r.ok) dire(texteDe(r.message));
  }, [attend, numero, faire, dire]);
}
