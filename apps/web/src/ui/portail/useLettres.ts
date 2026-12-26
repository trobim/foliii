import { useCallback, useEffect, useState } from 'react';
import { CLE_APPAREIL, CLE_LETTRES, type IndicesOfferts } from '@foliii/content';
import type { Lettre } from '@foliii/protocol';
import type { Api } from '../api';
import type { Stockage } from '../sauvegarde';

export type ApiLettres = Pick<Api, 'listerLettres' | 'lettreLue' | 'prendreIndices'>;

/** Le nom de cet appareil, tiré une fois. */
function appareilDe(stockage: Stockage): string {
  const connu = stockage.getItem(CLE_APPAREIL);
  if (connu) return connu;
  const neuf = crypto.randomUUID();
  stockage.setItem(CLE_APPAREIL, neuf);
  return neuf;
}

/**
 * Les lettres de l'admin au joueur, relues à chaque retour sur la page. Sans réseau, la liste reste
 * vide et le bouton ne donne que l'avis.
 */
export function useLettres(api: ApiLettres, stockage: Stockage, joueurId: string | null) {
  const [recues, setRecues] = useState<{ joueurId: string; lettres: Lettre[] } | null>(null);
  useEffect(() => {
    if (joueurId === null) return;
    let parti = false;
    const lire = async () => {
      if (document.visibilityState === 'hidden') return;
      const r = await api.listerLettres();
      if (parti || !r.ok) return;
      const { lettres } = r.donnees;
      // Une lettre ouverte pendant la lecture reste lue.
      setRecues((avant) => {
        const lues = new Set(avant?.lettres.filter((l) => l.lue).map((l) => l.id));
        return {
          joueurId,
          lettres: lettres.map((l) => (lues.has(l.id) ? { ...l, lue: true } : l)),
        };
      });
      if (!lettres.some((l) => l.cadeau?.quoi === 'indices')) return;
      try {
        const pris = await api.prendreIndices(appareilDe(stockage));
        if (parti || !pris.ok) return;
        const offerts: IndicesOfferts = { joueurId, indices: pris.donnees.indices };
        stockage.setItem(CLE_LETTRES, JSON.stringify(offerts));
      } catch {
        // Stockage refusé : Popcorn Machine attendra le prochain passage.
      }
    };
    void lire();
    const relire = () => void lire();
    document.addEventListener('visibilitychange', relire);
    window.addEventListener('pageshow', relire);
    return () => {
      parti = true;
      document.removeEventListener('visibilitychange', relire);
      window.removeEventListener('pageshow', relire);
    };
  }, [api, stockage, joueurId]);

  const marquerLue = useCallback(
    (lettre: Lettre) => {
      if (lettre.lue) return;
      setRecues(
        (r) =>
          r && {
            ...r,
            lettres: r.lettres.map((l) => (l.id === lettre.id ? { ...l, lue: true } : l)),
          },
      );
      // Sans réseau, elle reviendra comme nouvelle : rien n'est perdu.
      void api.lettreLue(lettre.id);
    },
    [api],
  );
  const lettres = recues !== null && recues.joueurId === joueurId ? recues.lettres : [];
  return { lettres, marquerLue };
}
