import { useEffect, useState } from 'react';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { comparer, ecrireVus, lireVus, type Vus } from './niveaux';
import { useRetour } from './useRetour';

/** Mes niveaux et la nouvelle d'un copain : d'abord ceux de l'appareil, puis ceux du compte. */
export function useNiveaux(
  api: Pick<Api, 'champions'>,
  stockage: Stockage,
  joueurId: string | null,
): Pick<Vus, 'moi' | 'nouvelle'> {
  const [lus, setLus] = useState<{ de: string; vus: Vus } | null>(null);
  const retour = useRetour();
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    const jour = new Date().toDateString();
    void api.champions().then((r) => {
      if (parti || !r.ok) return;
      const vus = comparer(lireVus(stockage, joueurId), r.donnees.lignes, jour);
      ecrireVus(stockage, joueurId, vus);
      setLus({ de: joueurId, vus });
    });
    return () => {
      parti = true;
    };
  }, [api, stockage, joueurId, retour]);
  if (joueurId === null) return { moi: {}, nouvelle: null };
  if (lus?.de === joueurId) return lus.vus;
  // Sans réseau : les niveaux de la dernière fois, sans vieille nouvelle.
  return { moi: lireVus(stockage, joueurId).moi, nouvelle: null };
}
