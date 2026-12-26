import { useCallback, useEffect, useState } from 'react';
import { JEUX } from '@foliii/content';
import { compteEnPause, garderFermes, lireFermes, type JeuxFermes } from '@foliii/navigateur/acces';
import type { Accueil } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { useRetour } from './useRetour';

/** La dernière nouvelle fermée sur cet appareil : « joueur:numéro ». */
export const CLE_ANNONCE = 'foliii.annonce.v1';

/**
 * La nouvelle de l'admin et les jeux qu'il a fermés, relus à chaque retour sur la page et en sortant
 * de ses outils (`actif` repasse à vrai). Sans réseau : les jeux fermés la dernière fois le restent.
 */
export function useAccueil(
  api: Pick<Api, 'accueil'>,
  stockage: Stockage,
  joueurId: string | null,
  actif: boolean,
): {
  annonce: Accueil['annonce'];
  fermes: JeuxFermes;
  enPause: boolean;
  fermerAnnonce: () => void;
} {
  const [lu, setLu] = useState<{
    de: string;
    annonce: Accueil['annonce'];
    fermes: JeuxFermes;
  } | null>(null);
  const [vue, setVue] = useState(() => stockage.getItem(CLE_ANNONCE));
  const retour = useRetour();
  useEffect(() => {
    if (joueurId === null || !actif) return;
    let parti = false;
    void api.accueil().then((r) => {
      if (parti) return;
      if (!r.ok) {
        // Session refusée : on ne sait plus rien de ce compte, la note « en pause » s'en va (le jeu
        // ouvert ensuite ramènera à la connexion).
        if (r.erreur !== 'enPause' && r.erreur !== 'nonConnecte') return;
        const fermes: JeuxFermes =
          r.erreur === 'enPause' ? Object.fromEntries(JEUX.map((j) => [j.id, 'pause'])) : {};
        garderFermes(stockage, joueurId, fermes);
        setLu({ de: joueurId, annonce: null, fermes });
        return;
      }
      garderFermes(stockage, joueurId, r.donnees.fermes);
      setLu({ de: joueurId, ...r.donnees });
    });
    return () => {
      parti = true;
    };
  }, [api, stockage, joueurId, actif, retour]);

  const accueil = lu !== null && lu.de === joueurId ? lu : null;
  const fermes = accueil?.fermes ?? (joueurId === null ? {} : lireFermes(stockage, joueurId));
  const annonce = accueil?.annonce ?? null;
  const cle = annonce && `${joueurId}:${annonce.id}`;
  const fermerAnnonce = useCallback(() => {
    if (cle === null) return;
    setVue(cle);
    try {
      stockage.setItem(CLE_ANNONCE, cle);
    } catch {
      // Stockage refusé : elle reviendra à la prochaine visite.
    }
  }, [stockage, cle]);
  return {
    annonce: cle === vue ? null : annonce,
    fermes,
    enPause: compteEnPause(fermes),
    fermerAnnonce,
  };
}
