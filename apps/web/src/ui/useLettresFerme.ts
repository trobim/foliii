import { useEffect, useState } from 'react';
import {
  texteDe,
  type Action,
  type CadeauFerme,
  type Ferme,
  type Resultat,
} from '@foliii/game-core';
import type { CompteEcran } from './useSynchro';

/**
 * Les cadeaux de l'admin pour la ferme (lettres de la page des jeux) : ils arrivent quand le joueur
 * entre dans sa ferme, lettre ouverte ou non, et Piquou le dit. La ferme retient la dernière reçue.
 */
export function useLettresFerme(
  compte: CompteEcran,
  ferme: Ferme,
  dedans: boolean,
  faire: (action: Action) => Resultat,
  dire: (texte: string) => void,
) {
  const { api } = compte;
  const joueurId = compte.joueur?.id ?? null;
  const [recus, setRecus] = useState<{ joueurId: string; cadeaux: CadeauFerme[] } | null>(null);
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    void api.listerLettres().then((r) => {
      if (parti || !r.ok) return;
      const cadeaux = r.donnees.lettres.flatMap(({ id, cadeau }): CadeauFerme[] =>
        cadeau && cadeau.quoi !== 'indices' ? [{ id, ...cadeau }] : [],
      );
      setRecus({ joueurId, cadeaux });
    });
    return () => {
      parti = true;
    };
  }, [api, joueurId]);

  const prete = dedans && compte.lue && compte.choix === null;
  const cadeaux = recus !== null && recus.joueurId === joueurId ? recus.cadeaux : null;
  const attend = prete && !!cadeaux?.some((c) => c.id > (ferme.derniereLettre ?? 0));
  useEffect(() => {
    if (!attend || cadeaux === null) return;
    const r = faire({ type: 'cadeauxLettres', cadeaux });
    if (r.ok) dire(texteDe(r.message));
  }, [attend, cadeaux, faire, dire]);
}
