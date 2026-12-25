import { useEffect, useState } from 'react';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { garderNiveaux, lireNiveaux, niveauxDe, type Niveaux } from './niveaux';
import { useRetour } from './useRetour';

/** Où j'en suis dans chaque jeu : d'abord selon l'appareil, puis selon le compte. */
export function useNiveaux(
  api: Pick<Api, 'champions'>,
  stockage: Stockage,
  joueurId: string | null,
): Niveaux {
  const [lus, setLus] = useState<{ de: string; niveaux: Niveaux } | null>(null);
  const retour = useRetour();
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    void api.champions().then((r) => {
      const moi = r.ok ? r.donnees.lignes.find((l) => l.moi) : undefined;
      if (parti || !moi) return;
      const niveaux = niveauxDe(moi.niveaux);
      garderNiveaux(stockage, joueurId, niveaux);
      setLus({ de: joueurId, niveaux });
    });
    return () => {
      parti = true;
    };
  }, [api, stockage, joueurId, retour]);
  if (joueurId === null) return {};
  return lus?.de === joueurId ? lus.niveaux : lireNiveaux(stockage, joueurId);
}
