import { useCallback, useEffect, useState } from 'react';
import { AUTOCOLLANTS, COURONNE, couronneGagnee } from '@foliii/content';
import { lireAlbum, noterAlbum } from '@foliii/navigateur/autocollants';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';
import { useRetour } from './useRetour';

const CONNUS = new Set(AUTOCOLLANTS.map((a) => a.id));

export interface EtatAlbum {
  gagnes: ReadonlySet<string>;
  /** Gagnés (couronne comprise) mais pas encore regardés dans l'album. */
  neufs: ReadonlySet<string>;
  voir: (ids: readonly string[]) => void;
}

/**
 * Les autocollants du joueur : ceux du compte, plus ceux que cet appareil vient de gagner (sans
 * réseau, ou avant que la partie soit arrivée dans le compte). Relu à chaque retour sur la page.
 */
export function useAlbum(
  api: Pick<Api, 'autocollants'>,
  stockage: Stockage,
  joueurId: string | null,
): EtatAlbum {
  const retour = useRetour();
  const [compte, setCompte] = useState<{ de: string; gagnes: string[] } | null>(null);
  /** L'appareil a changé : on le relit. */
  const [, relire] = useState(0);
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    void api.autocollants().then((r) => {
      if (parti || !r.ok) return;
      setCompte({ de: joueurId, gagnes: r.donnees.gagnes });
    });
    return () => {
      parti = true;
    };
  }, [api, joueurId, retour]);

  const { gagnes: ici, vus } = lireAlbum(stockage, joueurId);
  const du = compte !== null && compte.de === joueurId ? compte.gagnes : [];
  // Un jeu plus récent que cette page peut en connaître d'autres.
  const gagnes = new Set([...du, ...ici].filter((id) => CONNUS.has(id)));
  const tous = couronneGagnee(gagnes) ? [...gagnes, COURONNE] : [...gagnes];
  const voir = useCallback(
    (ids: readonly string[]) => {
      noterAlbum(stockage, joueurId, 'vus', ids);
      relire((n) => n + 1);
    },
    [stockage, joueurId],
  );
  return { gagnes, neufs: new Set(tous.filter((id) => !vus.includes(id))), voir };
}
