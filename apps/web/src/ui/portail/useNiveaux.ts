import { useEffect, useRef, useState } from 'react';
import type { Joueur } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { garderNiveaux, lireNiveaux, niveauxDe, type Niveaux } from './niveaux';
import { useRetour } from './useRetour';
import type { ProfilJoueur } from '../synchro';

/** Où j'en suis dans chaque jeu : d'abord selon l'appareil, puis selon le compte. */
export function useNiveaux(
  api: Pick<Api, 'champions'>,
  stockage: Stockage,
  joueur: Joueur | null,
  /** Mon pseudo et mon avatar selon le compte : un autre appareil a pu les changer. */
  onMoi: (moi: ProfilJoueur, avant: ProfilJoueur) => void,
): Niveaux {
  const [lus, setLus] = useState<{ de: string; niveaux: Niveaux } | null>(null);
  const retour = useRetour();
  const joueurId = joueur?.id ?? null;
  const dernier = useRef({ joueur, onMoi });
  useEffect(() => {
    dernier.current = { joueur, onMoi };
  });
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    const avant = dernier.current.joueur;
    void api.champions().then((r) => {
      const moi = r.ok ? r.donnees.lignes.find((l) => l.moi) : undefined;
      if (parti || !moi) return;
      if (avant) dernier.current.onMoi({ ...moi, id: avant.id }, avant);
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
